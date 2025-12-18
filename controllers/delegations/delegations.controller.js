// src/controllers/delegations/delegations.controller.js
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

import { createAuditLog } from "../../utils/audit.js";

/**
 * Helper : récupérer l'agent courant à partir de req.user.id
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
 * Helper : récupérer un agent par UUID
 */
async function getAgentByUuid(uuid) {
  if (!uuid) return null;

  return prisma.agents.findFirst({
    where: {
      uuid,
      deleted_at: null,
    },
  });
}

/**
 * Helper : savoir si le user est ADMIN
 * On suppose que req.user.roles est un array de strings ["ADMIN", ...]
 */
function isAdminUser(req) {
  return Array.isArray(req.user?.roles)
    ? req.user.roles.includes("ADMIN")
    : false;
}

/**
 * ✅ Allowed workflow roles (pour éviter les rôles fantaisistes)
 * Ce sont les mêmes "role_name" utilisés dans le workflow :
 *   "RESPONSABLE", "DIRECTEUR", "DGA", "DG", "DAF"
 */
const ALLOWED_WORKFLOW_ROLES = [
  "RESPONSABLE",
  "DIRECTEUR",
  "DGA",
  "DG",
  "DAF",
];

/**
 * POST /api/delegations
 *
 * Body:
 * {
 *   "principal_uuid": "uuid-agent-qui-delegue",
 *   "delegate_uuid": "uuid-agent-remplacant",
 *   "role_name": "DG",
 *   "scope": "global",
 *   "start_at": "2025-03-01T00:00:00",
 *   "end_at": "2025-03-31T23:59:59"
 * }
 *
 * Règles d'accès :
 *  - ADMIN : peut créer une délégation pour n'importe qui
 *  - sinon : principal_uuid doit être l'agent courant (il délègue ses propres rôles)
 */
export async function createDelegation(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const isAdmin = isAdminUser(req);

    const {
      principal_uuid,
      delegate_uuid,
      role_name,
      scope,
      start_at,
      end_at,
    } = req.body;

    if (!principal_uuid || !delegate_uuid || !role_name || !start_at || !end_at) {
      return res.status(400).json({
        message:
          "principal_uuid, delegate_uuid, role_name, start_at et end_at sont obligatoires",
      });
    }

    if (!ALLOWED_WORKFLOW_ROLES.includes(role_name)) {
      return res.status(400).json({
        message: `role_name invalide. Valeurs autorisées: ${ALLOWED_WORKFLOW_ROLES.join(
          ", "
        )}`,
      });
    }

    const principal = await getAgentByUuid(principal_uuid);
    if (!principal) {
      return res.status(400).json({ message: "principal_uuid invalide" });
    }

    const delegate = await getAgentByUuid(delegate_uuid);
    if (!delegate) {
      return res.status(400).json({ message: "delegate_uuid invalide" });
    }

    // Règle : si non ADMIN, le principal doit être l'agent courant
    if (!isAdmin && principal.id !== currentAgent.id) {
      return res.status(403).json({
        message:
          "Vous ne pouvez créer une délégation que pour vos propres rôles (principal = vous-même)",
      });
    }

    const startDate = new Date(start_at);
    const endDate = new Date(end_at);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res
        .status(400)
        .json({ message: "start_at ou end_at n'est pas une date valide" });
    }

    if (endDate <= startDate) {
      return res.status(400).json({
        message: "end_at doit être strictement supérieure à start_at",
      });
    }

    const delegation = await prisma.delegations.create({
      data: {
        principal_id: principal.id,
        delegate_id: delegate.id,
        role_name,
        scope: scope || null,
        start_at: startDate,
        end_at: endDate,
        is_active: true,
        created_by_id: currentAgent.id,
      },
      include: {
        agents_delegations_principal_idToagents: true,
        agents_delegations_delegate_idToagents: true,
      },
    });

    await createAuditLog({
      userId,
      entityType: "delegations",
      entityId: delegation.id,
      action: "CREATE",
      oldValue: null,
      newValue: delegation,
    });

    return res.status(201).json({
      uuid: delegation.uuid,
      role_name: delegation.role_name,
      scope: delegation.scope,
      start_at: delegation.start_at,
      end_at: delegation.end_at,
      is_active: delegation.is_active,
      principal: {
        uuid: delegation.agents_delegations_principal_idToagents.uuid,
        nom: delegation.agents_delegations_principal_idToagents.nom,
        prenom: delegation.agents_delegations_principal_idToagents.prenom,
      },
      delegate: {
        uuid: delegation.agents_delegations_delegate_idToagents.uuid,
        nom: delegation.agents_delegations_delegate_idToagents.nom,
        prenom: delegation.agents_delegations_delegate_idToagents.prenom,
      },
    });
  } catch (err) {
    console.error("[createDelegation] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/delegations
 *
 * Query possibles :
 *  - principal_uuid
 *  - delegate_uuid
 *  - role_name
 *  - active = true|false
 *  - current_only = true (seulement les délégations valides aujourd'hui)
 *
 * Règles d'accès :
 *  - ADMIN : voit tout (avec filtres)
 *  - sinon : ne voit que les délégations où il est principal, délégué ou créateur
 */
export async function listDelegations(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const isAdmin = isAdminUser(req);

    const {
      principal_uuid,
      delegate_uuid,
      role_name,
      active,
      current_only,
    } = req.query;

    let principalFilterId = undefined;
    let delegateFilterId = undefined;

    if (principal_uuid) {
      const ag = await getAgentByUuid(principal_uuid);
      if (!ag) {
        return res.status(400).json({ message: "principal_uuid invalide" });
      }
      principalFilterId = ag.id;
    }

    if (delegate_uuid) {
      const ag = await getAgentByUuid(delegate_uuid);
      if (!ag) {
        return res.status(400).json({ message: "delegate_uuid invalide" });
      }
      delegateFilterId = ag.id;
    }

    // Filtre de base
    const where = {
      ...(principalFilterId && { principal_id: principalFilterId }),
      ...(delegateFilterId && { delegate_id: delegateFilterId }),
      ...(role_name && { role_name }),
    };

    if (active === "true") {
      where.is_active = true;
    } else if (active === "false") {
      where.is_active = false;
    }

    // Filtre "current_only" : la date d'aujourd'hui doit être dans [start_at, end_at]
    const now = new Date();
    if (current_only === "true") {
      where.start_at = { lte: now };
      where.end_at = { gte: now };
    }

    // Si pas ADMIN, restreindre aux délégations qui le concernent
    if (!isAdmin) {
      where.OR = [
        { principal_id: currentAgent.id },
        { delegate_id: currentAgent.id },
        { created_by_id: currentAgent.id },
      ];
    }

    const delegations = await prisma.delegations.findMany({
      where,
      include: {
        agents_delegations_principal_idToagents: true,
        agents_delegations_delegate_idToagents: true,
        agents_delegations_created_by_idToagents: true,
      },
      orderBy: { created_at: "desc" },
    });

    const result = delegations.map((d) => ({
      uuid: d.uuid,
      role_name: d.role_name,
      scope: d.scope,
      start_at: d.start_at,
      end_at: d.end_at,
      is_active: d.is_active,
      principal: d.agents_delegations_principal_idToagents && {
        uuid: d.agents_delegations_principal_idToagents.uuid,
        nom: d.agents_delegations_principal_idToagents.nom,
        prenom: d.agents_delegations_principal_idToagents.prenom,
      },
      delegate: d.agents_delegations_delegate_idToagents && {
        uuid: d.agents_delegations_delegate_idToagents.uuid,
        nom: d.agents_delegations_delegate_idToagents.nom,
        prenom: d.agents_delegations_delegate_idToagents.prenom,
      },
      created_by: d.agents_delegations_created_by_idToagents && {
        uuid: d.agents_delegations_created_by_idToagents.uuid,
        nom: d.agents_delegations_created_by_idToagents.nom,
        prenom: d.agents_delegations_created_by_idToagents.prenom,
      },
      created_at: d.created_at,
    }));

    return res.json(result);
  } catch (err) {
    console.error("[listDelegations] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/delegations/:uuid
 *
 * Règles d'accès :
 *  - ADMIN : ok
 *  - sinon : doit être principal, délégué ou créateur
 */
export async function getDelegationByUuid(req, res) {
  try {
    const { uuid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const isAdmin = isAdminUser(req);

    const d = await prisma.delegations.findUnique({
      where: { uuid },
      include: {
        agents_delegations_principal_idToagents: true,
        agents_delegations_delegate_idToagents: true,
        agents_delegations_created_by_idToagents: true,
      },
    });

    if (!d) {
      return res.status(404).json({ message: "Délégation non trouvée" });
    }

    if (
      !isAdmin &&
      d.principal_id !== currentAgent.id &&
      d.delegate_id !== currentAgent.id &&
      d.created_by_id !== currentAgent.id
    ) {
      return res.status(403).json({
        message: "Vous n'avez pas accès à cette délégation",
      });
    }

    return res.json({
      uuid: d.uuid,
      role_name: d.role_name,
      scope: d.scope,
      start_at: d.start_at,
      end_at: d.end_at,
      is_active: d.is_active,
      created_at: d.created_at,
      principal: d.agents_delegations_principal_idToagents && {
        uuid: d.agents_delegations_principal_idToagents.uuid,
        nom: d.agents_delegations_principal_idToagents.nom,
        prenom: d.agents_delegations_principal_idToagents.prenom,
      },
      delegate: d.agents_delegations_delegate_idToagents && {
        uuid: d.agents_delegations_delegate_idToagents.uuid,
        nom: d.agents_delegations_delegate_idToagents.nom,
        prenom: d.agents_delegations_delegate_idToagents.prenom,
      },
      created_by: d.agents_delegations_created_by_idToagents && {
        uuid: d.agents_delegations_created_by_idToagents.uuid,
        nom: d.agents_delegations_created_by_idToagents.nom,
        prenom: d.agents_delegations_created_by_idToagents.prenom,
      },
    });
  } catch (err) {
    console.error("[getDelegationByUuid] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PATCH /api/delegations/:uuid
 *
 * Body possible :
 * {
 *   "scope": "direction:FINANCE",
 *   "start_at": "2025-03-05T00:00:00",
 *   "end_at": "2025-04-05T23:59:59",
 *   "role_name": "DIRECTEUR"   // optionnel
 * }
 *
 * Règles d'accès :
 *  - ADMIN
 *  - ou le principal (agent qui délègue)
 */
export async function updateDelegation(req, res) {
  try {
    const { uuid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const isAdmin = isAdminUser(req);

    const delegation = await prisma.delegations.findUnique({
      where: { uuid },
    });

    if (!delegation) {
      return res.status(404).json({ message: "Délégation non trouvée" });
    }

    if (!isAdmin && delegation.principal_id !== currentAgent.id) {
      return res.status(403).json({
        message:
          "Vous ne pouvez modifier que les délégations dont vous êtes le principal",
      });
    }

    const { scope, start_at, end_at, role_name } = req.body;

    const data = {};

    if (scope !== undefined) data.scope = scope || null;

    if (start_at) {
      const s = new Date(start_at);
      if (isNaN(s.getTime())) {
        return res
          .status(400)
          .json({ message: "start_at n'est pas une date valide" });
      }
      data.start_at = s;
    }

    if (end_at) {
      const e = new Date(end_at);
      if (isNaN(e.getTime())) {
        return res
          .status(400)
          .json({ message: "end_at n'est pas une date valide" });
      }
      data.end_at = e;
    }

    if (role_name) {
      if (!ALLOWED_WORKFLOW_ROLES.includes(role_name)) {
        return res.status(400).json({
          message: `role_name invalide. Valeurs autorisées: ${ALLOWED_WORKFLOW_ROLES.join(
            ", "
          )}`,
        });
      }
      data.role_name = role_name;
    }

    if (data.start_at && data.end_at && data.end_at <= data.start_at) {
      return res.status(400).json({
        message: "end_at doit être strictement supérieure à start_at",
      });
    }

    const updated = await prisma.delegations.update({
      where: { uuid },
      data: {
        ...data,
        // on ne touche pas à is_active ici
      },
    });

    await createAuditLog({
      userId,
      entityType: "delegations",
      entityId: updated.id,
      action: "UPDATE",
      oldValue: delegation,
      newValue: updated,
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateDelegation] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * PATCH /api/delegations/:uuid/status
 *
 * Body:
 * { "is_active": true | false }
 *
 * Règles d'accès :
 *  - ADMIN
 *  - ou le principal
 */
export async function updateDelegationStatus(req, res) {
  try {
    const { uuid } = req.params;
    const { is_active } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        message: "is_active doit être un booléen (true ou false)",
      });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const isAdmin = isAdminUser(req);

    const delegation = await prisma.delegations.findUnique({
      where: { uuid },
    });

    if (!delegation) {
      return res.status(404).json({ message: "Délégation non trouvée" });
    }

    if (!isAdmin && delegation.principal_id !== currentAgent.id) {
      return res.status(403).json({
        message:
          "Vous ne pouvez activer/désactiver que les délégations dont vous êtes le principal",
      });
    }

    const updated = await prisma.delegations.update({
      where: { uuid },
      data: {
        is_active,
      },
    });

    await createAuditLog({
      userId,
      entityType: "delegations",
      entityId: updated.id,
      action: is_active ? "ACTIVER" : "DESACTIVER",
      oldValue: delegation,
      newValue: updated,
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateDelegationStatus] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}

/**
 * GET /api/delegations/mine
 *
 * Query:
 *  - type = "principal" | "delegate"
 *  - active = true|false (optionnel)
 *  - current_only = true (optionnel)
 *
 * Retourne les délégations où l'agent courant est
 *  - principal (il délègue)
 *  - délégué (il reçoit une délégation)
 */
export async function listMyDelegations(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const currentAgent = await getCurrentAgent(userId);
    if (!currentAgent) {
      return res
        .status(403)
        .json({ message: "Vous n'êtes lié à aucun agent actif" });
    }

    const { type, active, current_only } = req.query;

    const baseFilter = {};
    if (active === "true") baseFilter.is_active = true;
    if (active === "false") baseFilter.is_active = false;

    const now = new Date();
    if (current_only === "true") {
      baseFilter.start_at = { lte: now };
      baseFilter.end_at = { gte: now };
    }

    let asPrincipal = [];
    let asDelegate = [];

    if (!type || type === "principal") {
      asPrincipal = await prisma.delegations.findMany({
        where: {
          ...baseFilter,
          principal_id: currentAgent.id,
        },
        include: {
          agents_delegations_delegate_idToagents: true,
        },
        orderBy: { created_at: "desc" },
      });
    }

    if (!type || type === "delegate") {
      asDelegate = await prisma.delegations.findMany({
        where: {
          ...baseFilter,
          delegate_id: currentAgent.id,
        },
        include: {
          agents_delegations_principal_idToagents: true,
        },
        orderBy: { created_at: "desc" },
      });
    }

    return res.json({
      as_principal: asPrincipal.map((d) => ({
        uuid: d.uuid,
        role_name: d.role_name,
        scope: d.scope,
        start_at: d.start_at,
        end_at: d.end_at,
        is_active: d.is_active,
        delegate: d.agents_delegations_delegate_idToagents && {
          uuid: d.agents_delegations_delegate_idToagents.uuid,
          nom: d.agents_delegations_delegate_idToagents.nom,
          prenom: d.agents_delegations_delegate_idToagents.prenom,
        },
      })),
      as_delegate: asDelegate.map((d) => ({
        uuid: d.uuid,
        role_name: d.role_name,
        scope: d.scope,
        start_at: d.start_at,
        end_at: d.end_at,
        is_active: d.is_active,
        principal: d.agents_delegations_principal_idToagents && {
          uuid: d.agents_delegations_principal_idToagents.uuid,
          nom: d.agents_delegations_principal_idToagents.nom,
          prenom: d.agents_delegations_principal_idToagents.prenom,
        },
      })),
    });
  } catch (err) {
    console.error("[listMyDelegations] Erreur:", err);
    return res.status(500).json({
      message: "Erreur serveur",
      error: err.message,
    });
  }
}
