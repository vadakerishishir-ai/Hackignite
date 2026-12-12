import express from "express";
import { ingestEmail, getEmails, bulkUploadEmails, reprocessEmail } from "../controllers/emailController.js";
import upload from "../middleware/upload.js";

const router = express.Router();
router.post("/ingest", ingestEmail);
router.get("/", getEmails);
router.post("/bulk-upload", upload.single("file"), bulkUploadEmails);
router.post("/:id/reprocess", reprocessEmail);
export default router;
