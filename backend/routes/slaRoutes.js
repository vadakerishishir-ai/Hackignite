import express from "express";
import { getRules, updateRule, getTicketSla } from "../controllers/slaController.js";

const router = express.Router();
router.get("/rules", getRules);
router.patch("/rules/:id", updateRule);
router.get("/ticket/:id", getTicketSla);
export default router;
