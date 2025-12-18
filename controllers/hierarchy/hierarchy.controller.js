import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/// =======================
/// DIRECTIONS
/// =======================

// POST /api/hierarchy/directions
export async function createDirection(req, res) {
  try {
    const { nom, code } = req.body;

    if (!nom) {
      return res.status(400).json({ message: "Le nom de la direction est obligatoire" });
    }

    const existingCode =
      code &&
      (await prisma.directions.findUnique({
        where: { code },
      }));

    if (existingCode) {
      return res.status(409).json({ message: "Ce code de direction existe déjà" });
    }

    const direction = await prisma.directions.create({
      data: {
        nom,
        code: code || null,
      },
    });

    return res.status(201).json(direction);
  } catch (err) {
    console.error("[createDirection] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/directions
export async function listDirections(req, res) {
  try {
    const directions = await prisma.directions.findMany({
      where: { deleted_at: null },
      orderBy: { nom: "asc" },
    });

    return res.json(directions);
  } catch (err) {
    console.error("[listDirections] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/directions/:uuid
export async function getDirection(req, res) {
  try {
    const { uuid } = req.params;

    const direction = await prisma.directions.findUnique({
      where: { uuid },
    });

    if (!direction || direction.deleted_at) {
      return res.status(404).json({ message: "Direction non trouvée" });
    }

    return res.json(direction);
  } catch (err) {
    console.error("[getDirection] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// PUT /api/hierarchy/directions/:uuid
export async function updateDirection(req, res) {
  try {
    const { uuid } = req.params;
    const { nom, code } = req.body;

    const direction = await prisma.directions.findUnique({
      where: { uuid },
    });

    if (!direction || direction.deleted_at) {
      return res.status(404).json({ message: "Direction non trouvée" });
    }

    if (code && code !== direction.code) {
      const existingCode = await prisma.directions.findUnique({
        where: { code },
      });
      if (existingCode) {
        return res.status(409).json({ message: "Ce code de direction existe déjà" });
      }
    }

    const updated = await prisma.directions.update({
      where: { uuid },
      data: {
        nom: nom ?? direction.nom,
        code: code ?? direction.code,
        updated_at: new Date(),
      },
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateDirection] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// DELETE (soft) /api/hierarchy/directions/:uuid
export async function softDeleteDirection(req, res) {
  try {
    const { uuid } = req.params;

    const direction = await prisma.directions.findUnique({
      where: { uuid },
    });

    if (!direction || direction.deleted_at) {
      return res.status(404).json({ message: "Direction non trouvée" });
    }

    await prisma.directions.update({
      where: { uuid },
      data: {
        deleted_at: new Date(),
      },
    });

    return res.json({ message: "Direction désactivée avec succès" });
  } catch (err) {
    console.error("[softDeleteDirection] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/// =======================
/// DEPARTEMENTS
/// =======================

// POST /api/hierarchy/departements
export async function createDepartement(req, res) {
  try {
    const { nom, code, direction_uuid } = req.body;

    if (!nom || !direction_uuid) {
      return res
        .status(400)
        .json({ message: "nom et direction_uuid sont obligatoires" });
    }

    const direction = await prisma.directions.findUnique({
      where: { uuid: direction_uuid },
    });

    if (!direction || direction.deleted_at) {
      return res.status(400).json({ message: "Direction invalide" });
    }

    if (code) {
      const existingCode = await prisma.departements.findUnique({
        where: { code },
      });
      if (existingCode) {
        return res.status(409).json({ message: "Ce code de département existe déjà" });
      }
    }

    const departement = await prisma.departements.create({
      data: {
        nom,
        code: code || null,
        direction_id: direction.id,
      },
    });

    return res.status(201).json(departement);
  } catch (err) {
    console.error("[createDepartement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/departements
// ?direction_uuid=... (optionnel)
export async function listDepartements(req, res) {
  try {
    const { direction_uuid } = req.query;
    let directionIdFilter;

    if (direction_uuid) {
      const direction = await prisma.directions.findUnique({
        where: { uuid: direction_uuid },
      });

      if (!direction || direction.deleted_at) {
        return res.status(400).json({ message: "Direction invalide" });
      }

      directionIdFilter = direction.id;
    }

    const departements = await prisma.departements.findMany({
      where: {
        deleted_at: null,
        ...(directionIdFilter && { direction_id: directionIdFilter }),
      },
      orderBy: { nom: "asc" },
    });

    return res.json(departements);
  } catch (err) {
    console.error("[listDepartements] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/departements/:uuid
export async function getDepartement(req, res) {
  try {
    const { uuid } = req.params;

    const departement = await prisma.departements.findUnique({
      where: { uuid },
    });

    if (!departement || departement.deleted_at) {
      return res.status(404).json({ message: "Département non trouvé" });
    }

    return res.json(departement);
  } catch (err) {
    console.error("[getDepartement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// PUT /api/hierarchy/departements/:uuid
export async function updateDepartement(req, res) {
  try {
    const { uuid } = req.params;
    const { nom, code, direction_uuid } = req.body;

    const departement = await prisma.departements.findUnique({
      where: { uuid },
    });

    if (!departement || departement.deleted_at) {
      return res.status(404).json({ message: "Département non trouvé" });
    }

    let directionId = departement.direction_id;

    if (direction_uuid !== undefined) {
      const direction = await prisma.directions.findUnique({
        where: { uuid: direction_uuid },
      });

      if (!direction || direction.deleted_at) {
        return res.status(400).json({ message: "Direction invalide" });
      }

      directionId = direction.id;
    }

    if (code && code !== departement.code) {
      const existingCode = await prisma.departements.findUnique({
        where: { code },
      });
      if (existingCode) {
        return res.status(409).json({ message: "Ce code de département existe déjà" });
      }
    }

    const updated = await prisma.departements.update({
      where: { uuid },
      data: {
        nom: nom ?? departement.nom,
        code: code ?? departement.code,
        direction_id: directionId,
        updated_at: new Date(),
      },
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateDepartement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// DELETE (soft) /api/hierarchy/departements/:uuid
export async function softDeleteDepartement(req, res) {
  try {
    const { uuid } = req.params;

    const departement = await prisma.departements.findUnique({
      where: { uuid },
    });

    if (!departement || departement.deleted_at) {
      return res.status(404).json({ message: "Département non trouvé" });
    }

    await prisma.departements.update({
      where: { uuid },
      data: {
        deleted_at: new Date(),
      },
    });

    return res.json({ message: "Département désactivé avec succès" });
  } catch (err) {
    console.error("[softDeleteDepartement] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

/// =======================
/// SERVICES
/// =======================

// POST /api/hierarchy/services
export async function createService(req, res) {
  try {
    const { nom, code, departement_uuid } = req.body;

    if (!nom || !departement_uuid) {
      return res
        .status(400)
        .json({ message: "nom et departement_uuid sont obligatoires" });
    }

    const departement = await prisma.departements.findUnique({
      where: { uuid: departement_uuid },
    });

    if (!departement || departement.deleted_at) {
      return res.status(400).json({ message: "Département invalide" });
    }

    if (code) {
      const existingCode = await prisma.services.findUnique({
        where: { code },
      });
      if (existingCode) {
        return res.status(409).json({ message: "Ce code de service existe déjà" });
      }
    }

    const service = await prisma.services.create({
      data: {
        nom,
        code: code || null,
        departement_id: departement.id,
      },
    });

    return res.status(201).json(service);
  } catch (err) {
    console.error("[createService] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/services
// ?departement_uuid=... (optionnel)
export async function listServices(req, res) {
  try {
    const { departement_uuid } = req.query;
    let depIdFilter;

    if (departement_uuid) {
      const dep = await prisma.departements.findUnique({
        where: { uuid: departement_uuid },
      });

      if (!dep || dep.deleted_at) {
        return res.status(400).json({ message: "Département invalide" });
      }

      depIdFilter = dep.id;
    }

    const services = await prisma.services.findMany({
      where: {
        deleted_at: null,
        ...(depIdFilter && { departement_id: depIdFilter }),
      },
      orderBy: { nom: "asc" },
    });

    return res.json(services);
  } catch (err) {
    console.error("[listServices] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// GET /api/hierarchy/services/:uuid
export async function getService(req, res) {
  try {
    const { uuid } = req.params;

    const service = await prisma.services.findUnique({
      where: { uuid },
    });

    if (!service || service.deleted_at) {
      return res.status(404).json({ message: "Service non trouvé" });
    }

    return res.json(service);
  } catch (err) {
    console.error("[getService] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// PUT /api/hierarchy/services/:uuid
export async function updateService(req, res) {
  try {
    const { uuid } = req.params;
    const { nom, code, departement_uuid } = req.body;

    const service = await prisma.services.findUnique({
      where: { uuid },
    });

    if (!service || service.deleted_at) {
      return res.status(404).json({ message: "Service non trouvé" });
    }

    let departementId = service.departement_id;

    if (departement_uuid !== undefined) {
      const dep = await prisma.departements.findUnique({
        where: { uuid: departement_uuid },
      });

      if (!dep || dep.deleted_at) {
        return res.status(400).json({ message: "Département invalide" });
      }

      departementId = dep.id;
    }

    if (code && code !== service.code) {
      const existingCode = await prisma.services.findUnique({
        where: { code },
      });
      if (existingCode) {
        return res.status(409).json({ message: "Ce code de service existe déjà" });
      }
    }

    const updated = await prisma.services.update({
      where: { uuid },
      data: {
        nom: nom ?? service.nom,
        code: code ?? service.code,
        departement_id: departementId,
        updated_at: new Date(),
      },
    });

    return res.json(updated);
  } catch (err) {
    console.error("[updateService] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}

// DELETE (soft) /api/hierarchy/services/:uuid
export async function softDeleteService(req, res) {
  try {
    const { uuid } = req.params;

    const service = await prisma.services.findUnique({
      where: { uuid },
    });

    if (!service || service.deleted_at) {
      return res.status(404).json({ message: "Service non trouvé" });
    }

    await prisma.services.update({
      where: { uuid },
      data: {
        deleted_at: new Date(),
      },
    });

    return res.json({ message: "Service désactivé avec succès" });
  } catch (err) {
    console.error("[softDeleteService] Erreur:", err);
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
}
