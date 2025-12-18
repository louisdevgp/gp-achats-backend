import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/**
 * POST /api/agents
 * Body attendu :
 * {
 *   "user_uuid": "....",
 *   "matricule": "AGT-001",
 *   "nom": "KOUAME",
 *   "prenom": "Louis",
 *   "direction_uuid": "...",     // optionnel
 *   "departement_uuid": "...",   // optionnel
 *   "service_uuid": "...",       // optionnel
 *   "role_name": "DEMANDEUR",    // optionnel (role métier principal de l'agent)
 *   "manager_uuid": "..."        // optionnel (responsable hiérarchique)
 * }
 */
export async function createAgent(req, res) {
  try {
    const {
      user_uuid,
      matricule,
      nom,
      prenom,
      direction_uuid,
      departement_uuid,
      service_uuid,
      role_name,
      manager_uuid,
    } = req.body;

    if (!user_uuid || !nom || !prenom) {
      return res.status(400).json({
        message: "user_uuid, nom et prenom sont obligatoires",
      });
    }

    // 1️⃣ Récupérer l'utilisateur
    const user = await prisma.utilisateurs.findUnique({
      where: { uuid: user_uuid },
    });

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    // Vérifier si un agent existe déjà pour cet utilisateur (non supprimé)
    const existingAgent = await prisma.agents.findFirst({
      where: {
        user_id: user.id,
        deleted_at: null,
      },
    });

    if (existingAgent) {
      return res.status(409).json({
        message: "Un agent existe déjà pour cet utilisateur",
      });
    }

    // 2️⃣ Récupérer les entités hiérarchiques si fournies
    let directionId = null;
    let departementId = null;
    let serviceId = null;
    let roleId = null;
    let managerId = null;

    if (direction_uuid) {
      const direction = await prisma.directions.findUnique({
        where: { uuid: direction_uuid },
      });
      if (!direction || direction.deleted_at) {
        return res.status(400).json({ message: "Direction invalide" });
      }
      directionId = direction.id;
    }

    if (departement_uuid) {
      const departement = await prisma.departements.findUnique({
        where: { uuid: departement_uuid },
      });
      if (!departement || departement.deleted_at) {
        return res.status(400).json({ message: "Département invalide" });
      }
      departementId = departement.id;
    }

    if (service_uuid) {
      const service = await prisma.services.findUnique({
        where: { uuid: service_uuid },
      });
      if (!service || service.deleted_at) {
        return res.status(400).json({ message: "Service invalide" });
      }
      serviceId = service.id;
    }

    if (role_name) {
      const role = await prisma.roles.findUnique({
        where: { name: role_name },
      });
      if (!role) {
        return res.status(400).json({ message: "Rôle (role_name) invalide" });
      }
      roleId = role.id;

      // On s'assure que l'utilisateur a aussi ce rôle dans user_roles
      await prisma.user_roles.upsert({
        where: {
          user_id_role_id: {
            user_id: user.id,
            role_id: role.id,
          },
        },
        update: {},
        create: {
          user_id: user.id,
          role_id: role.id,
        },
      });
    }

    // 3️⃣ Manager (responsable)
    if (manager_uuid) {
      const manager = await prisma.agents.findUnique({
        where: { uuid: manager_uuid },
      });

      if (!manager || manager.deleted_at) {
        return res.status(400).json({ message: "Manager invalide" });
      }

      managerId = manager.id;
    }

    // 4️⃣ Création de l'agent
    const agent = await prisma.agents.create({
      data: {
        user_id: user.id,
        matricule: matricule || null,
        nom,
        prenom,
        direction_id: directionId,
        departement_id: departementId,
        service_id: serviceId,
        role_id: roleId,
        manager_id: managerId,
      },
      include: {
        utilisateurs: true,
        directions: true,
        departements: true,
        services: true,
        roles: true,
        agents: true, // manager (relation self-referentielle)
      },
    });

    return res.status(201).json({
      uuid: agent.uuid,
      id: agent.id,
      nom: agent.nom,
      prenom: agent.prenom,
      matricule: agent.matricule,
      user: {
        uuid: agent.utilisateurs.uuid,
        email: agent.utilisateurs.email,
      },
      direction: agent.directions
        ? { uuid: agent.directions.uuid, nom: agent.directions.nom }
        : null,
      departement: agent.departements
        ? { uuid: agent.departements.uuid, nom: agent.departements.nom }
        : null,
      service: agent.services
        ? { uuid: agent.services.uuid, nom: agent.services.nom }
        : null,
      role: agent.roles
        ? { name: agent.roles.name, label: agent.roles.label }
        : null,
      manager: agent.agents
        ? {
            uuid: agent.agents.uuid,
            nom: agent.agents.nom,
            prenom: agent.agents.prenom,
          }
        : null,
      created_at: agent.created_at,
    });
  } catch (err) {
    console.error("[createAgent] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/agents
 * Query possibles :
 *  - q (recherche nom/prenom/matricule)
 *  - direction_uuid / departement_uuid / service_uuid
 */
export async function getAgents(req, res) {
  try {
    const { q, direction_uuid, departement_uuid, service_uuid } = req.query;

    let directionFilter = undefined;
    let departementFilter = undefined;
    let serviceFilter = undefined;

    if (direction_uuid) {
      const dir = await prisma.directions.findUnique({
        where: { uuid: direction_uuid },
      });
      if (!dir || dir.deleted_at) {
        return res.status(400).json({ message: "Direction invalide" });
      }
      directionFilter = dir.id;
    }

    if (departement_uuid) {
      const dep = await prisma.departements.findUnique({
        where: { uuid: departement_uuid },
      });
      if (!dep || dep.deleted_at) {
        return res.status(400).json({ message: "Département invalide" });
      }
      departementFilter = dep.id;
    }

    if (service_uuid) {
      const ser = await prisma.services.findUnique({
        where: { uuid: service_uuid },
      });
      if (!ser || ser.deleted_at) {
        return res.status(400).json({ message: "Service invalide" });
      }
      serviceFilter = ser.id;
    }

    const agents = await prisma.agents.findMany({
      where: {
        deleted_at: null,
        ...(q && {
          OR: [
            { nom: { contains: q, mode: "insensitive" } },
            { prenom: { contains: q, mode: "insensitive" } },
            { matricule: { contains: q, mode: "insensitive" } },
          ],
        }),
        ...(directionFilter && { direction_id: directionFilter }),
        ...(departementFilter && { departement_id: departementFilter }),
        ...(serviceFilter && { service_id: serviceFilter }),
      },
      include: {
        utilisateurs: true,
        directions: true,
        departements: true,
        services: true,
        roles: true,
        agents: true, // manager
      },
      orderBy: { nom: "asc" },
    });

    const result = agents.map((a) => ({
      uuid: a.uuid,
      id: a.id,
      nom: a.nom,
      prenom: a.prenom,
      matricule: a.matricule,
      user: {
        uuid: a.utilisateurs.uuid,
        email: a.utilisateurs.email,
      },
      direction: a.directions
        ? { uuid: a.directions.uuid, nom: a.directions.nom }
        : null,
      departement: a.departements
        ? { uuid: a.departements.uuid, nom: a.departements.nom }
        : null,
      service: a.services
        ? { uuid: a.services.uuid, nom: a.services.nom }
        : null,
      role: a.roles
        ? { name: a.roles.name, label: a.roles.label }
        : null,
      manager: a.agents
        ? {
            uuid: a.agents.uuid,
            nom: a.agents.nom,
            prenom: a.agents.prenom,
          }
        : null,
    }));

    return res.json(result);
  } catch (err) {
    console.error("[getAgents] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/agents/:uuid
 */
export async function getAgentByUuid(req, res) {
  try {
    const { uuid } = req.params;

    const agent = await prisma.agents.findUnique({
      where: { uuid },
      include: {
        utilisateurs: true,
        directions: true,
        departements: true,
        services: true,
        roles: true,
        agents: true, // manager
      },
    });

    if (!agent || agent.deleted_at) {
      return res.status(404).json({ message: "Agent non trouvé" });
    }

    return res.json({
      uuid: agent.uuid,
      id: agent.id,
      nom: agent.nom,
      prenom: agent.prenom,
      matricule: agent.matricule,
      user: {
        uuid: agent.utilisateurs.uuid,
        email: agent.utilisateurs.email,
      },
      direction: agent.directions
        ? { uuid: agent.directions.uuid, nom: agent.directions.nom }
        : null,
      departement: agent.departements
        ? { uuid: agent.departements.uuid, nom: agent.departements.nom }
        : null,
      service: agent.services
        ? { uuid: agent.services.uuid, nom: agent.services.nom }
        : null,
      role: agent.roles
        ? { name: agent.roles.name, label: agent.roles.label }
        : null,
      manager: agent.agents
        ? {
            uuid: agent.agents.uuid,
            nom: agent.agents.nom,
            prenom: agent.agents.prenom,
          }
        : null,
      created_at: agent.created_at,
      updated_at: agent.updated_at,
    });
  } catch (err) {
    console.error("[getAgentByUuid] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PUT /api/agents/:uuid
 * Body : mêmes champs que create, tous optionnels, + manager_uuid
 *
 * {
 *   "matricule": "...",
 *   "nom": "...",
 *   "prenom": "...",
 *   "direction_uuid": "...",
 *   "departement_uuid": "...",
 *   "service_uuid": "...",
 *   "role_name": "DEMANDEUR",
 *   "manager_uuid": "..." | null
 * }
 */
export async function updateAgent(req, res) {
  try {
    const { uuid } = req.params;
    const {
      matricule,
      nom,
      prenom,
      direction_uuid,
      departement_uuid,
      service_uuid,
      role_name,
      manager_uuid,
    } = req.body;

    const agent = await prisma.agents.findUnique({
      where: { uuid },
    });

    if (!agent || agent.deleted_at) {
      return res.status(404).json({ message: "Agent non trouvé" });
    }

    let directionId = agent.direction_id;
    let departementId = agent.departement_id;
    let serviceId = agent.service_id;
    let roleId = agent.role_id;
    let managerId = agent.manager_id;

    if (direction_uuid !== undefined) {
      if (direction_uuid === null) {
        directionId = null;
      } else {
        const dir = await prisma.directions.findUnique({
          where: { uuid: direction_uuid },
        });
        if (!dir || dir.deleted_at) {
          return res.status(400).json({ message: "Direction invalide" });
        }
        directionId = dir.id;
      }
    }

    if (departement_uuid !== undefined) {
      if (departement_uuid === null) {
        departementId = null;
      } else {
        const dep = await prisma.departements.findUnique({
          where: { uuid: departement_uuid },
        });
        if (!dep || dep.deleted_at) {
          return res.status(400).json({ message: "Département invalide" });
        }
        departementId = dep.id;
      }
    }

    if (service_uuid !== undefined) {
      if (service_uuid === null) {
        serviceId = null;
      } else {
        const ser = await prisma.services.findUnique({
          where: { uuid: service_uuid },
        });
        if (!ser || ser.deleted_at) {
          return res.status(400).json({ message: "Service invalide" });
        }
        serviceId = ser.id;
      }
    }

    if (role_name !== undefined) {
      if (role_name === null) {
        roleId = null;
      } else {
        const role = await prisma.roles.findUnique({
          where: { name: role_name },
        });
        if (!role) {
          return res.status(400).json({ message: "Rôle invalide" });
        }
        roleId = role.id;

        // synchro user_roles
        await prisma.user_roles.upsert({
          where: {
            user_id_role_id: {
              user_id: agent.user_id,
              role_id: role.id,
            },
          },
          update: {},
          create: {
            user_id: agent.user_id,
            role_id: role.id,
          },
        });
      }
    }

    // 🔁 Manager
    if (manager_uuid !== undefined) {
      if (manager_uuid === null) {
        managerId = null;
      } else {
        const manager = await prisma.agents.findUnique({
          where: { uuid: manager_uuid },
        });

        if (!manager || manager.deleted_at) {
          return res.status(400).json({ message: "Manager invalide" });
        }

        // éviter qu'un agent soit son propre manager
        if (manager.uuid === agent.uuid) {
          return res.status(400).json({
            message: "Un agent ne peut pas être son propre manager",
          });
        }

        managerId = manager.id;
      }
    }

    const updated = await prisma.agents.update({
      where: { uuid },
      data: {
        matricule: matricule ?? agent.matricule,
        nom: nom ?? agent.nom,
        prenom: prenom ?? agent.prenom,
        direction_id: directionId,
        departement_id: departementId,
        service_id: serviceId,
        role_id: roleId,
        manager_id: managerId,
        updated_at: new Date(),
      },
      include: {
        utilisateurs: true,
        directions: true,
        departements: true,
        services: true,
        roles: true,
        agents: true, // manager
      },
    });

    return res.json({
      uuid: updated.uuid,
      id: updated.id,
      nom: updated.nom,
      prenom: updated.prenom,
      matricule: updated.matricule,
      user: {
        uuid: updated.utilisateurs.uuid,
        email: updated.utilisateurs.email,
      },
      direction: updated.directions
        ? { uuid: updated.directions.uuid, nom: updated.directions.nom }
        : null,
      departement: updated.departements
        ? { uuid: updated.departements.uuid, nom: updated.departements.nom }
        : null,
      service: updated.services
        ? { uuid: updated.services.uuid, nom: updated.services.nom }
        : null,
      role: updated.roles
        ? { name: updated.roles.name, label: updated.roles.label }
        : null,
      manager: updated.agents
        ? {
            uuid: updated.agents.uuid,
            nom: updated.agents.nom,
            prenom: updated.agents.prenom,
          }
        : null,
      updated_at: updated.updated_at,
    });
  } catch (err) {
    console.error("[updateAgent] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * DELETE /api/agents/:uuid
 * Soft delete -> on met deleted_at
 */
export async function softDeleteAgent(req, res) {
  try {
    const { uuid } = req.params;

    const agent = await prisma.agents.findUnique({
      where: { uuid },
    });

    if (!agent || agent.deleted_at) {
      return res.status(404).json({ message: "Agent non trouvé" });
    }

    await prisma.agents.update({
      where: { uuid },
      data: {
        deleted_at: new Date(),
      },
    });

    return res.json({ message: "Agent désactivé (soft delete) avec succès" });
  } catch (err) {
    console.error("[softDeleteAgent] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}
