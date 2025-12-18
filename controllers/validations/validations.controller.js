// src/controllers/Validation/validationController.js
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
import { createAuditLog } from "../../utils/audit.js";
import { createNotification } from "../../utils/notifications.js";

/**
 * Helper : récupérer la demande par uuid
 */
async function getDemandeByUuid(demandeUuid) {
  return prisma.demandes_paiement.findMany({
    where: { uuid: demandeUuid },
  });
}

/**
 * Helper : récupérer l'agent demandeur (sans les rôles ici)
 */
async function getDemandeurAgent(demande) {
  if (!demande?.demandeur_id) return null;

  return prisma.agents.findUnique({
    where: { id: demande.demandeur_id },
    include: {
      directions: true,
      departements: true,
      services: true,
    },
  });
}

/**
 * Helper : récupérer l'agent courant (lié à req.user.id)
 */
async function getCurrentAgent(userId) {
  if (!userId) return null;

  return prisma.agents.findFirst({
    where: {
      user_id: userId,
      deleted_at: null,
    },
  });
}

/**
 * Helper : appliquer une délégation si existante
 */
async function applyDelegationIfAny(principalAgentId, roleName) {
  const delegation = await prisma.delegations.findFirst({
    where: {
      principal_id: principalAgentId,
      role_name: roleName,
      is_active: true,
      start_at: { lte: new Date() },
      end_at: { gte: new Date() },
    },
  });

  if (delegation) {
    return delegation.delegate_id;
  }
  return principalAgentId;
}

/**
 * Helper : trouver le validateur pour un "rôle de workflow"
 * workflowRole ∈ ["RESPONSABLE", "DIRECTEUR", "DGA", "DG", "DAF"]
 */
async function findValidatorForRole(workflowRole, demande) {
  const demandeur = await getDemandeurAgent(demande);

  if (!demandeur) return null;

  let principal = null;

  switch (workflowRole) {
    case "RESPONSABLE":
      // On utilise manager_id du demandeur
      if (!demandeur.manager_id) return null;

      principal = await prisma.agents.findUnique({
        where: { id: demandeur.manager_id },
      });

      if (!principal || principal.deleted_at) return null;

      return applyDelegationIfAny(principal.id, "RESPONSABLE");

    case "DIRECTEUR": {
      // Directeur de la direction de la demande
      if (!demande.direction_id) return null;

      const directeur = await prisma.agents.findFirst({
        where: {
          direction_id: demande.direction_id,
          deleted_at: null,
          roles: {
            is: {
              name: "DIRECTEUR",
            },
          },
        },
        include: {
          roles: true,
        },
      });

      if (!directeur) return null;

      return applyDelegationIfAny(directeur.id, "DIRECTEUR");
    }

    case "DGA": {
      const dga = await prisma.agents.findFirst({
        where: {
          deleted_at: null,
          roles: {
            is: {
              name: "DGA",
            },
          },
        },
        include: {
          roles: true,
        },
      });

      if (!dga) return null;

      return applyDelegationIfAny(dga.id, "DGA");
    }

    case "DG": {
      const dg = await prisma.agents.findFirst({
        where: {
          deleted_at: null,
          roles: {
            is: {
              name: "DG",
            },
          },
        },
        include: {
          roles: true,
        },
      });

      if (!dg) return null;

      return applyDelegationIfAny(dg.id, "DG");
    }

    case "DAF": {
      const daf = await prisma.agents.findFirst({
        where: {
          deleted_at: null,
          roles: {
            is: {
              name: "DAF",
            },
          },
        },
        include: {
          roles: true,
        },
      });

      if (!daf) return null;

      return applyDelegationIfAny(daf.id, "DAF");
    }

    default:
      return null;
  }
}

/**
 * Fonction générique réutilisable
 *
 * Initialise le workflow pour une demande donnée.
 *
 * Cas 1 - Demandeur = agent simple
 *   RESPONSABLE → DIRECTEUR → DAF → DGA → DG
 *
 * Cas 2 - Demandeur = RESPONSABLE (manager)
 *   DIRECTEUR → DAF → DGA → DG
 *
 * Cas 3 - Demandeur = DIRECTEUR
 *   DAF → DGA → DG
 *
 * Cas 4 - Demandeur = DGA
 *   DAF → DG
 *
 * Cas 5 - Demandeur = DG
 *   DAF → DGA   (pas d'étape DG, pas d'auto-validation)
 *
 * Règles :
 *  - DAF est toujours requis.
 *  - DIRECTEUR & DG sont obligatoires quand ils apparaissent dans le workflow.
 *  - On ignore une étape dont le validateur est le demandeur (no self-validation).
 */
export async function initWorkflowForDemande(demande, userId) {
  // 🔹 Récupérer le demandeur avec rôle principal + agents managés
  const demandeur = await prisma.agents.findUnique({
    where: { id: demande.demandeur_id },
    include: {
      roles: true,          // rôle principal : DEMANDEUR / DIRECTEUR / DAF / DG / DGA...
      other_agents: true,   // s'il manage d'autres agents → responsable
    },
  });

  if (!demandeur || demandeur.deleted_at) {
    throw new Error("Agent demandeur invalide");
  }

  const mainRole = demandeur.roles?.name || null;

  const isDG = mainRole === "DG";
  const isDGA = mainRole === "DGA";
  const isDirecteur = mainRole === "DIRECTEUR";
  const isManager =
    demandeur.other_agents && demandeur.other_agents.length > 0;

  // 🔹 Déterminer le workflow selon le profil du demandeur
  let workflowRoles;

  if (isDG) {
    // Cas 5 : DG demandeur → DAF → DGA
    workflowRoles = ["DAF", "DGA"];
  } else if (isDGA) {
    // Cas 4 : DGA demandeur → DAF → DG
    workflowRoles = ["DAF", "DG"];
  } else if (isDirecteur) {
    // Cas 3 : Directeur demandeur → DAF → DGA → DG
    workflowRoles = ["DAF", "DGA", "DG"];
  } else if (isManager) {
    // Cas 2 : Responsable demandeur → DIRECTEUR → DAF → DGA → DG
    workflowRoles = ["DIRECTEUR", "DAF", "DGA", "DG"];
  } else {
    // Cas 1 : Agent simple → RESPONSABLE → DIRECTEUR → DAF → DGA → DG
    workflowRoles = ["RESPONSABLE", "DIRECTEUR", "DAF", "DGA", "DG"];
  }

  // 🧹 Suppression des steps existants pour cette demande (re-init)
  await prisma.validation_steps.deleteMany({
    where: { demande_id: demande.id },
  });

  const stepsToCreate = [];
  let level = 1;

  for (const workflowRole of workflowRoles) {
    const validatorId = await findValidatorForRole(workflowRole, demande);

    if (!validatorId) {
      // On considère DAF, DIRECTEUR et DG comme obligatoires quand ils sont dans le workflow
      if (["DAF", "DIRECTEUR", "DG"].includes(workflowRole)) {
        throw new Error(
          `Aucun validateur trouvé pour le rôle workflow "${workflowRole}". Veuillez vérifier la configuration des agents/roles.`
        );
      } else {
        console.warn(
          `[initWorkflowForDemande] Aucun validateur pour le rôle workflow ${workflowRole}, étape ignorée`
        );
        continue;
      }
    }

    // 🚫 No self-validation : on ne crée pas d'étape où le demandeur est son propre validateur
    if (validatorId === demandeur.id) {
      console.warn(
        `[initWorkflowForDemande] Étape ${workflowRole} ignorée car validator == demandeur`
      );
      continue;
    }

    stepsToCreate.push({
      demande_id: demande.id,
      level: level++,
      role_name: workflowRole,
      validator_id: validatorId,
    });
  }

  if (stepsToCreate.length === 0) {
    throw new Error(
      "Aucune étape de validation n'a pu être générée. Vérifiez la configuration des agents / rôles."
    );
  }

  const steps = await prisma.$transaction(
    stepsToCreate.map((s) =>
      prisma.validation_steps.create({
        data: s,
      })
    )
  );

  // On met la demande au statut "en_validation"
  const demandeUpdated = await prisma.demandes_paiement.update({
    where: { id: demande.id },
    data: {
      statut: "en_validation",
      updated_at: new Date(),
    },
  });

  await createAuditLog({
    userId: userId || null,
    entityType: "demandes_paiement",
    entityId: demande.id,
    action: "INIT_VALIDATION_WORKFLOW",
    oldValue: null,
    newValue: { steps, demande: demandeUpdated },
  });

  return { demande: demandeUpdated, steps };
}

/**
 * POST /api/validation/demande/:demandeUuid/init
 *
 * Règles :
 *  - Seul le demandeur ou un ADMIN peut initier le workflow.
 *  - Utilise initWorkflowForDemande(demande, userId)
 */
export async function initValidationWorkflow(req, res) {
  try {
    const { demandeUuid } = req.params;

    const demande = await getDemandeByUuid(demandeUuid);

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    // 🔒 Seul le demandeur ou un ADMIN peut initier le workflow
    const userId = req.user?.id;

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res.status(403).json({
        message: "Vous n'êtes lié à aucun agent valide",
      });
    }

    const isAdmin = Array.isArray(req.user?.roles)
      ? req.user.roles.includes("ADMIN")
      : false;

    if (!isAdmin && currentAgent.id !== demande.demandeur_id) {
      return res.status(403).json({
        message:
          "Seul le demandeur de la demande ou un ADMIN peut initier le workflow de validation",
      });
    }

    const workflow = await initWorkflowForDemande(demande, userId);

    return res.status(201).json(workflow);
  } catch (err) {
    console.error("[initValidationWorkflow] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/validation/demande/:demandeUuid
 */
export async function listValidationStepsForDemande(req, res) {
  try {
    const { demandeUuid } = req.params;

    const demande = await getDemandeByUuid(demandeUuid);

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const steps = await prisma.validation_steps.findMany({
      where: { demande_id: demande.id },
      include: {
        agents_validation_steps_validator_idToagents: {
          include: {
            utilisateurs: true,
            roles: true,
          },
        },
        agents_validation_steps_validated_by_idToagents: {
          include: {
            utilisateurs: true,
            roles: true,
          },
        },
      },
      orderBy: { level: "asc" },
    });

    return res.json(steps);
  } catch (err) {
    console.error("[listValidationStepsForDemande] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * PATCH /api/validation/:uuid
 * Body:
 * {
 *   "status": "valide" | "rejete",
 *   "commentaire": "..."
 * }
 *
 * Règles :
 *  - seul le validateur (ou son délégué, déjà résolu au moment de l’init) peut valider
 *  - on ne peut pas valider une étape déjà validée/rejetée
 *  - on ne peut pas valider une étape si une étape précédente n'est pas encore "valide"
 */
export async function validateStep(req, res) {
  try {
    const { uuid } = req.params;
    const { status, commentaire } = req.body;
    const userId = req.user?.id;

    if (!status || !["valide", "rejete"].includes(status)) {
      return res.status(400).json({
        message: "status doit être 'valide' ou 'rejete'",
      });
    }

    const step = await prisma.validation_steps.findUnique({
      where: { uuid },
    });

    if (!step) {
      return res.status(404).json({ message: "Étape non trouvée" });
    }

    // Étape déjà traitée ?
    if (step.status !== "en_attente") {
      return res.status(400).json({
        message: "Cette étape a déjà été traitée",
      });
    }

    const currentAgent = await getCurrentAgent(userId);

    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent valide" });
    }

    // Vérifier que l'agent courant est bien le validator_id
    if (currentAgent.id !== step.validator_id) {
      return res.status(403).json({
        message: "Vous n'êtes pas le validateur pour cette étape",
      });
    }

    // Vérifier l'ordre : toutes les étapes de niveau inférieur doivent être "valide"
    const allSteps = await prisma.validation_steps.findMany({
      where: { demande_id: step.demande_id },
      orderBy: { level: "asc" },
    });

    const previousSteps = allSteps.filter((s) => s.level < step.level);

    const previousNotValid = previousSteps.find((s) => s.status !== "valide");
    if (previousNotValid) {
      return res.status(400).json({
        message:
          "Vous ne pouvez pas valider cette étape tant que les étapes précédentes ne sont pas toutes validées",
      });
    }

    // Mettre à jour l'étape
    const updatedStep = await prisma.validation_steps.update({
      where: { uuid },
      data: {
        status,
        commentaire: commentaire || null,
        validated_by_id: currentAgent.id,
        validated_at: new Date(),
        updated_at: new Date(),
      },
    });

    // Recalcul du statut de la demande
    const refreshedSteps = await prisma.validation_steps.findMany({
      where: { demande_id: step.demande_id },
      orderBy: { level: "asc" },
    });

    let newStatut = "en_validation";

    const anyRejected = refreshedSteps.some((s) => s.status === "rejete");
    if (anyRejected || status === "rejete") {
      newStatut = "rejete";
    } else {
      const allValidated = refreshedSteps.every(
        (s) => s.status === "valide"
      );
      if (allValidated) {
        newStatut = "valide";
      }
    }

    const demandeUpdated = await prisma.demandes_paiement.update({
      where: { id: step.demande_id },
      data: {
        statut: newStatut,
        updated_at: new Date(),
      },
    });

    await createAuditLog({
      userId,
      entityType: "validation_steps",
      entityId: step.id,
      action: "UPDATE_STATUS",
      oldValue: step,
      newValue: updatedStep,
    });

    // Notification au demandeur
    const demande = await prisma.demandes_paiement.findUnique({
      where: { id: step.demande_id },
      include: {
        agents_demandes_paiement_demandeur_idToagents: {
          include: {
            utilisateurs: true,
          },
        },
      },
    });

    const demandeurUserId =
      demande.agents_demandes_paiement_demandeur_idToagents?.utilisateurs?.id;

    if (demandeurUserId) {
      await createNotification({
        userId: demandeurUserId,
        demandeId: demande.id,
        type: "VALIDATION_UPDATE",
        message: `Votre demande ${demande.uuid} est maintenant au statut ${demandeUpdated.statut}.`,
      });
    }

    return res.json({
      step: updatedStep,
      demande: demandeUpdated,
    });
  } catch (err) {
    console.error("[validateStep] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/validation/mes-pendings
 *
 * Retourne les étapes de validation en attente
 * pour l'agent lié à l'utilisateur connecté.
 */
export async function listMyPendingValidations(req, res) {


  console.log("listMyPendingValidations called " +req);
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res.status(403).json({
        message: "Vous n'êtes lié à aucun agent valide",
      });
    }

    // 1️⃣ Récupérer les steps où l'agent est VALIDATEUR et en attente
    const steps = await prisma.validation_steps.findMany({
      where: {
        validator_id: currentAgent.id,
        status: "en_attente",
      },
      orderBy: {
        level: "asc",
      },
    });

    if (steps.length === 0) {
      return res.json([]);
    }

    // 2️⃣ Récupérer les demandes associées
    const demandeIds = [...new Set(steps.map((s) => s.demande_id))];

    const demandes = await prisma.demandes_paiement.findMany({
      where: {
        id: { in: demandeIds },
        deleted_at: null,
      },
      include: {
        agents_demandes_paiement_demandeur_idToagents: {
          include: {
            directions: true,
            departements: true,
            services: true,
          },
        },
      },
    });

    const demandesById = new Map();
    for (const d of demandes) {
      demandesById.set(d.id, d);
    }

//     // 3️⃣ Construire la réponse
    const result = steps
      .map((s) => {
        const d = demandesById.get(s.demande_id);
        if (!d) return null; // demande supprimée ou introuvable → on ignore

        const demandeur =
          d.agents_demandes_paiement_demandeur_idToagents || null;

        return {
          step_uuid: s.uuid,
          step_level: s.level,
          step_status: s.status,
          step_role: s.role_name,
          demande: {
            id: d.id,
            uuid: d.uuid,
            motif: d.motif,
            montant: d.montant,
            beneficiaire: d.beneficiaire,
            statut: d.statut,
            created_at: d.created_at,
          },
          demandeur: demandeur
            ? {
                uuid: demandeur.uuid,
                nom: demandeur.nom,
                prenom: demandeur.prenom,
              }
            : null,
        };
      })
      .filter(Boolean);

    return res.json(result);
  } catch (err) {
    console.error("[listMyPendingValidations] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/validation/mes-done
 *
 * Retourne les étapes de validation déjà traitées
 * (valide ou rejeté) par l'agent connecté.
 */


export async function listMyDoneValidations(req, res) {
  console.log("listMyDoneValidations called " +req);
  try {
    const userId = req.user?.id;
    console.log("listMyDoneValidations called by userId:", userId);
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res.status(403).json({
        message: "Vous n'êtes lié à aucun agent valide",
      });
    }

    // 1️⃣ Steps où l'agent est celui qui a validé/rejeté
    const steps = await prisma.validation_steps.findMany({
      where: {
        validated_by_id: currentAgent.id,
        status: {
          in: ["valide", "rejete"],
        },
      },
      orderBy: {
        validated_at: "desc",
      },
    });

    if (steps.length === 0) {
      return res.json([]);
    }

    // 2️⃣ Récupérer les demandes associées
    const demandeIds = [...new Set(steps.map((s) => s.demande_id))];

    const demandes = await prisma.demandes_paiement.findMany({
      where: {
        id: { in: demandeIds },
        deleted_at: null,
      },
      include: {
        agents_demandes_paiement_demandeur_idToagents: {
          include: {
            directions: true,
            departements: true,
            services: true,
          },
        },
      },
    });

    const demandesById = new Map();
    for (const d of demandes) {
      demandesById.set(d.id, d);
    }

    // 3️⃣ Construire la réponse
    const result = steps
      .map((s) => {
        const d = demandesById.get(s.demande_id);
        if (!d) return null;

        const demandeur =
          d.agents_demandes_paiement_demandeur_idToagents || null;

        return {
          step_uuid: s.uuid,
          step_level: s.level,
          step_status: s.status, // "valide" ou "rejete"
          step_role: s.role_name,
          validated_at: s.validated_at,
          demande: {
            id: d.id,
            uuid: d.uuid,
            motif: d.motif,
            montant: d.montant,
            beneficiaire: d.beneficiaire,
            statut: d.statut,
            created_at: d.created_at,
          },
          demandeur: demandeur
            ? {
                uuid: demandeur.uuid,
                nom: demandeur.nom,
                prenom: demandeur.prenom,
              }
            : null,
        };
      })
      .filter(Boolean);

    return res.json(result);
  } catch (err) {
    console.error("[listMyDoneValidations] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

