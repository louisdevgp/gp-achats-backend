// src/seedRoles.js
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const baseRoles = [
    // 🔐 Technique
    {
      name: "ADMIN",
      label: "Administrateur",
      description: "Accès complet à l'application Achats",
    },

    // 👤 Demandeur
    {
      name: "DEMANDEUR",
      label: "Demandeur",
      description: "Crée et suit ses demandes de paiement",
    },

    // 🏢 Hiérarchie
    {
      name: "DIRECTEUR",
      label: "Directeur de département",
      description: "Responsable d'un département",
    },
    {
      name: "DAF",
      label: "Directeur Administratif et Financier",
      description: "Supervise la validation et les paiements",
    },
    {
      name: "DGA",
      label: "Directeur Général Adjoint",
      description: "Adjoint du Directeur Général",
    },
    {
      name: "DG",
      label: "Directeur Général",
      description: "Dirige l'ensemble de l'organisation",

    },
    {
      name : "RESPONSABLE",
      label : "Responsable d'entité/section",
      description : "Responsable hiérarchique direct d'une équipe ou d'un service",
    },
    // 🧮 Comptable
    {
      name: "COMPTABLE",
      label: "Comptable / Payeur",
      description: "Saisit les paiements et preuves associées",
    },

    // ✅ Rôles de validation (alignés avec validation_steps & requireRole)
    {
      name: "VALIDATEUR_RESPONSABLE",
      label: "Validateur Responsable",
      description: "Valide les demandes au niveau Responsable d'entité/section",
    },
    {
      name: "VALIDATEUR_DIRECTEUR",
      label: "Validateur Directeur",
      description: "Valide les demandes au niveau Direction",
    },
    {
      name: "VALIDATEUR_DG",
      label: "Validateur Directeur Général",
      description: "Valide au niveau DG",
    },
    {
      name: "VALIDATEUR_DAF",
      label: "Validateur DAF",
      description: "Valide au niveau Direction Financière",
    },
    {
      name: "VALIDATEUR_RESPONSABLE",
      label : "Validateur Responsable",
      description : "Valide les demandes au niveau Responsable d'entité/section",
    }
  ];

  for (const r of baseRoles) {
    await prisma.roles.upsert({
      where: { name: r.name },      // ⚠️ modèle "roles" (pluriel)
      update: {},
      create: {
        name: r.name,
        label: r.label,
        description: r.description ?? null,
      },
    });
    console.log(`Role OK: ${r.name}`);
  }

  console.log("✅ Seed roles terminé.");
}

main()
  .catch((e) => {
    console.error("❌ Erreur seed roles:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
