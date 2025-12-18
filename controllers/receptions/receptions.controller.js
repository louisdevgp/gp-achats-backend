import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import { createAuditLog } from "../../utils/audit.js";

/**
 * POST /api/receptions/demande/:demandeUuid
 * Body :
 * {
 *   "fournisseur": "FOURNISSEUR X",
 *   "description": "Livraison 10 PC",
 *   "reference_facture": "FAC-123",
 *   "montant": 1500000,
 *   "date_reception": "2025-03-15",
 *   "conforme": true,
 *   "observations": "RAS"
 * }
 *
 * Règle métier :
 *  - Seul le service initiateur (demandeur de la dépense) remplit la fiche.
 */
export async function createReception(req, res) {
  try {
    const { demandeUuid } = req.params;
    const userId = req.user?.id;

    const {
      fournisseur,
      description,
      reference_facture,
      montant,
      date_reception,
      conforme,
      observations,
    } = req.body;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    // 🔐 Agent courant
    const agent = await prisma.agents.findFirst({
      where: {
        user_id: userId,
        deleted_at: null,
      },
      include: {
        directions: true,
        departements: true,
        services: true,
      },
    });

    if (!agent) {
      return res.status(403).json({
        message: "Vous n'êtes lié à aucun agent",
      });
    }

    // 🔒 Règle : seul le service initiateur (demandeur) peut créer la fiche de réception
    if (agent.id !== demande.demandeur_id) {
      return res.status(403).json({
        message:
          "Seul le service initiateur (demandeur de la dépense) peut créer la fiche de réception pour cette demande.",
      });
    }

    const rec = await prisma.receptions.create({
      data: {
        demande_id: demande.id,
        bon_commande_id: null, // à lier plus tard si tu gères les bons de commande
        fournisseur,
        description,
        reference_facture: reference_facture || null,
        montant: montant ?? null,
        date_reception: date_reception ? new Date(date_reception) : new Date(),
        conforme: Boolean(conforme),
        observations: observations || null,
        recu_par_id: agent.id,
      },
    });

    await createAuditLog({
      userId,
      entityType: "receptions",
      entityId: rec.id,
      action: "CREATE",
      oldValue: null,
      newValue: rec,
    });

    return res.status(201).json(rec);
  } catch (err) {
    console.error("[createReception] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/receptions/demande/:demandeUuid
 */
export async function listReceptionsByDemande(req, res) {
  try {
    const { demandeUuid } = req.params;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const receptions = await prisma.receptions.findMany({
      where: { demande_id: demande.id },
      include: {
        agents_receptions_recu_par_idToagents: true,
        agents_receptions_visa_directeur_idToagents: true,
        agents_receptions_visa_daf_idToagents: true,
        documents: true,
      },
      orderBy: { date_reception: "asc" },
    });

    return res.json(receptions);
  } catch (err) {
    console.error("[listReceptionsByDemande] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * PATCH /api/receptions/:uuid/visa
 * Body:
 * {
 *   "type": "directeur" | "daf"
 * }
 *
 * Règles :
 *  - "directeur" :
 *      * l'agent connecté doit avoir le rôle DIRECTEUR
 *      * il doit être directeur de la direction de la demande
 *  - "daf" :
 *      * l'agent connecté doit avoir le rôle DAF
 *      * le visa directeur doit déjà être posé
 */
export async function validerReceptionVisa(req, res) {
  try {
    const { uuid } = req.params;
    const { type } = req.body;
    const userId = req.user?.id;

    if (!type || !["directeur", "daf"].includes(type)) {
      return res.status(400).json({
        message: "type doit être 'directeur' ou 'daf'",
      });
    }

    const rec = await prisma.receptions.findUnique({
      where: { uuid },
    });

    if (!rec) {
      return res.status(404).json({ message: "Réception non trouvée" });
    }

    // On récupère la demande liée pour vérifier la direction
    const demande = await prisma.demandes_paiement.findUnique({
      where: { id: rec.demande_id },
    });

    if (!demande || demande.deleted_at) {
      return res
        .status(404)
        .json({ message: "Demande liée à la réception introuvable" });
    }

    // Agent courant avec rôle + direction
    const agent = await prisma.agents.findFirst({
      where: { user_id: userId, deleted_at: null },
      include: {
        roles: true,
        directions: true,
      },
    });

    if (!agent) {
      return res.status(403).json({
        message: "Vous n'êtes lié à aucun agent",
      });
    }

    const roleName = agent.roles?.name || null;
    const data = {};

    if (type === "directeur") {
      // 🔒 Doit être DIRECTEUR de la même direction que la demande
      if (roleName !== "DIRECTEUR") {
        return res.status(403).json({
          message:
            "Seul le Directeur de la direction concernée peut apposer le visa Directeur.",
        });
      }

      if (!agent.direction_id || agent.direction_id !== demande.direction_id) {
        return res.status(403).json({
          message:
            "Vous n'êtes pas directeur de la direction à l'origine de cette demande.",
        });
      }

      if (rec.visa_directeur_id) {
        return res.status(400).json({
          message: "Le visa Directeur est déjà apposé pour cette réception.",
        });
      }

      data.visa_directeur_id = agent.id;
    }

    if (type === "daf") {
      // 🔒 Doit être DAF + visa Directeur doit déjà être posé
      if (roleName !== "DAF") {
        return res.status(403).json({
          message: "Seul le DAF peut apposer le visa DAF.",
        });
      }

      if (!rec.visa_directeur_id) {
        return res.status(400).json({
          message:
            "Le visa Directeur doit être apposé avant le visa DAF sur cette réception.",
        });
      }

      if (rec.visa_daf_id) {
        return res.status(400).json({
          message: "Le visa DAF est déjà apposé pour cette réception.",
        });
      }

      data.visa_daf_id = agent.id;
    }

    const updated = await prisma.receptions.update({
      where: { uuid },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });

    await createAuditLog({
      userId,
      entityType: "receptions",
      entityId: rec.id,
      action: `VISA_${type.toUpperCase()}`,
      oldValue: rec,
      newValue: updated,
    });

    return res.json(updated);
  } catch (err) {
    console.error("[validerReceptionVisa] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}
