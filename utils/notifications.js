// src/utils/notifications.js
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();


export async function createNotification({
  userId,
  demandeId = null,
  type,
  message,
  sentByEmail = false,
}) {
  if (!userId || !type || !message) return;

  try {
    await prisma.notifications.create({
      data: {
        user_id: userId,
        type,
        demande_id: demandeId,
        message,
        sent_by_email: sentByEmail,
      },
    });
  } catch (err) {
    console.error("[createNotification] Erreur:", err.message);
  }
}
