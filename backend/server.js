import express from "express";
import cors from "cors";
import "dotenv/config";

import "./config/db.js";
import { nlpHealth } from "./services/nlpClient.js";
import emailRoutes from "./routes/emailRoutes.js";
import ticketRoutes from "./routes/ticketRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import slaRoutes from "./routes/slaRoutes.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.get("/", (req, res) => {
  res.json({ success: true, message: "HackIgnite Backend Running" });
});

app.get("/api/health", async (req, res) => {
  const nlp = await nlpHealth();
  res.status(nlp.online ? 200 : 503).json({ success: nlp.online, backend: "ok", nlp });
});

app.use("/api/emails", emailRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/sla", slaRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`HackIgnite server running on port ${PORT}`));
