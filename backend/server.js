import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.join(__dirname, "..", "frontend");

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.get("/api/health", async (req, res) => {
  const nlp = await nlpHealth();
  res.status(nlp.online ? 200 : 503).json({
    success: nlp.online,
    backend: "ok",
    nlp,
  });
});

app.use("/api/emails", emailRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/sla", slaRoutes);

// Return structured JSON 404 for unknown /api routes
app.use("/api", notFound);

// Serve MailMind frontend static files
if (fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir, { index: ["index.html"], dotfiles: "ignore" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return next();
    }
    return res.sendFile(path.join(frontendDir, "index.html"));
  });
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`HackIgnite running at http://localhost:${PORT}`);
});
