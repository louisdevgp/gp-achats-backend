// src/utils/audit.js
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function createAuditLog({
  userId = null,
  entityType,
  entityId,
  action,
  oldValue = null,
  newValue = null,
}) {
  if (!entityType || !entityId || !action) return;

  try {
    await prisma.audit_logs.create({
      data: {
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        action,
        old_value: oldValue,
        new_value: newValue,
      },
    });
  } catch (err) {
    console.error("[createAuditLog] Erreur:", err.message);
  }
}
