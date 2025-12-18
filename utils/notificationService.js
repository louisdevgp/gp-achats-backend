// src/services/notificationService.js
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
import transporter from "../utils/configEmail.js"; 
// 👆 adapte si tu as un export différent (ex: `export const transporter = ...`)

/**
 * type = code métier de la notif :
 *   - "DEMANDE_CREEE"
 *   - "DEMANDE_VALIDEE"
 *   - "DEMANDE_REJETEE"
 *   - "DEMANDE_AJOURNEE"
 *   - "PAIEMENT_EFFECTUE"
 *   - "RECEPTION_ENREGISTREE"
 *   etc.
 *
 * channel = "email" | "whatsapp" | "both"
 */
async function createNotificationRecord({ userId, type, demandeId, message, channel }) {
  const notif = await prisma.notifications.create({
    data: {
      user_id: userId,
      type,
      demande_id: demandeId ?? null,
      message,
      channel: channel || "email",
    },
  });

  return notif;
}

/**
 * Envoi email via Nodemailer
 */
async function sendEmailNotification({ to, subject, text }) {
  if (!to) {
    console.warn("[sendEmailNotification] Aucun email fourni, skip.");
    return { success: false, reason: "NO_EMAIL" };
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.NODEMAILER_FROM || process.env.NODEMAILER_USER,
      to,
      subject,
      text,
    });

    console.log("[sendEmailNotification] OK:", info.messageId);
    return { success: true, info };
  } catch (err) {
    console.error("[sendEmailNotification] Erreur:", err);
    return { success: false, error: err };
  }
}

/**
 * Stub envoi WhatsApp.
 *
 * 👉 Ici on ne branche pas encore un vrai provider,
 * on prépare juste la structure.
 * Tu pourras brancher plus tard Twilio, WhatsApp Cloud API, etc.
 */
async function sendWhatsAppNotification({ phoneNumber, text }) {
  if (!phoneNumber) {
    console.warn("[sendWhatsAppNotification] Aucun numéro, skip.");
    return { success: false, reason: "NO_PHONE" };
  }

  try {
    // TODO: Intégrer provider réel (Twilio, Meta WhatsApp Cloud API, etc.)
    // Exemple pseudo-code :
    //
    // await axios.post("https://graph.facebook.com/v17.0/PHONE_NUMBER_ID/messages", {
    //   messaging_product: "whatsapp",
    //   to: phoneNumber,
    //   text: { body: text },
    // }, {
    //   headers: {
    //     Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
    //   },
    // });

    console.log("[sendWhatsAppNotification] (stub) message envoyé à", phoneNumber);
    return { success: true, stub: true };
  } catch (err) {
    console.error("[sendWhatsAppNotification] Erreur:", err);
    return { success: false, error: err };
  }
}

/**
 * Service principal : crée la notif en base ET envoie email/WhatsApp.
 *
 * @param {Object} params
 *  - userId: ID de la table `utilisateurs`
 *  - type: code de notif (DEMANDE_CREEE, etc.)
 *  - demandeId: ID de la demande (optionnel)
 *  - message: texte à envoyer
 *  - channel: "email" | "whatsapp" | "both"
 */
async function notifyUser({ userId, type, demandeId, message, channel = "email" }) {
  // 1️⃣ Récupérer l'utilisateur
  const user = await prisma.utilisateurs.findUnique({
    where: { id: userId },
  });

  if (!user) {
    console.warn("[notifyUser] Utilisateur introuvable pour userId =", userId);
    return null;
  }

  // 👉 Si tu stockes plus tard un numéro WhatsApp, adapte ici :
  const phoneNumber = null; // ex: user.whatsapp_number ou agent.telephone

  // 2️⃣ Créer le record en base
  const notif = await createNotificationRecord({
    userId,
    type,
    demandeId,
    message,
    channel,
  });

  let emailResult = null;
  let whatsappResult = null;

  // 3️⃣ Envoi email
  if (channel === "email" || channel === "both") {
    emailResult = await sendEmailNotification({
      to: user.email,
      subject: buildEmailSubject(type),
      text: message,
    });

    if (emailResult.success) {
      await prisma.notifications.update({
        where: { id: notif.id },
        data: {
          sent_by_email: true,
          email_sent_at: new Date(),
        },
      });
    }
  }

  // 4️⃣ Envoi WhatsApp
  if (channel === "whatsapp" || channel === "both") {
    whatsappResult = await sendWhatsAppNotification({
      phoneNumber,
      text: message,
    });

    if (whatsappResult.success) {
      await prisma.notifications.update({
        where: { id: notif.id },
        data: {
          sent_by_whatsapp: true,
          whatsapp_sent_at: new Date(),
        },
      });
    }
  }

  return {
    notification: notif,
    emailResult,
    whatsappResult,
  };
}

/**
 * Génère un sujet d'email propre en fonction du type de notification.
 */
function buildEmailSubject(type) {
  switch (type) {
    case "DEMANDE_CREEE":
      return "[Achats] Nouvelle demande de paiement";
    case "DEMANDE_VALIDEE":
      return "[Achats] Demande de paiement validée";
    case "DEMANDE_REJETEE":
      return "[Achats] Demande de paiement rejetée";
    case "DEMANDE_AJOURNEE":
      return "[Achats] Demande de paiement ajournée";
    case "PAIEMENT_EFFECTUE":
      return "[Achats] Paiement effectué";
    case "RECEPTION_ENREGISTREE":
      return "[Achats] Réception enregistrée";
    default:
      return "[Achats] Notification";
  }
}

export default notifyUser
