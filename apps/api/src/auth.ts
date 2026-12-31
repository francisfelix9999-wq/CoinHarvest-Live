import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

export interface AuthedRequest extends Request {
  tgUser?: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
  };
}

function verifyInitData(initData: string, botToken: string) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;

  params.delete("hash");
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computedHash = crypto.createHmac("sha256", secretKey).update(checkString).digest("hex");

  const hashBuf = Buffer.from(hash, "utf8");
  const compBuf = Buffer.from(computedHash, "utf8");
  if (hashBuf.length !== compBuf.length) return null;
  if (!crypto.timingSafeEqual(hashBuf, compBuf)) return null;

  const authDate = Number(params.get("auth_date") || "0");
  if (Math.floor(Date.now() / 1000) - authDate > 86400) return null;

  const userRaw = params.get("user");
  if (!userRaw) return null;
  return JSON.parse(userRaw);
}

export function requireTelegramAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) {
    return res.status(500).json({ message: "BOT_TOKEN not configured" });
  }

  const header = req.header("Authorization") || "";
  const match = header.match(/^tma\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ message: "Missing Telegram initData" });
  }

  try {
    const tgUser = verifyInitData(match[1], botToken);
    if (!tgUser?.id) {
      return res.status(401).json({ message: "Invalid Telegram initData" });
    }
    req.tgUser = tgUser;
    return next();
  } catch {
    return res.status(401).json({ message: "Auth verification failed" });
  }
}
