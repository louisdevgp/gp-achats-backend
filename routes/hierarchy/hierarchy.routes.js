import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createDirection,
  listDirections,
  getDirection,
  updateDirection,
  softDeleteDirection,
  createDepartement,
  listDepartements,
  getDepartement,
  updateDepartement,
  softDeleteDepartement,
  createService,
  listServices,
  getService,
  updateService,
  softDeleteService,
} from "../../controllers/hierarchy/hierarchy.controller.js";

const router = Router();

// 🔒 Tout est protégé, création/modif seulement ADMIN (tu pourras ouvrir plus tard si besoin)

/// =======================
/// DIRECTIONS
/// =======================
router.post(
  "/directions",
  authMiddleware,
  requireRole(["ADMIN"]),
  createDirection
);

router.get("/directions", authMiddleware, listDirections);

router.get("/directions/:uuid", authMiddleware, getDirection);

router.put(
  "/directions/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  updateDirection
);

router.delete(
  "/directions/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  softDeleteDirection
);

/// =======================
/// DEPARTEMENTS
/// =======================
router.post(
  "/departements",
  authMiddleware,
  requireRole(["ADMIN"]),
  createDepartement
);

router.get("/departements", authMiddleware, listDepartements);

router.get("/departements/:uuid", authMiddleware, getDepartement);

router.put(
  "/departements/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  updateDepartement
);

router.delete(
  "/departements/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  softDeleteDepartement
);

/// =======================
/// SERVICES
/// =======================
router.post("/services", authMiddleware, requireRole(["ADMIN"]), createService);

router.get("/services", authMiddleware, listServices);

router.get("/services/:uuid", authMiddleware, getService);

router.put(
  "/services/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  updateService
);

router.delete(
  "/services/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  softDeleteService
);

export default router;
