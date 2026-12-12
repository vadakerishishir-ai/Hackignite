import express from "express";
import { createTicket, getTickets, getTicketById, updateTicket, updateTicketStatus, getTicketHistory } from "../controllers/ticketController.js";

const router = express.Router();
router.post("/", createTicket);
router.get("/", getTickets);
router.get("/:id/history", getTicketHistory);
router.get("/:id", getTicketById);
router.patch("/:id/status", updateTicketStatus);
router.patch("/:id", updateTicket);
export default router;
