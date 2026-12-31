import crypto from "node:crypto";
import prisma from "../../config/db.js";

const ALLOWED_LOCALES = ["en", "am", "sid"];
const ALLOWED_CATEGORIES = new Set(["center", "services", "events", "facilities", "leadership"]);

let galleryTableReady = false;
let inMemoryGallery = [];

function parseLocalizedInput(val) {
  if (!val) return { en: "", am: "", sid: "" };
  let parsed = val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.startsWith("{")) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return { en: trimmed, am: trimmed, sid: trimmed };
      }
    } else {
      return { en: trimmed, am: trimmed, sid: trimmed };
    }
  }
  if (typeof parsed === "object" && !Array.isArray(parsed)) {
    const en = String(parsed.en || parsed.am || parsed.sid || "").trim();
    const am = String(parsed.am || parsed.en || parsed.sid || "").trim();
    const sid = String(parsed.sid || parsed.en || parsed.am || "").trim();
    return { en, am, sid };
  }
  return { en: "", am: "", sid: "" };
}

function localizeField(field, locale = "en") {
  if (!field) return "";
  if (typeof field === "string") return field;
  if (typeof field === "object") {
    return field[locale] || field.en || field.am || field.sid || "";
  }
  return String(field);
}

function sanitizeImageUrl(url) {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return null;
}

async function ensureGalleryTable() {
  if (galleryTableReady) return true;
  try {
    if (prisma.galleryImage) {
      try {
        await prisma.galleryImage.count();
        galleryTableReady = true;
        return true;
      } catch {
        // Table may not exist yet in DB even when Prisma model is generated; create it first
      }
    }
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "gallery_images" (
        "id" TEXT PRIMARY KEY,
        "title" JSONB,
        "caption" JSONB,
        "imageUrl" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'center',
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    galleryTableReady = true;
    return true;
  } catch (err) {
    console.warn("[gallery] Table check/bootstrap fallback to memory:", err.message);
    return false;
  }
}

function serializeGalleryItem(item, locale = "en", isRaw = false) {
  return {
    id: item.id,
    title: isRaw ? (item.title || { en: "", am: "", sid: "" }) : localizeField(item.title, locale),
    caption: isRaw ? (item.caption || { en: "", am: "", sid: "" }) : localizeField(item.caption, locale),
    imageUrl: item.imageUrl,
    category: item.category || "center",
    displayOrder: Number(item.displayOrder || 0),
    isActive: item.isActive !== false,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : item.createdAt,
    translations: {
      title: item.title || { en: "", am: "", sid: "" },
      caption: item.caption || { en: "", am: "", sid: "" },
    },
  };
}

/**
 * GET /api/gallery
 */
export async function listGalleryImages(req, res) {
  try {
    const locale = ALLOWED_LOCALES.includes(req.query?.locale) ? req.query.locale : "en";
    const isRaw = req.query?.raw === "true";
    const includeInactive = req.query?.includeInactive === "true";
    const category = typeof req.query?.category === "string" ? req.query.category.trim().toLowerCase() : "";

    const dbOk = await ensureGalleryTable();
    let rows = [];

    if (dbOk && prisma.galleryImage) {
      rows = await prisma.galleryImage.findMany({
        where: {
          ...(includeInactive ? {} : { isActive: true }),
          ...(category && category !== "all" ? { category } : {}),
        },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
      });
    } else if (dbOk) {
      rows = await prisma.$queryRawUnsafe(
        `SELECT * FROM "gallery_images" ${includeInactive ? "" : 'WHERE "isActive" = TRUE'} ORDER BY "displayOrder" ASC, "createdAt" DESC`
      );
      if (category && category !== "all") {
        rows = rows.filter((r) => (r.category || "center").toLowerCase() === category);
      }
    } else {
      rows = inMemoryGallery.filter(
        (r) => (includeInactive || r.isActive !== false) && (!category || category === "all" || r.category === category)
      );
    }

    return res.status(200).json({
      success: true,
      data: rows.map((row) => serializeGalleryItem(row, locale, isRaw)),
    });
  } catch (err) {
    console.error("[gallery] listGalleryImages error:", err.message);
    return res.status(500).json({ error: "Failed to load gallery images." });
  }
}

/**
 * POST /api/gallery (SUPER_ADMIN, OPERATOR)
 */
export async function createGalleryImage(req, res) {
  try {
    const imageUrl = sanitizeImageUrl(req.cloudinaryUrl || req.body?.imageUrl);
    if (!imageUrl) {
      return res.status(400).json({
        error: "Validation failed: Provide a valid uploaded image file or https:// / / image URL.",
      });
    }

    const title = parseLocalizedInput(req.body?.title);
    const caption = parseLocalizedInput(req.body?.caption);
    const rawCat = String(req.body?.category || "center").trim().toLowerCase();
    const category = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : "center";
    const displayOrder = Number.isFinite(Number(req.body?.displayOrder)) ? Number(req.body.displayOrder) : 0;
    const isActive = req.body?.isActive === undefined ? true : String(req.body.isActive) !== "false";

    const dbOk = await ensureGalleryTable();
    const id = `gal_${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date();
    let created;

    if (dbOk && prisma.galleryImage) {
      created = await prisma.galleryImage.create({
        data: { id, title, caption, imageUrl, category, displayOrder, isActive },
      });
    } else if (dbOk) {
      const inserted = await prisma.$queryRawUnsafe(
        `INSERT INTO "gallery_images" ("id", "title", "caption", "imageUrl", "category", "displayOrder", "isActive", "createdAt", "updatedAt")
         VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, $6, $7, $8, $8) RETURNING *;`,
        id,
        JSON.stringify(title),
        JSON.stringify(caption),
        imageUrl,
        category,
        displayOrder,
        isActive,
        now
      );
      created = inserted[0];
    } else {
      created = { id, title, caption, imageUrl, category, displayOrder, isActive, createdAt: now, updatedAt: now };
      inMemoryGallery.unshift(created);
    }

    return res.status(201).json({
      success: true,
      data: serializeGalleryItem(created, "en", true),
    });
  } catch (err) {
    console.error("[gallery] createGalleryImage error:", err.message);
    return res.status(500).json({ error: "Failed to add gallery image." });
  }
}

/**
 * PUT /api/gallery/:id (SUPER_ADMIN, OPERATOR)
 */
export async function updateGalleryImage(req, res) {
  try {
    const { id } = req.params;
    const dbOk = await ensureGalleryTable();

    const updates = {};
    if (req.cloudinaryUrl || req.body?.imageUrl !== undefined) {
      const sanitized = sanitizeImageUrl(req.cloudinaryUrl || req.body.imageUrl);
      if (!sanitized) {
        return res.status(400).json({ error: "Invalid image URL." });
      }
      updates.imageUrl = sanitized;
    }
    if (req.body?.title !== undefined) updates.title = parseLocalizedInput(req.body.title);
    if (req.body?.caption !== undefined) updates.caption = parseLocalizedInput(req.body.caption);
    if (req.body?.category !== undefined) {
      const cat = String(req.body.category).trim().toLowerCase();
      if (ALLOWED_CATEGORIES.has(cat)) updates.category = cat;
    }
    if (req.body?.displayOrder !== undefined && Number.isFinite(Number(req.body.displayOrder))) {
      updates.displayOrder = Number(req.body.displayOrder);
    }
    if (req.body?.isActive !== undefined) {
      updates.isActive = String(req.body.isActive) !== "false";
    }

    if (dbOk && prisma.galleryImage) {
      const updated = await prisma.galleryImage.update({
        where: { id },
        data: updates,
      });
      return res.status(200).json({ success: true, data: serializeGalleryItem(updated, "en", true) });
    }

    if (dbOk) {
      const existingRows = await prisma.$queryRawUnsafe(`SELECT * FROM "gallery_images" WHERE "id" = $1`, id);
      const existing = existingRows[0];
      if (!existing) return res.status(404).json({ error: "Gallery image not found." });
      const merged = { ...existing, ...updates, updatedAt: new Date() };
      const rows = await prisma.$queryRawUnsafe(
        `UPDATE "gallery_images"
         SET "title" = $2::jsonb, "caption" = $3::jsonb, "imageUrl" = $4, "category" = $5, "displayOrder" = $6, "isActive" = $7, "updatedAt" = $8
         WHERE "id" = $1 RETURNING *;`,
        id,
        JSON.stringify(merged.title),
        JSON.stringify(merged.caption),
        merged.imageUrl,
        merged.category,
        Number(merged.displayOrder || 0),
        Boolean(merged.isActive),
        merged.updatedAt
      );
      return res.status(200).json({ success: true, data: serializeGalleryItem(rows[0], "en", true) });
    }

    const idx = inMemoryGallery.findIndex((i) => i.id === id);
    if (idx === -1) return res.status(404).json({ error: "Gallery image not found." });
    inMemoryGallery[idx] = { ...inMemoryGallery[idx], ...updates };
    return res.status(200).json({ success: true, data: serializeGalleryItem(inMemoryGallery[idx], "en", true) });
  } catch (err) {
    console.error("[gallery] updateGalleryImage error:", err.message);
    return res.status(500).json({ error: "Failed to update gallery image." });
  }
}

/**
 * DELETE /api/gallery/:id (SUPER_ADMIN, OPERATOR)
 */
export async function deleteGalleryImage(req, res) {
  try {
    const { id } = req.params;
    const dbOk = await ensureGalleryTable();

    if (dbOk && prisma.galleryImage) {
      await prisma.galleryImage.delete({ where: { id } });
      return res.status(200).json({ success: true, message: "Gallery image removed." });
    }
    if (dbOk) {
      await prisma.$executeRawUnsafe(`DELETE FROM "gallery_images" WHERE "id" = $1`, id);
      return res.status(200).json({ success: true, message: "Gallery image removed." });
    }

    inMemoryGallery = inMemoryGallery.filter((i) => i.id !== id);
    return res.status(200).json({ success: true, message: "Gallery image removed." });
  } catch (err) {
    console.error("[gallery] deleteGalleryImage error:", err.message);
    return res.status(500).json({ error: "Failed to delete gallery image." });
  }
}
