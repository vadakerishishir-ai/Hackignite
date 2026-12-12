import express from "express";
import { createTicket, getTickets, getTicketById, updateTicket, updateTicketStatus, resolveTicket, getTicketHistory, getSlaAlertSummary } from "../controllers/ticketController.js";

const router = express.Router();
router.post("/", createTicket);
router.get("/", getTickets);
router.get("/alerts/summary", getSlaAlertSummary); // must stay above "/:id"
router.get("/:id/history", getTicketHistory);
router.get("/:id", getTicketById);
router.patch("/:id/status", updateTicketStatus);
router.patch("/:id/resolve", resolveTicket);
router.patch("/:id", updateTicket);
export default router;
