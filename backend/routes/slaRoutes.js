import express from "express";
import { getRules, updateRule, getTicketSla, getConfig, putConfig, getAlerts, seed } from "../controllers/slaController.js";

const router = express.Router();
router.get("/rules", getRules);
router.patch("/rules/:id", updateRule);
router.get("/config", getConfig);
router.put("/config", putConfig);
router.get("/alerts", getAlerts);
router.post("/seed", seed);
router.get("/ticket/:id", getTicketSla);
export default router;
