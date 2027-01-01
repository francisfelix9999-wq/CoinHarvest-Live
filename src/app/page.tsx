const TASKS = [
  { id: "CH-101", label: "Daily check-in & streak verification", status: "Ready", reward: "+120 PTS" },
  { id: "CH-102", label: "Pool allocation sync (read-only)", status: "Queued", reward: "+350 PTS" },
  { id: "CH-103", label: "Webhook idempotency audit", status: "Pending", reward: "Guard" },
];

export default function HomePage() {
  return (
    <main className="wrap">
      <header className="topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 28 }}>Coin Harvest Live</h1>
          <p style={{ margin: "6px 0 0", color: "var(--muted)" }}>
            Production baseline for coin-harvest-live-g6g1.vercel.app
          </p>
        </div>
        <span className="badge">Production Build Active</span>
      </header>

      <section className="grid">
        <article className="card">
          <h2>Active Pool</h2>
          <p className="metric">0.00 LIVE</p>
        </article>
        <article className="card">
          <h2>Pending Claims</h2>
          <p className="metric">0</p>
        </article>
        <article className="card">
          <h2>Pipeline Status</h2>
          <p className="metric" style={{ color: "var(--accent)" }}>Healthy</p>
        </article>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ marginBottom: 4 }}>Ledger Queue</h2>
        {TASKS.map((task) => (
          <div className="row" key={task.id}>
            <div>
              <strong>{task.id}</strong> — {task.label}
            </div>
            <div style={{ color: "var(--accent)" }}>
              {task.reward} · {task.status}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
