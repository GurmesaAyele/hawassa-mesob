import express from "express";
import {
  listGalleryImages,
  createGalleryImage,
  updateGalleryImage,
  deleteGalleryImage,
} from "./gallery.controller.js";
import { authenticateAdmin, requireRole } from "../../middleware/auth.js";
import { handleGalleryImageUpload } from "../../middleware/upload.js";

const router = express.Router();

// Public routes
router.get("/", listGalleryImages);

// Protected admin routes (SUPER_ADMIN & OPERATOR)
router.post(
  "/",
  authenticateAdmin,
  requireRole("SUPER_ADMIN", "OPERATOR"),
  handleGalleryImageUpload,
  createGalleryImage
);

router.put(
  "/:id",
  authenticateAdmin,
  requireRole("SUPER_ADMIN", "OPERATOR"),
  handleGalleryImageUpload,
  updateGalleryImage
);

router.delete(
  "/:id",
  authenticateAdmin,
  requireRole("SUPER_ADMIN", "OPERATOR"),
  deleteGalleryImage
);

export default router;
