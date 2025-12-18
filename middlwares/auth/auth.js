// middlwares/auth/auth.js
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN

/**
 * Génère un JWT à partir d'un utilisateur et d'une liste d'entités role
 */
export function signJwt(user, rolesEntities) {
  const payload = {
    userId: user.id,
    userUuid: user.uuid,
    email: user.email,
    roles: rolesEntities.map((r) => r.name),
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Extract user from JWT token in Authorization header
 * Usage: authMiddleware, requireRole
 */

export function extractUserFromToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return {
      id: payload.userId,
      uuid: payload.userUuid,
      email: payload.email,
      roles: payload.roles || [],
    };
  } catch (err) {
    console.error("[extractUserFromToken] JWT error:", err.message);
    return null;
  }
}


/**
 * Vérifie le token JWT et met req.user
 * req.user = { id, uuid, email, roles }
 */
export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Token manquant" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);

    req.user = {
      id: payload.userId,
      uuid: payload.userUuid,
      email: payload.email,
      roles: payload.roles || [],
    };

    next();
  } catch (err) {
    console.error("[authMiddleware] JWT error:", err.message);
    return res
      .status(401)
      .json({ message: "Token invalide ou expiré" });
  }
}

/**
 * Vérifie que l'utilisateur connecté possède au moins un des rôles donnés
 * Ex : requireRole(["ADMIN", "DAF"])
 */
export function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Non authentifié" });
    }

    const userRoles = req.user.roles || [];
    const hasRole = userRoles.some((r) => allowedRoles.includes(r));

    if (!hasRole) {
      return res.status(403).json({ message: "Accès refusé" });
    }

    next();
  };
}
