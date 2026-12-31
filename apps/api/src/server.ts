import "dotenv/config";
import express from "express";
import cors from "cors";
import { requireTelegramAuth } from "./auth.js";
import { gameRouter } from "./routes/game.js";
import { walletRouter } from "./routes/wallet.js";

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api", requireTelegramAuth, gameRouter, walletRouter);

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`CoinHarvest API listening on :${port}`);
});
