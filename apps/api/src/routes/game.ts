import { Router } from "express";
import crypto from "crypto";
import { pool } from "../db.js";
import type { AuthedRequest } from "../auth.js";

export const gameRouter = Router();

const SESSIONS = new Map<
  string,
  {
    telegramId: string;
    title: string;
    isScored: boolean;
    questions: { id: string; prompt: string; options: string[]; correctIndex: number }[];
  }
>();

async function ensureUser(req: AuthedRequest) {
  const u = req.tgUser!;
  const tgId = String(u.id);
  const displayName = [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || `Player ${tgId}`;
  const refCode = `CH${tgId.slice(-6)}`;

  await pool.query(
    `INSERT INTO users (telegram_id, display_name, avatar_url, referral_code)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (telegram_id) DO UPDATE
       SET display_name = EXCLUDED.display_name,
           avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url)`,
    [tgId, displayName, u.photo_url ?? null, refCode]
  );

  const { rows } = await pool.query(`SELECT * FROM users WHERE telegram_id = $1`, [tgId]);
  return rows[0];
}

gameRouter.get("/me", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const todayUtc = new Date().toISOString().slice(0, 10);
  const lastCheckinUtc = row.last_checkin_at ? new Date(row.last_checkin_at).toISOString().slice(0, 10) : null;

  return res.json({
    id: row.id,
    telegramId: row.telegram_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    points: Number(row.points || 0),
    streakDays: Number(row.streak_days || 0),
    scoredRounds: Number(row.scored_rounds || 0),
    accuracyPct: Number(row.accuracy_pct || 0),
    playsRemaining: Math.max(0, Number(row.plays_remaining ?? 3)),
    checkedInToday: lastCheckinUtc === todayUtc,
    qualifiedReferrals: Number(row.qualified_referrals || 0),
    referralPoints: Number(row.referral_points || 0),
    referralCode: row.referral_code,
    tasks: {
      telegramJoined: Boolean(row.task_telegram),
      xFollowed: Boolean(row.task_x),
      youtubeSubscribed: Boolean(row.task_youtube),
    },
  });
});

gameRouter.get("/categories", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT slug, name, question_count AS "questionCount", icon FROM categories ORDER BY name ASC`
  );
  res.json(rows);
});

gameRouter.post("/checkin", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const todayUtc = new Date().toISOString().slice(0, 10);
  const eventKey = `checkin:${row.telegram_id}:${todayUtc}`;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO point_events (user_id, event_key, delta, reason)
       VALUES ($1, $2, 1000, 'daily_checkin')
       ON CONFLICT (event_key) DO NOTHING
       RETURNING id`,
      [row.id, eventKey]
    );

    if (inserted.rowCount && inserted.rowCount > 0) {
      await client.query(
        `UPDATE users
         SET points = points + 1000,
             streak_days = streak_days + 1,
             last_checkin_at = NOW()
         WHERE id = $1`,
        [row.id]
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }

  const updated = await ensureUser(req);
  return res.json({
    id: updated.id,
    telegramId: updated.telegram_id,
    displayName: updated.display_name,
    avatarUrl: updated.avatar_url,
    points: Number(updated.points || 0),
    streakDays: Number(updated.streak_days || 0),
    scoredRounds: Number(updated.scored_rounds || 0),
    accuracyPct: Number(updated.accuracy_pct || 0),
    playsRemaining: Math.max(0, Number(updated.plays_remaining ?? 3)),
    checkedInToday: true,
    qualifiedReferrals: Number(updated.qualified_referrals || 0),
    referralPoints: Number(updated.referral_points || 0),
    referralCode: updated.referral_code,
    tasks: {
      telegramJoined: Boolean(updated.task_telegram),
      xFollowed: Boolean(updated.task_x),
      youtubeSubscribed: Boolean(updated.task_youtube),
    },
  });
});

gameRouter.post("/tasks/:task/verify", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const task = String(req.params.task);
  const colMap: Record<string, string> = {
    telegram: "task_telegram",
    x: "task_x",
    youtube: "task_youtube",
  };
  const col = colMap[task];
  if (!col) return res.status(400).json({ message: "Unknown task" });

  await pool.query(`UPDATE users SET ${col} = TRUE WHERE id = $1`, [row.id]);
  return res.json({ ok: true, task });
});

gameRouter.post("/rounds/start", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const mode = String(req.body?.mode || "mixed");
  const practice = Boolean(req.body?.practice) || Number(row.plays_remaining ?? 0) <= 0;
  const count = mode === "daily" ? 10 : 5;
  const title =
    mode === "daily"
      ? "Daily Challenge"
      : mode === "category"
      ? String(req.body?.categorySlug || "Category Quiz")
      : `${mode[0].toUpperCase()}${mode.slice(1)} Quiz`;

  const questions = Array.from({ length: count }, (_, i) => ({
    id: `q_${i + 1}`,
    prompt: `${title} question #${i + 1}: Which concept protects airdrops from Sybil farmers?`,
    options: ["Proof of eligibility", "Unlimited clones", "Zero verification", "Duplicate wallets"],
    correctIndex: 0,
  }));

  const sessionId = crypto.randomUUID();
  SESSIONS.set(sessionId, {
    telegramId: row.telegram_id,
    title,
    isScored: !practice,
    questions,
  });

  return res.json({
    sessionId,
    title,
    isScored: !practice,
    questions: questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
  });
});

gameRouter.post("/rounds/submit", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const sessionId = String(req.body?.sessionId || "");
  const answers = (req.body?.answers || {}) as Record<string, number>;
  const session = SESSIONS.get(sessionId);

  if (!session || session.telegramId !== row.telegram_id) {
    return res.status(400).json({ message: "Invalid or expired round session" });
  }
  SESSIONS.delete(sessionId);

  let correct = 0;
  const results: Record<string, { selected: number | null; correctIndex: number; isCorrect: boolean }> = {};

  for (const q of session.questions) {
    const selected = typeof answers[q.id] === "number" ? answers[q.id] : null;
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correct += 1;
    results[q.id] = { selected, correctIndex: q.correctIndex, isCorrect };
  }

  const pointsEarned = session.isScored ? correct * 50 : 0;
  const roundId = crypto.randomUUID();

  await pool.query(
    `INSERT INTO rounds (id, user_id, title, correct_count, total_count, points_earned, is_scored)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [roundId, row.id, session.title, correct, session.questions.length, pointsEarned, session.isScored]
  );

  if (session.isScored) {
    await pool.query(
      `UPDATE users
       SET points = points + $1,
           scored_rounds = scored_rounds + 1,
           plays_remaining = GREATEST(0, plays_remaining - 1)
       WHERE id = $2`,
      [pointsEarned, row.id]
    );
  }

  return res.json({
    roundId,
    correct,
    total: session.questions.length,
    pointsEarned,
    isScored: session.isScored,
    results,
  });
});

gameRouter.get("/leaderboard", async (req: AuthedRequest, res) => {
  const tgId = String(req.tgUser!.id);
  const { rows } = await pool.query(
    `SELECT id, telegram_id, display_name, points
     FROM users
     ORDER BY points DESC
     LIMIT 50`
  );

  res.json(
    rows.map((r, idx) => ({
      rank: idx + 1,
      userId: r.id,
      displayName: r.display_name,
      points: Number(r.points || 0),
      isCurrentUser: r.telegram_id === tgId,
    }))
  );
});

gameRouter.get("/rounds/recent", async (req: AuthedRequest, res) => {
  const row = await ensureUser(req);
  const { rows } = await pool.query(
    `SELECT id, title, correct_count AS correct, total_count AS total, points_earned AS "pointsEarned", created_at AS "playedAt"
     FROM rounds
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 20`,
    [row.id]
  );
  res.json(rows);
});
