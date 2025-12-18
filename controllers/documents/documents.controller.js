import path from "path";
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/**
 * Helper générique pour créer des documents à partir des fichiers uploadés
 */
async function createDocsForEntity({
  files,
  type_document,
  demande_id = null,
  paiement_id = null,
  reception_id = null,
  upload_by_id,
}) {
  if (!files || files.length === 0) return [];

  const docs = await prisma.$transaction(
    files.map((file) =>
      prisma.documents.create({
        data: {
          demande_id,
          paiement_id,
          reception_id,
          type_document,
          url: `/uploads/${path.basename(file.path)}`,
          nom_fichier: file.originalname,
          format: path.extname(file.originalname).replace(".", ""),
          taille: BigInt(file.size),
          upload_by_id,
        },
      })
    )
  );

  return docs;
}

/**
 * POST /api/documents/demande/:demandeUuid
 * FormData:
 *  - files[] (multipart)
 *  - type_document (proforma, bon_commande, bon_livraison, facture...)
 */
export async function uploadDocumentsForDemande(req, res) {
  try {
    const { demandeUuid } = req.params;
    const { type_document } = req.body;
    const files = req.files;
    const userId = req.user?.id;

    const demande = await prisma.demandes_paiement.findUnique({
      where: { uuid: demandeUuid },
    });

    if (!demande || demande.deleted_at) {
      return res.status(404).json({ message: "Demande non trouvée" });
    }

    const agent = await prisma.agents.findFirst({
      where: { user_id: userId, deleted_at: null },
    });

    if (!agent) {
      return res.status(403).json({ message: "Vous n'êtes lié à aucun agent" });
    }

    const docs = await createDocsForEntity({
      files,
      type_document: type_document || "autre",
      demande_id: demande.id,
      upload_by_id: agent.id,
    })

    const serializedDocs = docs.map(doc => ({
      ...doc,
      taille: Number(doc.taille),
    }));

    return res.status(201).json(serializedDocs);

  } catch (err) {
    console.error("[uploadDocumentsForDemande] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * POST /api/documents/paiement/:paiementUuid
 */
export async function uploadDocumentsForPaiement(req, res) {
  try {
    const { paiementUuid } = req.params;
    const { type_document } = req.body;
    const files = req.files;
    const userId = req.user?.id;

    const paiement = await prisma.paiements.findUnique({
      where: { uuid: paiementUuid },
    });

    if (!paiement) {
      return res.status(404).json({ message: "Paiement non trouvé" });
    }

    const agent = await prisma.agents.findFirst({
      where: { user_id: userId, deleted_at: null },
    });
    const docs = await createDocsForEntity({
      files,
      type_document: type_document || "preuve_paiement",
      paiement_id: paiement.id,
      upload_by_id: agent.id,
    });

    const serializedDocs = docs.map(doc => ({
      ...doc,
      taille: Number(doc.taille),
    }));

    return res.status(201).json(serializedDocs);
  } catch (err) {
    console.error("[uploadDocumentsForPaiement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/**
 * POST /api/documents/reception/:receptionUuid
 */

export async function uploadDocumentsForReception(req, res) {
  try {
    const { receptionUuid } = req.params;
    const { type_document } = req.body;
    const files = req.files;
    const userId = req.user?.id;

    const rec = await prisma.receptions.findUnique({
      where: { uuid: receptionUuid },
    });

    if (!rec) {
      return res.status(404).json({ message: "Réception non trouvée" });
    }

    const agent = await prisma.agents.findFirst({
      where: { user_id: userId, deleted_at: null },
    });

    const docs = await createDocsForEntity({
      files,
      type_document: type_document || "reception",
      reception_id: rec.id,
      upload_by_id: agent.id,
    });

    const serializedDocs = docs.map(doc => ({
      ...doc,
      taille: Number(doc.taille),
    }));

    return res.status(201).json(serializedDocs);
  } catch (err) {
    console.error("[uploadDocumentsForReception] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

