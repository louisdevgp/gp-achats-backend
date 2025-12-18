import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import { createAuditLog } from "../../utils/audit.js";

/**
 * Helper : convertit un Decimal/number/string en Number JS
 */
function toNumber(val) {
  if (val == null) return 0;
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

/**
 * Helper : calcule le montant_prevu final d'une condition
 * - Priorité à montant_prevu si fourni
 * - Sinon, si pourcentage fourni => montant_demande * pourcentage / 100
 * - Sinon, null
 */
function computeMontantPrevuForCondition(condInput, montantDemandeNumber) {
  if (condInput.montant_prevu != null) {
    return toNumber(condInput.montant_prevu);
  }
  if (condInput.pourcentage != null) {
    const pct = toNumber(condInput.pourcentage);
    return (montantDemandeNumber * pct) / 100;
  }
  return null;
}

/**
 * Helper : retourne la somme des montants prévus pour une demande
 * (éventuellement en excluant une condition par uuid)
 */
async function getTotalConditionsForDemande(demandeId, excludeUuid = null) {
  const where = {
    demande_id: demandeId,
    montant_prevu: { not: null },
  };

  if (excludeUuid) {
    where.NOT = { uuid: excludeUuid };
  }

  const agg = await prisma.conditions_paiement.aggregate({
    where,
    _sum: { montant_prevu: true },
  });

  return toNumber(agg._sum.montant_prevu || 0);
}

/**
 * Helper : retourne la somme des pourcentages pour une demande
 * (éventuellement en excluant une condition par uuid)
 */
async function getTotalPourcentageForDemande(demandeId, excludeUuid = null) {
  const where = {
    demande_id: demandeId,
    pourcentage: { not: null },
  };

  if (excludeUuid) {
    where.NOT = { uuid: excludeUuid };
  }

  const agg = await prisma.conditions_paiement.aggregate({
    where,
    _sum: { pourcentage: true },
  });

  return toNumber(agg._sum.pourcentage || 0);
}

/**
 * POST /api/conditions-paiement/demande/:demandeUuid
 * Body: [
 *   {
 *     "label": "Acompte 70%",
 *     "type_echeance": "avant_livraison",
 *     "pourcentage": 70,
 *     "montant_prevu": 700000,
 *     "date_echeance": "2025-03-01",
 *     "condition_texte": "70% à la commande"
 *   },
 *   ...
 * ]
 *
 * Règles :
 *  - montant_prevu (ou calcul via pourcentage) ne doit pas dépasser montant de la demande
 *  - la somme (conditions existantes + nouvelles) ne doit pas dépasser montant de la demande
 *  - si les montants atteignent déjà 100% du montant de la demande, on bloque tout ajout
 *  - si les pourcentages cumulés font 100% mais que la somme des montants ≠ montant de la demande, on bloque
 *  - si les pourcentages cumulés dépassent 100%, on bloque
 */
export async function createConditionsForDemande(req, res) {
  try {
    const { demandeUuid } = req.params;
    const body = req.body;

    if (!Array.isArray(body) || body.length === 0) {
      return res.status(400).json({
        message: "Le body doit être un tableau de conditions",
      });
    }

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const montantDemande = toNumber(demande.montant);
    if (montantDemande <= 0) {
      return res.status(400).json({
        message: "Montant de la demande invalide pour créer des conditions de paiement",
      });
    }

    // 🔹 Totaux existants
    const totalExistants = await getTotalConditionsForDemande(demande.id);
    const totalPctExistants = await getTotalPourcentageForDemande(demande.id);

    // 🧱 RÈGLE : si on a déjà 100% du montant, on bloque tout ajout
    if (totalExistants >= montantDemande - 0.01) {
      return res.status(400).json({
        message:
          "Les conditions de paiement couvrent déjà 100% du montant de la demande. Vous ne pouvez pas ajouter de nouvelle condition.",
      });
    }

    let totalNouveaux = 0;
    let totalPctNouveaux = 0;
    const preparedData = [];

    for (const c of body) {
      const montantPrevuFinal = computeMontantPrevuForCondition(c, montantDemande);
      const pctFinal = c.pourcentage != null ? toNumber(c.pourcentage) : null;

      // Règle 1 : une condition seule ne doit pas dépasser le montant de la demande
      if (montantPrevuFinal != null && montantPrevuFinal > montantDemande + 0.01) {
        return res.status(400).json({
          message: `La condition "${c.label || "Condition"}" a un montant (${montantPrevuFinal}) qui dépasse le montant de la demande (${montantDemande}).`,
        });
      }

      if (montantPrevuFinal != null) {
        totalNouveaux += montantPrevuFinal;
      }
      if (pctFinal != null) {
        totalPctNouveaux += pctFinal;
      }

      preparedData.push({
        demande_id: demande.id,
        label: c.label || "Condition",
        type_echeance: c.type_echeance || "autre",
        pourcentage: c.pourcentage ?? null,
        montant_prevu: montantPrevuFinal,
        date_echeance: c.date_echeance ? new Date(c.date_echeance) : null,
        condition_texte: c.condition_texte || null,
      });
    }

    const totalMontantFinal = totalExistants + totalNouveaux;
    const totalPctFinal = totalPctExistants + totalPctNouveaux;
    const EPS_MONTANT = 0.01;
    const EPS_PCT = 0.0001;

    // Règle 2 : somme des montants <= montant demande
    if (totalMontantFinal > montantDemande + EPS_MONTANT) {
      return res.status(400).json({
        message: `La somme des conditions de paiement (${totalMontantFinal}) dépasse le montant de la demande (${montantDemande}).`,
      });
    }

    // Règle 3 : pourcentage cumulé ne doit pas dépasser 100%
    if (totalPctFinal > 100 + EPS_PCT) {
      return res.status(400).json({
        message: `La somme des pourcentages de conditions (${totalPctFinal}%) dépasse 100%.`,
      });
    }

    // Règle 4 : si on est à 100% en pourcentage, les montants doivent couvrir exactement la demande
    if (
      Math.abs(totalPctFinal - 100) <= EPS_PCT &&
      Math.abs(totalMontantFinal - montantDemande) > EPS_MONTANT
    ) {
      return res.status(400).json({
        message: `Les pourcentages cumulés atteignent 100%, mais la somme des montants (${totalMontantFinal}) ne correspond pas au montant de la demande (${montantDemande}).`,
      });
    }

    const created = await prisma.$transaction(
      preparedData.map((data) =>
        prisma.conditions_paiement.create({ data })
      )
    );

    await createAuditLog({
      userId: req.user?.id || null,
      entityType: "demandes_paiement",
      entityId: demande.id,
      action: "CREATE_CONDITIONS",
      oldValue: null,
      newValue: created,
    });

    return res.status(201).json(created);
  } catch (err) {
    console.error("[createConditionsForDemande] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/conditions-paiement/demande/:demandeUuid
 */
export async function listConditionsForDemande(req, res) {
  try {
    const { demandeUuid } = req.params;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const conditions = await prisma.conditions_paiement.findMany({
      where: { demande_id: demande.id },
      orderBy: { id: "asc" },
    });

    return res.json(conditions);
  } catch (err) {
    console.error("[listConditionsForDemande] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * PUT /api/conditions-paiement/:uuid
 *
 * Règles :
 *  - montant_prevu de la condition ne doit pas dépasser montant demande
 *  - somme (autres conditions + cette condition mise à jour) ne doit pas dépasser le montant de la demande
 *  - si les pourcentages cumulés font 100% mais que les montants ≠ montant de la demande, on bloque
 */
export async function updateCondition(req, res) {
  try {
    const { uuid } = req.params;
    const data = req.body;

    const cond = await prisma.conditions_paiement.findUnique({
      where: { uuid },
    });

    if (!cond) {
      return res.status(404).json({ message: "Condition non trouvée" });
    }

    const demande = await prisma.demandes_paiement.findUnique({
      where: { id: cond.demande_id },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande liée non trouvée" });
    }

    const montantDemande = toNumber(demande.montant);
    if (montantDemande <= 0) {
      return res.status(400).json({
        message:
          "Montant de la demande invalide, impossible de mettre à jour la condition de paiement",
      });
    }

    // Déterminer le nouveau montant_prevu et pourcentage de cette condition
    const newCondInput = {
      montant_prevu:
        data.montant_prevu !== undefined ? data.montant_prevu : cond.montant_prevu,
      pourcentage:
        data.pourcentage !== undefined ? data.pourcentage : cond.pourcentage,
    };

    const montantPrevuFinal = computeMontantPrevuForCondition(
      newCondInput,
      montantDemande
    );
    const pctFinal = newCondInput.pourcentage != null
      ? toNumber(newCondInput.pourcentage)
      : null;

    const EPS_MONTANT = 0.01;
    const EPS_PCT = 0.0001;

    if (montantPrevuFinal != null && montantPrevuFinal > montantDemande + EPS_MONTANT) {
      return res.status(400).json({
        message: `Le montant prévu pour cette condition (${montantPrevuFinal}) dépasse le montant de la demande (${montantDemande}).`,
      });
    }

    // Somme des autres conditions
    const totalAutresMontant = await getTotalConditionsForDemande(demande.id, uuid);
    const totalAutresPct = await getTotalPourcentageForDemande(demande.id, uuid);

    const totalMontantFinal =
      totalAutresMontant + (montantPrevuFinal != null ? montantPrevuFinal : 0);
    const totalPctFinal =
      totalAutresPct + (pctFinal != null ? pctFinal : 0);

    // Règle : montants <= montant demande
    if (totalMontantFinal > montantDemande + EPS_MONTANT) {
      return res.status(400).json({
        message: `La somme des conditions de paiement (${totalMontantFinal}) dépasse le montant de la demande (${montantDemande}).`,
      });
    }

    // Règle : pourcentage <= 100%
    if (totalPctFinal > 100 + EPS_PCT) {
      return res.status(400).json({
        message: `La somme des pourcentages de conditions (${totalPctFinal}%) dépasse 100%.`,
      });
    }

    // Règle : si pourcentage = 100%, les montants doivent matcher la demande
    if (
      Math.abs(totalPctFinal - 100) <= EPS_PCT &&
      Math.abs(totalMontantFinal - montantDemande) > EPS_MONTANT
    ) {
      return res.status(400).json({
        message: `Les pourcentages cumulés atteignent 100%, mais la somme des montants (${totalMontantFinal}) ne correspond pas au montant de la demande (${montantDemande}).`,
      });
    }

    const updated = await prisma.conditions_paiement.update({
      where: { uuid },
      data: {
        label: data.label ?? cond.label,
        type_echeance: data.type_echeance ?? cond.type_echeance,
        pourcentage: newCondInput.pourcentage,
        montant_prevu: montantPrevuFinal,
        date_echeance: data.date_echeance
          ? new Date(data.date_echeance)
          : cond.date_echeance,
        condition_texte: data.condition_texte ?? cond.condition_texte,
        statut: data.statut ?? cond.statut,
        updated_at: new Date(),
      },
    });

    await createAuditLog({
      userId: req.user?.id || null,
      entityType: "conditions_paiement",
      entityId: cond.id,
      action: "UPDATE",
      oldValue: cond,
      newValue: updated,
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateCondition] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * DELETE /api/conditions-paiement/:uuid
 */
export async function deleteCondition(req, res) {
  try {
    const { uuid } = req.params;

    const cond = await prisma.conditions_paiement.findUnique({
      where: { uuid },
    });

    if (!cond) {
      return res.status(404).json({ message: "Condition non trouvée" });
    }

    await prisma.conditions_paiement.delete({
      where: { uuid },
    });

    await createAuditLog({
      userId: req.user?.id || null,
      entityType: "conditions_paiement",
      entityId: cond.id,
      action: "DELETE",
      oldValue: cond,
      newValue: null,
    });

    return res.json({ message: "Condition supprimée" });
  } catch (err) {
    console.error("[deleteCondition] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}
