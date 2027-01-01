import { useEffect, useState } from "react";
import { api } from "./lib/api";
import { QuizPlayer } from "./apps/web/src/QuizPlayer";
import type { UserProfile, LeaderboardEntry, RecentRound, Category } from "./types";

type Tab = "play" | "leaderboard" | "rewards" | "profile";

interface ActiveRound {
  mode: "daily" | "mixed" | "logic" | "memory" | "category";
  categorySlug?: string;
  practice?: boolean;
}

export default function App() {
  const [tab, setTab] = useState<Tab>("play");
  const [activeRound, setActiveRound] = useState<ActiveRound | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [recentRounds, setRecentRounds] = useState<RecentRound[]>([]);
  const [search, setSearch] = useState("");
  const [walletInput, setWalletInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    const me = await api<UserProfile>("/api/me");
    setUser(me);
  }

  useEffect(() => {
    const tg = (window as any)?.Telegram?.WebApp;
    tg?.ready();
    tg?.expand();

    Promise.all([api<UserProfile>("/api/me"), api<Category[]>("/api/categories")])
      .then(([me, cats]) => {
        setUser(me);
        setCategories(cats);
      })
      .catch((e: any) => setError(e.message || "Failed to connect to CoinHarvest API"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === "leaderboard") {
      api<LeaderboardEntry[]>("/api/leaderboard").then(setLeaders).catch(() => {});
    } else if (tab === "profile") {
      api<RecentRound[]>("/api/rounds/recent").then(setRecentRounds).catch(() => {});
    }
  }, [tab]);

  async function handleCheckIn() {
    setStatusMsg(null);
    try {
      const updated = await api<UserProfile>("/api/checkin", { method: "POST" });
      setUser(updated);
      setStatusMsg("Daily check-in recorded.");
    } catch (e: any) {
      setStatusMsg(e.message || "Check-in failed.");
    }
  }

  function handleInvite() {
    const botUsername = import.meta.env.VITE_BOT_USERNAME;
    if (!botUsername) {
      setStatusMsg("Set VITE_BOT_USERNAME before sharing invites.");
      return;
    }
    const url = `https://t.me/${botUsername}?startapp=${user?.referralCode ?? ""}`;
    (window as any)?.Telegram?.WebApp?.openTelegramLink(
      `https://t.me/share/url?url=${encodeURIComponent(url)}`
    );
  }

  async function handleVerifyTask(task: "telegram" | "x" | "youtube") {
    setStatusMsg(null);
    try {
      await api(`/api/tasks/${task}/verify`, { method: "POST" });
      await refreshUser();
      setStatusMsg(`${task.toUpperCase()} task verified.`);
    } catch (e: any) {
      setStatusMsg(e.message || "Task verification failed.");
    }
  }

  async function handleSaveWallet() {
    setStatusMsg(null);
    try {
      await api("/api/wallet", {
        method: "POST",
        body: JSON.stringify({ walletAddress: walletInput }),
      });
      await refreshUser();
      setWalletInput("");
      setStatusMsg("Wallet bound successfully.");
    } catch (e: any) {
      setStatusMsg(e.message || "Invalid wallet address.");
    }
  }

  if (activeRound) {
    return (
      <QuizPlayer
        mode={activeRound.mode}
        categorySlug={activeRound.categorySlug}
        practice={activeRound.practice}
        onExit={async () => {
          setActiveRound(null);
          await refreshUser();
          if (tab === "profile") {
            api<RecentRound[]>("/api/rounds/recent").then(setRecentRounds).catch(() => {});
          }
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0E1621] text-slate-400 flex items-center justify-center text-sm">
        Connecting to CoinHarvest...
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-[#0E1621] text-white flex flex-col items-center justify-center p-6 text-center">
        <p className="text-red-400 text-sm mb-2">Unable to load CoinHarvest account</p>
        <p className="text-slate-400 text-xs">{error}</p>
      </div>
    );
  }

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#0E1621] text-white pb-20 font-sans">
      <header className="sticky top-0 z-20 bg-[#0E1621]/95 backdrop-blur px-4 py-3 flex items-center justify-between border-b border-[#1D2A38]">
        <div className="flex items-center gap-2 font-bold text-base">
          <img src="/logo.png" alt="CoinHarvest" className="w-7 h-7 rounded-full" />
          <span>CoinHarvest</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[#17212B] border border-[#232E3C] px-2.5 py-1 rounded-full text-xs font-semibold">
            <span>🔥</span>
            <span>{user.streakDays}</span>
          </div>
          <div className="flex items-center gap-1 bg-[#17212B] border border-[#232E3C] px-2.5 py-1 rounded-full text-xs font-semibold text-[#F5B731]">
            <span>🪙</span>
            <span>{user.points.toLocaleString()} pts</span>
          </div>
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#2B7EF6] flex items-center justify-center text-xs font-bold">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </header>

      <main className="px-4 pt-4 space-y-4">
        {statusMsg && (
          <div className="bg-[#17212B] border border-[#2B7EF6]/40 text-[#5AA8FF] text-xs rounded-xl px-3 py-2">
            {statusMsg}
          </div>
        )}

        {tab === "play" && (
          <>
            <div className="rounded-2xl bg-gradient-to-r from-[#2B7EF6] to-[#38BDF8] p-5">
              <h2 className="text-2xl font-extrabold">Daily Challenge</h2>
              <p className="text-sm text-white/90 mt-1">10 questions · Daily streak</p>
              <button
                onClick={() =>
                  setActiveRound({ mode: "daily", practice: user.playsRemaining <= 0 })
                }
                className="mt-4 bg-white text-[#2B7EF6] font-bold text-sm px-5 py-2 rounded-full"
              >
                ▶ {user.playsRemaining > 0 ? "Play" : "Practice"}
              </button>
            </div>

            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-[#232E3C]">
                <button
                  disabled={user.checkedInToday}
                  onClick={handleCheckIn}
                  className="py-3 text-sm font-medium disabled:text-slate-400"
                >
                  {user.checkedInToday ? "✓ Checked in" : "Check in (+1,000)"}
                </button>
                <button
                  onClick={handleInvite}
                  className="py-3 text-sm font-medium text-[#5AA8FF]"
                >
                  Invite <span className="text-white">+2000</span>
                </button>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[#232E3C] border-t border-[#232E3C] text-xs text-slate-300">
                <button onClick={() => handleVerifyTask("telegram")} className="py-2.5 text-center">
                  Telegram {user.tasks.telegramJoined ? "✓" : ""}
                </button>
                <button onClick={() => handleVerifyTask("x")} className="py-2.5 text-center">
                  X {user.tasks.xFollowed ? "✓" : ""}
                </button>
                <button onClick={() => handleVerifyTask("youtube")} className="py-2.5 text-center">
                  YouTube {user.tasks.youtubeSubscribed ? "✓" : ""}
                </button>
              </div>
            </div>

            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-lg">Quick play</h3>
                <span className="text-xs text-amber-400">
                  ⚡ {user.playsRemaining > 0 ? `${user.playsRemaining} plays left` : "Out of plays"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  onClick={() => setActiveRound({ mode: "mixed" })}
                  className="bg-[#EDE9FE] text-slate-900 rounded-2xl p-3 text-left"
                >
                  <div className="font-bold text-sm leading-tight">Mixed Quiz</div>
                  <div className="text-[11px] text-slate-600 mt-1">5 random questions</div>
                </button>
                <button
                  onClick={() => setActiveRound({ mode: "logic" })}
                  className="bg-[#DCFCE7] text-slate-900 rounded-2xl p-3 text-left"
                >
                  <div className="font-bold text-sm leading-tight">Logic Puzzles</div>
                  <div className="text-[11px] text-slate-600 mt-1">5 brain teasers</div>
                </button>
                <button
                  onClick={() => setActiveRound({ mode: "memory" })}
                  className="bg-[#FFEDD5] text-slate-900 rounded-2xl p-3 text-left"
                >
                  <div className="font-bold text-sm leading-tight">Memory Rush</div>
                  <div className="text-[11px] text-slate-600 mt-1">5 patterns</div>
                </button>
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-2 gap-3">
                <h3 className="font-bold text-lg whitespace-nowrap">Quiz categories</h3>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search"
                  className="bg-[#17212B] border border-[#232E3C] rounded-full px-3 py-1.5 text-xs w-full max-w-[160px] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {filteredCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    onClick={() => setActiveRound({ mode: "category", categorySlug: cat.slug })}
                    className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-3.5 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{cat.icon}</span>
                      <div>
                        <div className="font-semibold text-sm">{cat.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {cat.questionCount} questions
                        </div>
                      </div>
                    </div>
                    <span className="text-slate-500 text-xs">›</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === "leaderboard" && (
          <section className="space-y-3">
            <h1 className="text-2xl font-extrabold">Leaderboard</h1>
            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4">
              <h2 className="font-bold text-base">🏆 All-time leaders</h2>
              <p className="text-xs text-slate-400 mb-3">Top 50 players by points</p>
              <div className="divide-y divide-[#232E3C]">
                {leaders.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No players ranked yet.</p>
                ) : (
                  leaders.map((row) => (
                    <div
                      key={row.userId}
                      className={`py-3 flex items-center justify-between text-sm ${
                        row.isCurrentUser ? "text-[#5AA8FF] font-semibold" : "text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate pr-3">
                        <span className="text-slate-400 text-xs w-7">#{row.rank}</span>
                        <span className="truncate">
                          {row.displayName} {row.isCurrentUser ? "(you)" : ""}
                        </span>
                      </div>
                      <span className="text-[#F5B731] font-semibold whitespace-nowrap">
                        🪙 {row.points.toLocaleString()} pts
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {tab === "rewards" && (
          <section className="space-y-3">
            <h1 className="text-2xl font-extrabold">Rewards</h1>
            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-6 text-center">
              <div className="text-4xl mb-2">🪙</div>
              <div className="text-3xl font-extrabold">{user.points.toLocaleString()} pts</div>
              <div className="text-xs text-slate-400 mt-1">Your all-time points balance</div>
              <button
                onClick={() => setTab("play")}
                className="mt-5 w-full bg-[#2B7EF6] hover:bg-[#256FE0] text-white font-bold py-3 rounded-xl text-sm"
              >
                Play a round →
              </button>
            </div>

            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4 space-y-2.5">
              <h3 className="font-bold text-base">Bind claim wallet</h3>
              <p className="text-xs text-slate-400">
                Save your EVM wallet address for the CoinHarvest Merkle airdrop snapshot.
              </p>
              <div className="flex gap-2">
                <input
                  value={walletInput}
                  onChange={(e) => setWalletInput(e.target.value)}
                  placeholder="0x..."
                  className="flex-1 bg-[#0E1621] border border-[#232E3C] rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button
                  onClick={handleSaveWallet}
                  className="bg-[#2B7EF6] text-white font-bold text-xs px-4 py-2 rounded-xl"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4">
              <h3 className="font-bold text-base mb-1">Invite friends · +2,000 pts</h3>
              <p className="text-sm text-slate-400 mb-2">
                Earn 2,000 points when a new player joins through your link and finishes their first scored round.
              </p>
              <div className="text-sm font-semibold">
                {user.qualifiedReferrals} qualified · {user.referralPoints.toLocaleString()} pts
              </div>
            </div>

            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4">
              <h3 className="font-bold text-base mb-1">How to earn</h3>
              <p className="text-sm text-slate-400">
                Practice earns no points. In scored rounds, each correct answer earns 50 points. Check in daily on the Play tab for 1,000 extra points. Resets at midnight UTC.
              </p>
            </div>
          </section>
        )}

        {tab === "profile" && (
          <section className="space-y-3">
            <h1 className="text-2xl font-extrabold">Profile</h1>
            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-5 text-center">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="w-16 h-16 rounded-full mx-auto mb-3 object-cover"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#2B7EF6] mx-auto mb-3 flex items-center justify-center text-2xl font-bold">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="font-bold text-lg">{user.displayName}</div>
              <div className="text-[#F5B731] font-semibold text-sm mt-1">
                🪙 {user.points.toLocaleString()} pts
              </div>
              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-[#232E3C]">
                <div>
                  <div className="font-extrabold text-lg">{user.scoredRounds}</div>
                  <div className="text-[11px] text-slate-400">Scored rounds</div>
                </div>
                <div>
                  <div className="font-extrabold text-lg">{user.streakDays}</div>
                  <div className="text-[11px] text-slate-400">Day streak</div>
                </div>
                <div>
                  <div className="font-extrabold text-lg">{user.accuracyPct}%</div>
                  <div className="text-[11px] text-slate-400">Accuracy</div>
                </div>
              </div>
            </div>

            <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4">
              <h2 className="font-bold text-base mb-2">Recent rounds</h2>
              <div className="divide-y divide-[#232E3C]">
                {recentRounds.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No scored rounds yet.</p>
                ) : (
                  recentRounds.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-sm">{r.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.correct}/{r.total} correct · {new Date(r.playedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="text-[#F5B731] font-semibold text-sm">
                        🪙 {r.pointsEarned} pts
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-[#17212B] border-t border-[#232E3C] grid grid-cols-4 py-2 text-[11px]">
        {(
          [
            { id: "play", label: "Play", icon: "🎮" },
            { id: "leaderboard", label: "Leaderboard", icon: "🏆" },
            { id: "rewards", label: "Rewards", icon: "🎁" },
            { id: "profile", label: "Profile", icon: "👤" },
          ] as { id: Tab; label: string; icon: string }[]
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center gap-0.5 ${
              tab === item.id ? "text-[#5AA8FF] font-semibold" : "text-slate-400"
            }`}
          >
            <span className="text-base">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
