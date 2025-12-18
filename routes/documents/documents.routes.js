import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

import { authMiddleware } from "../../middlwares/auth/auth.js";
import {
  uploadDocumentsForDemande,
  uploadDocumentsForPaiement,
  uploadDocumentsForReception,
} from "../../controllers/documents/documents.controller.js";

const router = Router();

// Config stockage local
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = path.join(__dirname, "..", "..", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  },
});

const upload = multer({ storage });

// Demande
router.post(
  "/demande/:demandeUuid",
  authMiddleware,
  upload.array("files"),
  uploadDocumentsForDemande
);

// Paiement
router.post(
  "/paiement/:paiementUuid",
  authMiddleware,
  upload.array("files"),
  uploadDocumentsForPaiement
);

// Réception
router.post(
  "/reception/:receptionUuid",
  authMiddleware,
  upload.array("files"),
  uploadDocumentsForReception
);

export default router;
