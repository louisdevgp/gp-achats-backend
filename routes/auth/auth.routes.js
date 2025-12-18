// src/routes/auth.routes.js
import { Router } from "express";
import {
  register,
  login,
  me,
} from "../../controllers/auth/auth.controller.js";
import { authMiddleware } from "../../middlwares/auth/auth.js";

const router = Router();

// inscription
router.post("/register", register);

// login
router.post("/login", login);

// infos sur l'utilisateur courant
router.get("/me", authMiddleware, me);

export default router;
