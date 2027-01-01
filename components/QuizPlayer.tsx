import { useEffect, useState } from "react";
import { api } from "../lib/api";

interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
}

interface QuizPlayerProps {
  mode: "daily" | "mixed" | "logic" | "memory" | "category";
  categorySlug?: string;
  practice?: boolean;
  onExit: () => void | Promise<void>;
}

export function QuizPlayer({
  mode,
  categorySlug,
  practice,
  onExit,
}: QuizPlayerProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{
    correct: number;
    total: number;
    pointsEarned: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ mode });
    if (categorySlug) params.set("category", categorySlug);
    if (practice) params.set("practice", "1");

    api<{ questions: QuizQuestion[] }>(`/api/rounds/start?${params.toString()}`)
      .then((data) => setQuestions(data.questions ?? []))
      .catch((e: any) => setError(e?.message || "Failed to load quiz round"))
      .finally(() => setLoading(false));
  }, [mode, categorySlug, practice]);

  const current = questions[index];

  async function handleFinish() {
    setSubmitting(true);
    try {
      const summary = await api<{
        correct: number;
        total: number;
        pointsEarned: number;
      }>("/api/rounds/submit", {
        method: "POST",
        body: JSON.stringify({ mode, categorySlug, practice, answers }),
      });
      setResult(summary);
    } catch (e: any) {
      setError(e?.message || "Failed to submit round");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E1621] text-white p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-[#1D2A38] pb-3 mb-4">
          <div className="text-sm font-bold capitalize">
            {mode} {practice ? "(Practice)" : ""}
          </div>
          <button
            onClick={() => void onExit()}
            className="text-xs text-slate-300 bg-[#17212B] border border-[#232E3C] px-3 py-1.5 rounded-full"
          >
            Exit
          </button>
        </div>

        {loading && <p className="text-sm text-slate-400">Loading questions...</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}

        {!loading && !error && result && (
          <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-5 text-center space-y-2">
            <div className="text-2xl font-extrabold">Round Complete</div>
            <div className="text-sm text-slate-300">
              {result.correct} / {result.total} correct
            </div>
            <div className="text-[#F5B731] font-bold text-lg">
              +{result.pointsEarned.toLocaleString()} pts
            </div>
          </div>
        )}

        {!loading && !error && !result && current && (
          <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4 space-y-3">
            <div className="text-xs text-slate-400">
              Question {index + 1} of {questions.length}
            </div>
            <h2 className="text-base font-bold">{current.prompt}</h2>
            <div className="space-y-2">
              {current.options.map((opt, optIdx) => {
                const selected = answers[current.id] === optIdx;
                return (
                  <button
                    key={optIdx}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [current.id]: optIdx }))
                    }
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm ${
                      selected
                        ? "bg-[#2B7EF6]/20 border-[#2B7EF6] text-white"
                        : "bg-[#0E1621] border-[#232E3C] text-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {!loading && !error && (
        <div className="pt-4 flex gap-2">
          {result ? (
            <button
              onClick={() => void onExit()}
              className="w-full bg-[#2B7EF6] text-white font-bold py-3 rounded-xl text-sm"
            >
              Back to CoinHarvest
            </button>
          ) : (
            <>
              {index > 0 && (
                <button
                  onClick={() => setIndex((i) => i - 1)}
                  className="px-4 py-3 rounded-xl bg-[#17212B] border border-[#232E3C] text-sm"
                >
                  Prev
                </button>
              )}
              {index < questions.length - 1 ? (
                <button
                  onClick={() => setIndex((i) => i + 1)}
                  className="flex-1 bg-[#2B7EF6] text-white font-bold py-3 rounded-xl text-sm"
                >
                  Next
                </button>
              ) : (
                <button
                  disabled={submitting}
                  onClick={() => void handleFinish()}
                  className="flex-1 bg-[#2B7EF6] disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm"
                >
                  {submitting ? "Submitting..." : "Submit Round"}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
