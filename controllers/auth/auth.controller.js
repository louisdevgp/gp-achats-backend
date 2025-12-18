// const { PrismaClient } = require('@prisma/client');
// const prisma = new PrismaClient();
// const { signJwt } = require("../../middlwares/auth/auth.js");
// const bcrypt = require("bcryptjs");

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import { signJwt } from "../../middlwares/auth/auth.js";
import bcrypt from "bcryptjs";

/**
 * POST /api/auth/register
 * Body:
 * {
 *   "email": "admin@test.com",
 *   "password": "Passw0rd!",
 *   "nom": "KOUAME",
 *   "prenom": "Louis",
 *   "roles": ["ADMIN"]  // optionnel, par défaut ["DEMANDEUR"]
 * }
 */
export async function register(req, res) {
  try {
    const { email, password, nom, prenom, roles } = req.body;

    if (!email || !password || !nom || !prenom) {
      return res.status(400).json({
        message: "email, password, nom, prenom sont obligatoires",
      });
    }

    const existing = await prisma.utilisateurs.findUnique({
      where: { email },
    });

    if (existing) {
      return res.status(409).json({ message: "Email déjà utilisé" });
    }

    const hashed = await bcrypt.hash(password, 10);

    // Rôles demandés ou DEMANDEUR par défaut
    const roleNames =
      Array.isArray(roles) && roles.length > 0 ? roles : ["DEMANDEUR"];

    const roleRecords = await prisma.roles.findMany({
      where: { name: { in: roleNames } },
    });

    if (roleRecords.length !== roleNames.length) {
      return res.status(400).json({
        message: "Un ou plusieurs rôles fournis sont invalides",
      });
    }

    
    // Création utilisateur + liaison user_roles
    const user = await prisma.utilisateurs.create({
      data: {
        email,
        password_hash: hashed,
        nom,
        prenom,
        user_roles: {
          create: roleRecords.map((r) => ({
            roles: { connect: { id: r.id } },
          })),
        },
      },
      include: {
        user_roles: {
          include: { roles: true },
        },
      },
    });

    const rolesEntities = user.user_roles.map((ur) => ur.roles);
    const token = signJwt(user, rolesEntities);

    return res.status(201).json({
      user: {
        id: user.id,
        uuid: user.uuid,
        email: user.email,
        nom: user.nom,
        prenom: user.prenom,
        roles: rolesEntities.map((r) => r.name),
      },
      token,
    });
  } catch (err) {
    console.error("[register] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * POST /api/auth/login
 * Body:
 * {
 *   "email": "admin@test.com",
 *   "password": "Passw0rd!"
 * }
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "email et password sont obligatoires" });
    }

    const user = await prisma.utilisateurs.findUnique({
      where: { email },
      include: {
        user_roles: {
          include: { roles: true },
        },
      },
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ message: "Identifiants invalides" });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: "Identifiants invalides" });
    }

    const rolesEntities = user.user_roles.map((ur) => ur.roles);
    const token = signJwt(user, rolesEntities);

    return res.json({
      user: {
        id: user.id,
        uuid: user.uuid,
        email: user.email,
        nom: user.nom,
        prenom: user.prenom,
        roles: rolesEntities.map((r) => r.name),
      },
      token,
    });
  } catch (err) {
    console.error("[login] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * GET /api/auth/me
 * Header: Authorization: Bearer <token>
 */
export async function me(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const user = await prisma.utilisateurs.findUnique({
      where: { id: userId },
      include: {
        user_roles: {
          include: { roles: true },
        },
        agents: {
          include: {delegations_delegations_delegate_idToagents : true}
        },
        
      },
    });

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    return res.json({
      id: user.id,
      uuid: user.uuid,
      email: user.email,
      nom: user.nom,
      prenom: user.prenom,
      roles: user.user_roles.map((ur) => ur.roles.name),
      agent: user.agents.map(agent => ({
        id: agent.id,
        uuid: agent.uuid,
        nom: agent.nom,
        prenom: agent.prenom,
        delegations: agent.delegations_delegations_delegate_idToagents.map(delegation => ({
          id: delegation.id,
          uuid: delegation.uuid,
          role_name: delegation.role_name,
          scope: delegation.scope,
          start_date: delegation.start_date,
          end_date: delegation.end_date,
        })),
      }))[0] || null,
    });
  } catch (err) {
    console.error("[me] Erreur:", err);
    return res
      .status(500)
      .json({ message: "Erreur serveur", error: err.message });
  }
}
