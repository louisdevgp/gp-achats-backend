// src/controllers/Demandes/demandesController.js
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// 🔔 Service de notifications (email / WhatsApp stub)
import notifyUser from "../../utils/notificationService.js";

// 🔁 Import de l'init du workflow (fonction générique)
import { initWorkflowForDemande } from "../validations/validations.controller.js";


import { extractUserFromToken } from "../../middlwares/auth/auth.js";


/**
 * Helper : récupérer l'agent lié à l'utilisateur connecté
 */
async function getCurrentAgentOrFail(userId) {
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

  return agent;
}

/**
 * Helper : savoir si une demande est "verrouillée"
 * 🔒 Verrou = au moins UNE validation_step avec status "valide" ou "rejete"
 *
 * -> utilisé pour :
 *    - blocage modification de la demande
 *    - blocage suppression
 *    - (et peut être réutilisé côté Documents pour les proformas)
 */
async function isDemandeLocked(demandeId) {
  const steps = await prisma.validation_steps.findMany({
    where: { demande_id: demandeId },
    select: { status: true },
  });

  return steps.some((s) => ["valide", "rejete"].includes(s.status));
}

/**
 * POST /api/demandes
 * Body attendu :
 * {
 *   "motif": "Achat de PC",
 *   "montant": 1500000,
 *   "beneficiaire": "FOURNISSEUR X",
 *   "remarque": "...",              // optionnel
 *   "devise": "XOF",                // optionnel
 *   "taux_change": 1,               // optionnel
 *   "budget_prevu": true,           // optionnel
 *   "budget_disponible": false,     // optionnel
 *   "paiement_immediat": false      // optionnel
 * }
 *
 * ⚙️ Nouvelle logique :
 *  - On crée la demande
 *  - On auto-init le workflow de validation (validation_steps + statut = "en_validation")
 */
export async function createDemandePaiement(req, res) {
  try {

    const user = extractUserFromToken(req);
    console.log("User extracted from token:", user);
    const userId = user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const {
      motif,
      montant,
      beneficiaire,
      remarque,
      devise,
      taux_change,
      budget_prevu,
      budget_disponible,
      paiement_immediat,
    } = req.body;

    if (!motif || !montant || !beneficiaire) {
      return res.status(400).json({
        message: "motif, montant et beneficiaire sont obligatoires",
      });
    }

    const agent = await getCurrentAgentOrFail(userId);
    console.log("Current agent:", agent);
    if (!agent) {
      return res.status(400).json({
        message: "Aucun agent actif lié à cet utilisateur",
      });
    }

    // Calcul montant_base si devise + taux_change présents
    let montantBase = null;
    if (devise && taux_change) {
      const m = Number(montant);
      const t = Number(taux_change);
      if (!isNaN(m) && !isNaN(t)) {
        montantBase = m * t;
      }
    }

    // 1️⃣ Création de la demande
    const demandeCreated = await prisma.demandes_paiement.create({
      data: {
        motif,
        montant,
        beneficiaire,
        remarque: remarque || null,
        demandeur_id: agent.id,
        direction_id: agent.direction_id,
        departement_id: agent.departement_id,
        service_id: agent.service_id,
        // statut laissé à la valeur par défaut (ex: "draft" dans le schema)
        budget_prevu: budget_prevu ?? null,
        budget_disponible: budget_disponible ?? null,
        paiement_immediat: paiement_immediat ?? null,
        devise: devise || null,
        taux_change: taux_change ?? null,
        montant_base: montantBase,
      },
      // include: {
      //   agents_demandes_paiement_demandeur_idToagents: {
      //     include: {
      //       directions: true,
      //       departements: true,
      //       services: true,
      //     },
      //   },
      // },
    });

    // 2️⃣ Auto-init du workflow de validation
    let workflow = null;
    try {
      workflow = await initWorkflowForDemande(demandeCreated, userId);
    } catch (wfErr) {
      console.error("[createDemandePaiement] Erreur initWorkflowForDemande:", wfErr);
      // ⚠️ La demande existe déjà en base, mais le workflow n'a pas été généré.
      // On retourne quand même 201 en signalant l'erreur de workflow.
    }

    const demandeFinale = workflow?.demande || demandeCreated;
    const steps = workflow?.steps || [];

    const demandeur = demandeFinale.agents_demandes_paiement_demandeur_idToagents;

    // 🔔 Notification de création de demande au demandeur (email)
    try {
      await notifyUser({
        userId: agent.user_id,
        type: "DEMANDE_CREEE",
        demandeId: demandeFinale.id,
        message: `Votre demande de paiement "${demandeFinale.motif}" d'un montant de ${demandeFinale.montant} a été créée avec le statut "${demandeFinale.statut}".`,
        channel: "email",
      });
    } catch (notifErr) {
      console.error("[createDemandePaiement] Erreur notification:", notifErr);
      // on ne bloque pas la création pour une erreur d'email
    }

    return res.status(201).json({
      uuid: demandeFinale.uuid,
      id: demandeFinale.id,
      motif: demandeFinale.motif,
      montant: demandeFinale.montant,
      beneficiaire: demandeFinale.beneficiaire,
      remarque: demandeFinale.remarque,
      statut: demandeFinale.statut,
      budget_prevu: demandeFinale.budget_prevu,
      budget_disponible: demandeFinale.budget_disponible,
      paiement_immediat: demandeFinale.paiement_immediat,
      devise: demandeFinale.devise,
      taux_change: demandeFinale.taux_change,
      montant_base: demandeFinale.montant_base,
      demandeur: {uuid: agent.uuid,
        nom: agent.nom,
        prenom: agent.prenom},
      direction: agent.directions ? { uuid: agent.directions.uuid, nom: agent.directions.nom } : null,
      departement: agent.departements ? { uuid: agent.departements.uuid, nom: agent.departements.nom } : null,
      service: agent.services ? { uuid: agent.services.uuid, nom: agent.services.nom } : null,
      validation_steps: steps,
      created_at: demandeFinale.created_at,
      workflow_warning: !workflow
        ? "La demande a été créée mais le workflow de validation n'a pas pu être initialisé. Vérifiez la configuration des agents/rôles."
        : null,
    });
  } catch (err) {
    console.error("[createDemandePaiement] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/demandes
 * Query possibles :
 *  - statut
 *  - demandeur_uuid
 *  - direction_uuid / departement_uuid / service_uuid
 *  - date_debut / date_fin (sur created_at)
 */
export async function listDemandesPaiement(req, res) {
  try {
    const {
      statut,
      demandeur_uuid,
      direction_uuid,
      departement_uuid,
      service_uuid,
      date_debut,
      date_fin,
    } = req.query;

    let demandeurIdFilter;
    let directionIdFilter;
    let departementIdFilter;
    let serviceIdFilter;

    if (demandeur_uuid) {
      const ag = await prisma.agents.findUnique({
        where: { uuid: demandeur_uuid },
      });
      if (!ag || ag.deleted_at) {
        return res.status(400).json({ message: "Demandeur invalide" });
      }
      demandeurIdFilter = ag.id;
    }

    if (direction_uuid) {
      const dir = await prisma.directions.findUnique({
        where: { uuid: direction_uuid },
      });
      if (!dir || dir.deleted_at) {
        return res.status(400).json({ message: "Direction invalide" });
      }
      directionIdFilter = dir.id;
    }

    if (departement_uuid) {
      const dep = await prisma.departements.findUnique({
        where: { uuid: departement_uuid },
      });
      if (!dep || dep.deleted_at) {
        return res.status(400).json({ message: "Département invalide" });
      }
      departementIdFilter = dep.id;
    }

    if (service_uuid) {
      const ser = await prisma.services.findUnique({
        where: { uuid: service_uuid },
      });
      if (!ser || ser.deleted_at) {
        return res.status(400).json({ message: "Service invalide" });
      }
      serviceIdFilter = ser.id;
    }

    const filters = {
      deleted_at: null,
      ...(statut && { statut }),
      ...(demandeurIdFilter && { demandeur_id: demandeurIdFilter }),
      ...(directionIdFilter && { direction_id: directionIdFilter }),
      ...(departementIdFilter && { departement_id: departementIdFilter }),
      ...(serviceIdFilter && { service_id: serviceIdFilter }),
      ...(date_debut || date_fin
        ? {
            created_at: {
              ...(date_debut && { gte: new Date(date_debut) }),
              ...(date_fin && { lte: new Date(date_fin) }),
            },
          }
        : {}),
    };

    const demandes = await prisma.demandes_paiement.findMany({
      where: filters,
      include: {
        agents_demandes_paiement_demandeur_idToagents: true,
      },
      orderBy: { created_at: "desc" },
    });

    const result = demandes.map((d) => {
      const ag = d.agents_demandes_paiement_demandeur_idToagents;
      return {
        uuid: d.uuid,
        id: d.id,
        motif: d.motif,
        montant: d.montant,
        beneficiaire: d.beneficiaire,
        statut: d.statut,
        ajournee: d.ajournee,
        created_at: d.created_at,
        demandeur: ag
          ? {
              uuid: ag.uuid,
              nom: ag.nom,
              prenom: ag.prenom,
            }
          : null,
      };
    });

    return res.json(result);
  } catch (err) {
    console.error("[listDemandesPaiement] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/demandes/:uuid
 */
export async function getDemandePaiementByUuid(req, res) {
  try {
    const { uuid } = req.params;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid },
      include: {
        agents_demandes_paiement_demandeur_idToagents: {
          include: {
            directions: true,
            departements: true,
            services: true,
          },
        },
        conditions_paiement: true,
        documents: true,
        validation_steps: true,
      },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const ag = demande.agents_demandes_paiement_demandeur_idToagents;

    return res.json({
      uuid: demande.uuid,
      id: demande.id,
      motif: demande.motif,
      montant: demande.montant,
      beneficiaire: demande.beneficiaire,
      remarque: demande.remarque,
      statut: demande.statut,
      budget_prevu: demande.budget_prevu,
      budget_disponible: demande.budget_disponible,
      paiement_immediat: demande.paiement_immediat,
      ajournee: demande.ajournee,
      ajournee_le: demande.ajournee_le,
      prochaine_revue_le: demande.prochaine_revue_le,
      devise: demande.devise,
      taux_change: demande.taux_change,
      montant_base: demande.montant_base,
      demandeur: ag
        ? {
            uuid: ag.uuid,
            nom: ag.nom,
            prenom: ag.prenom,
          }
        : null,
      direction: ag?.directions
        ? { uuid: ag.directions.uuid, nom: ag.directions.nom }
        : null,
      departement: ag?.departements
        ? { uuid: ag.departements.uuid, nom: ag.departements.nom }
        : null,
      service: ag?.services
        ? { uuid: ag.services.uuid, nom: ag.services.nom }
        : null,
      conditions_paiement: demande.conditions_paiement,
      documents: demande.documents,
      validation_steps: demande.validation_steps,
      created_at: demande.created_at,
      updated_at: demande.updated_at,
    });
  } catch (err) {
    console.error("[getDemandePaiementByUuid] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PUT /api/demandes/:uuid
 * Mise à jour des infos principales
 *
 * ⚠️ Règle :
 *  - si au moins une validation_step est "valide" ou "rejete",
 *    on bloque la modification des infos principales.
 */
export async function updateDemandePaiement(req, res) {
  try {
    const { uuid } = req.params;
    const userId = req.user?.id;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    // Option : vérifier que le user est bien le demandeur (ou ADMIN)
    const isAdmin = Array.isArray(req.user?.roles)
      ? req.user.roles.includes("ADMIN")
      : false;

    if (!isAdmin) {
      const agent = await getCurrentAgentOrFail(userId);
      if (!agent || agent.id !== demande.demandeur_id) {
        return res
          .status(403)
          .json({ message: "Vous ne pouvez modifier que vos propres demandes" });
      }
    }

    // 🛑 Verrouillage : au moins une validation déjà prise (valide / rejetée) ?
    const locked = await isDemandeLocked(demande.id);
    if (locked) {
      return res.status(400).json({
        message:
          "Cette demande a déjà une validation (valide ou rejetée). Vous ne pouvez plus modifier les informations principales.",
      });
    }

    const {
      motif,
      montant,
      beneficiaire,
      remarque,
      budget_prevu,
      budget_disponible,
      paiement_immediat,
      devise,
      taux_change,
    } = req.body;

    // recalcul montant_base si montant/devise/taux_change changent
    let montantBase = demande.montant_base;
    const newMontant = montant ?? demande.montant;
    const newDevise = devise ?? demande.devise;
    const newTaux = taux_change ?? demande.taux_change;

    if (newDevise && newTaux) {
      const m = Number(newMontant);
      const t = Number(newTaux);
      if (!isNaN(m) && !isNaN(t)) {
        montantBase = m * t;
      }
    }

    const updated = await prisma.demandes_paiement.update({
      where: { uuid },
      data: {
        motif: motif ?? demande.motif,
        montant: newMontant,
        beneficiaire: beneficiaire ?? demande.beneficiaire,
        remarque: remarque ?? demande.remarque,
        budget_prevu: budget_prevu ?? demande.budget_prevu,
        budget_disponible: budget_disponible ?? demande.budget_disponible,
        paiement_immediat: paiement_immediat ?? demande.paiement_immediat,
        devise: newDevise,
        taux_change: newTaux,
        montant_base: montantBase,
        updated_at: new Date(),
      },
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateDemandePaiement] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * DELETE (soft) /api/demandes/:uuid
 *
 * ⚠️ Règle :
 *  - si au moins une validation_step est "valide" ou "rejete",
 *    on bloque aussi la suppression.
 */
export async function softDeleteDemandePaiement(req, res) {
  try {
    const { uuid } = req.params;
    const userId = req.user?.id;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const isAdmin = Array.isArray(req.user?.roles)
      ? req.user.roles.includes("ADMIN")
      : false;

    if (!isAdmin) {
      const agent = await getCurrentAgentOrFail(userId);
      if (!agent || agent.id !== demande.demandeur_id) {
        return res
          .status(403)
          .json({ message: "Vous ne pouvez supprimer que vos propres demandes" });
      }
    }

    // 🛑 Verrouillage suppression si déjà une décision
    const locked = await isDemandeLocked(demande.id);
    if (locked) {
      return res.status(400).json({
        message:
          "Cette demande a déjà une validation (valide ou rejetée). Vous ne pouvez plus la supprimer.",
      });
    }

    await prisma.demandes_paiement.update({
      where: { uuid },
      data: {
        deleted_at: new Date(),
      },
    });

    return res.json({ message: "Demande supprimée (soft delete) avec succès" });
  } catch (err) {
    console.error("[softDeleteDemandePaiement] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PATCH /api/demandes/:uuid/ajourner
 * Body :
 * {
 *   "prochaine_revue_le": "2025-03-01",
 *   "commentaire": "Ajournee faute de budget 2025"
 * }
 */
export async function ajournerDemandePaiement(req, res) {
  try {
    const { uuid } = req.params;
    const userId = req.user?.id;
    const { prochaine_revue_le, commentaire } = req.body;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const agent = await getCurrentAgentOrFail(userId);
    if (!agent) {
      return res.status(400).json({
        message: "Aucun agent actif lié à cet utilisateur",
      });
    }

    const updated = await prisma.demandes_paiement.update({
      where: { uuid },
      data: {
        ajournee: true,
        ajournee_le: new Date(),
        ajournee_par_id: agent.id,
        prochaine_revue_le: prochaine_revue_le
          ? new Date(prochaine_revue_le)
          : null,
        statut: "ajournee",
        remarque: commentaire ?? demande.remarque,
      },
    });

    // 🔔 Notifier le demandeur que sa demande est ajournée
    try {
      const demandeurAgent = await prisma.agents.findUnique({
        where: { id: demande.demandeur_id },
      });

      if (demandeurAgent) {
        await notifyUser({
          userId: demandeurAgent.user_id,
          type: "DEMANDE_AJOURNEE",
          demandeId: demande.id,
          message: `Votre demande de paiement "${demande.motif}" a été ajournée. Prochaine revue le ${prochaine_revue_le || "date non définie"}.`,
          channel: "email",
        });
      }
    } catch (notifErr) {
      console.error("[ajournerDemandePaiement] Erreur notification:", notifErr);
    }

    return res.json(updated);
  } catch (err) {
    console.error("[ajournerDemandePaiement] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PATCH /api/demandes/:uuid/statut
 * Body :
 * { "statut": "en_validation" }
 * ⚠️ à utiliser avec prudence : le workflow de validation gère normalement
 * les statuts "en_validation" / "valide" / "rejete".
 */
export async function updateDemandeStatut(req, res) {
  try {
    const { uuid } = req.params;
    const { statut } = req.body;

    if (!statut) {
      return res.status(400).json({ message: "statut est obligatoire" });
    }

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    // Exemple de blocage : on ne change plus le statut si déjà payée ou rejetée
    if (["paye", "rejete"].includes(demande.statut)) {
      return res.status(400).json({
        message: "Impossible de modifier le statut d'une demande payée ou rejetée",
      });
    }

    const updated = await prisma.demandes_paiement.update({
      where: { uuid },
      data: {
        statut,
        updated_at: new Date(),
      },
    });

    // 🔔 Notifier le demandeur du changement de statut
    try {
      const demandeurAgent = await prisma.agents.findUnique({
        where: { id: demande.demandeur_id },
      });

      if (demandeurAgent) {
        await notifyUser({
          userId: demandeurAgent.user_id,
          type: "DEMANDE_STATUT_MIS_A_JOUR",
          demandeId: demande.id,
          message: `Le statut de votre demande de paiement "${demande.motif}" est maintenant "${statut}".`,
          channel: "email",
        });
      }
    } catch (notifErr) {
      console.error("[updateDemandeStatut] Erreur notification:", notifErr);
    }

    return res.json(updated);
  } catch (err) {
    console.error("[updateDemandeStatut] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}
