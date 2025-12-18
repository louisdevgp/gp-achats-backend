import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

import { createAuditLog } from "../../utils/audit.js";
import { createNotification } from "../../utils/notifications.js";
// 🔔 Envoi réel (email / WhatsApp stub)
import notifyUser from "../../utils/notificationService.js";

/**
 * POST /api/paiements/demande/:demandeUuid
 * Body :
 * {
 *   "type_paiement": "total" | "acompte" | "solde",
 *   "montant": 700000,
 *   "date_paiement": "2025-03-10",
 *   "moyen_paiement": "CHEQUE",
 *   "reference_piece": "CHQ-12345",
 *   "compte_debite": "512000",
 *   "commentaire": "Acompte 70%",
 *   "conditions_uuids": ["...", "..."] // optionnel : conditions à marquer comme réglées
 * }
 */
export async function createPaiement(req, res) {
  try {
    const { demandeUuid } = req.params;
    const userId = req.user?.id;
    const {
      type_paiement,
      montant,
      date_paiement,
      moyen_paiement,
      reference_piece,
      compte_debite,
      commentaire,
      conditions_uuids,
    } = req.body;

    const montantNumber = Number(montant);

    if (!montantNumber || isNaN(montantNumber) || montantNumber <= 0) {
      return res.status(400).json({
        message: "montant doit être un nombre positif",
      });
    }

    if (!date_paiement || !moyen_paiement) {
      return res.status(400).json({
        message: "date_paiement et moyen_paiement sont obligatoires",
      });
    }

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    // 🛑 1) Bloquer certains statuts
    if (["rejete", "ajournee", "paye"].includes(demande.statut)) {
      return res.status(400).json({
        message: `Impossible d'enregistrer un paiement pour une demande au statut "${demande.statut}"`,
      });
    }

    // ✅ 2) N'autoriser que "valide" ou "partiellement_paye"
    if (!["valide", "partiellement_paye"].includes(demande.statut)) {
      return res.status(400).json({
        message:
          'Vous ne pouvez enregistrer un paiement que pour une demande "valide" ou "partiellement_paye"',
      });
    }

    // récupérer l'agent comptable (l’API devrait déjà être protégée par un middleware de rôle "COMPTABLE")
    const comptable = await prisma.agents.findFirst({
      where: {
        user_id: userId,
        deleted_at: null,
      },
    });

    if (!comptable) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent comptable" });
    }

    // 🧮 3) Vérifier qu'on ne dépasse pas le montant de la demande
    const aggregate = await prisma.paiements.aggregate({
      _sum: { montant: true },
      where: { demande_id: demande.id },
    });

    const dejaPaye = Number(aggregate._sum.montant || 0);
    const demandeMontant = Number(demande.montant || 0);

    if (dejaPaye + montantNumber > demandeMontant) {
      return res.status(400).json({
        message: `Le paiement dépasse le montant de la demande. Montant demande: ${demandeMontant}, déjà payé: ${dejaPaye}, nouveau paiement: ${montantNumber}`,
      });
    }

    const paiement = await prisma.paiements.create({
      data: {
        demande_id: demande.id,
        type_paiement: type_paiement || "total",
        montant: montantNumber,
        date_paiement: new Date(date_paiement),
        moyen_paiement,
        reference_piece: reference_piece || null,
        compte_debite: compte_debite || null,
        commentaire: commentaire || null,
        comptable_id: comptable.id,
      },
    });

    // Marquer les conditions de paiement comme réglées si fournies
    if (Array.isArray(conditions_uuids) && conditions_uuids.length > 0) {
      const conds = await prisma.conditions_paiement.findMany({
        where: {
          uuid: { in: conditions_uuids },
          demande_id: demande.id,
        },
      });

      await prisma.$transaction(
        conds.map((c) =>
          prisma.conditions_paiement.update({
            where: { id: c.id },
            data: {
              statut: "regle",
              paiement_id: paiement.id,
              updated_at: new Date(),
            },
          })
        )
      );
    }

    // Mettre à jour la demande au statut "paye" ou "partiellement_paye"
    const paiementsTotal = await prisma.paiements.aggregate({
      _sum: { montant: true },
      where: { demande_id: demande.id },
    });

    const totalPayes = Number(paiementsTotal._sum.montant || 0);
    const demandeMontantFinal = Number(demande.montant || 0);

    let newStatut = demande.statut;
    if (totalPayes >= demandeMontantFinal) {
      newStatut = "paye";
    } else if (totalPayes > 0) {
      newStatut = "partiellement_paye";
    }

    const demandeUpdated = await prisma.demandes_paiement.update({
      where: { id: demande.id },
      data: {
        statut: newStatut,
        updated_at: new Date(),
      },
    });

    await createAuditLog({
      userId,
      entityType: "paiements",
      entityId: paiement.id,
      action: "CREATE",
      oldValue: null,
      newValue: paiement,
    });

    // 🔔 Notification + enregistrement en base
    const demandeFull = await prisma.demandes_paiement.findUnique({
      where: { id: demande.id },
      include: {
        agents_demandes_paiement_demandeur_idToagents: {
          include: { utilisateurs: true },
        },
      },
    });

    const demandeur =
      demandeFull.agents_demandes_paiement_demandeur_idToagents;
    const demandeurUserId = demandeur?.utilisateurs?.id;

    if (demandeurUserId) {
      const message = `Un paiement de ${montantNumber} a été enregistré pour votre demande ${demande.uuid}. Statut: ${demandeUpdated.statut}.`;

      // Enregistrer la notification en base
      await createNotification({
        userId: demandeurUserId,
        demandeId: demande.id,
        type: "PAIEMENT_EFFECTUE",
        message,
      });

      // Envoyer par email (et plus tard WhatsApp)
      try {
        await notifyUser({
          userId: demandeurUserId,
          type: "PAIEMENT_EFFECTUE",
          demandeId: demande.id,
          message,
          channel: "email", // ou "both" plus tard
        });
      } catch (errNotif) {
        console.error("[createPaiement] Erreur envoi email:", errNotif);
        // on ne bloque pas l’API pour une erreur d’envoi de mail
      }
    }

    return res.status(201).json({
      paiement,
      demande: demandeUpdated,
    });
  } catch (err) {
    console.error("[createPaiement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/paiements/demande/:demandeUuid
 */
export async function listPaiementsByDemande(req, res) {
  try {
    const { demandeUuid } = req.params;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const paiements = await prisma.paiements.findMany({
      where: { demande_id: demande.id },
      include: {
        agents: true,
        documents: true,
        conditions_paiement: true,
      },
      orderBy: { date_paiement: "asc" },
    });

    return res.json(paiements);
  } catch (err) {
    console.error("[listPaiementsByDemande] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/paiements/:uuid
 */
export async function getPaiementByUuid(req, res) {
  try {
    const { uuid } = req.params;

    const paiement = await prisma.paiements.findUnique({
      where: { uuid },
      include: {
        agents: true,
        documents: true,
        demandes_paiement: true,
      },
    });

    if (!paiement) {
      return res.status(404).json({ message: "Paiement non trouvé" });
    }

    return res.json(paiement);
  } catch (err) {
    console.error("[getPaiementByUuid] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}
