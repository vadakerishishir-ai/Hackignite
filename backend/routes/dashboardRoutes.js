import express from "express";
import { getStats, getCategories, getPriority, getSentiment } from "../controllers/dashboardController.js";

const router = express.Router();
router.get("/stats", getStats);
router.get("/categories", getCategories);
router.get("/priority", getPriority);
router.get("/sentiment", getSentiment);
export default router;
