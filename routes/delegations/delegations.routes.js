// src/routes/delegations.routes.js
import express from "express";
const router = express.Router();

// ⚠️ Adapte les chemins de tes middlewares d'auth
// import { authenticateJWT } from "../middlewares/auth.js";
import {
  createDelegation,
  listDelegations,
  getDelegationByUuid,
  updateDelegation,
  updateDelegationStatus,
  listMyDelegations,
} from "../../controllers/delegations/delegations.controller.js";
import { authMiddleware } from "../../middlwares/auth/auth.js";

// On force auth sur toutes les routes de délégation
// Si ton middleware s'appelle autrement, adapte.
router.use((req, res, next) => {
  // Exemple si tu as déjà un middleware global :
  // authenticateJWT(req, res, next);
  next();
});

// Créer une délégation
router.post("/", authMiddleware, createDelegation);

// Lister les délégations (avec filtres query)
router.get("/", authMiddleware, listDelegations);

// Voir mes délégations (en tant que principal / délégué)
router.get("/mine", authMiddleware, listMyDelegations);

// Détail d'une délégation
router.get("/:uuid", authMiddleware, getDelegationByUuid);

// Mettre à jour scope/dates/role_name
router.patch("/:uuid", authMiddleware, updateDelegation);

// Activer / désactiver
router.patch("/:uuid/status", authMiddleware, updateDelegationStatus);

export default router;
