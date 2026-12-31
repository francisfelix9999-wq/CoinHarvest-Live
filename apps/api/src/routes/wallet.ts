import { Router } from "express";
import { pool } from "../db.js";
import type { AuthedRequest } from "../auth.js";

export const walletRouter = Router();

const EVM_REGEX = /^0x[a-fA-F0-9]{40}$/;

walletRouter.post("/wallet", async (req: AuthedRequest, res) => {
  const tgId = String(req.tgUser!.id);
  const walletAddress = String(req.body?.walletAddress || "").trim();

  if (!EVM_REGEX.test(walletAddress)) {
    return res.status(400).json({ message: "Enter a valid 0x EVM wallet address" });
  }

  await pool.query(
    `UPDATE users SET wallet_address = $1, updated_at = NOW() WHERE telegram_id = $2`,
    [walletAddress.toLowerCase(), tgId]
  );

  return res.json({ ok: true, walletAddress: walletAddress.toLowerCase() });
});
