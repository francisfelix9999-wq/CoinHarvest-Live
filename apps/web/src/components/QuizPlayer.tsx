import { useEffect, useState } from "react";
import { api } from "../lib/api";

interface Question {
  id: string;
  prompt: string;
  options: string[];
}

interface StartResponse {
  sessionId: string;
  title: string;
  isScored: boolean;
  questions: Question[];
}

interface SubmitResponse {
  roundId: string;
  correct: number;
  total: number;
  pointsEarned: number;
  isScored: boolean;
  results: Record<string, { selected: number | null; correctIndex: number; isCorrect: boolean }>;
}

interface QuizPlayerProps {
  mode: "daily" | "mixed" | "logic" | "memory" | "category";
  categorySlug?: string;
  practice?: boolean;
  onExit: () => void;
}

export function QuizPlayer({ mode, categorySlug, practice = false, onExit }: QuizPlayerProps) {
  const [session, setSession] = useState<StartResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api<StartResponse>("/api/rounds/start", {
      method: "POST",
      body: JSON.stringify({ mode, categorySlug, practice }),
    })
      .then((data) => {
        if (!active) return;
        setSession(data);
        setSecondsLeft(15);
      })
      .catch((e: any) => {
        if (!active) return;
        setError(e.message || "Could not start round");
      });
    return () => {
      active = false;
    };
  }, [mode, categorySlug, practice]);

  async function submitRound(finalAnswers: Record<string, number>) {
    if (!session || submitting || result) return;
    setSubmitting(true);
    try {
      const data = await api<SubmitResponse>("/api/rounds/submit", {
        method: "POST",
        body: JSON.stringify({ sessionId: session.sessionId, answers: finalAnswers }),
      });
      setResult(data);
    } catch (e: any) {
      setError(e.message || "Failed to submit round");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!session || result || submitting) return;
    if (secondsLeft <= 0) {
      handleNext(answers);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [session, result, submitting, secondsLeft, answers]);

  function handleSelect(questionId: string, optionIndex: number) {
    if (result || submitting) return;
    const nextAnswers = { ...answers, [questionId]: optionIndex };
    setAnswers(nextAnswers);
    handleNext(nextAnswers);
  }

  function handleNext(currentAnswers: Record<string, number>) {
    if (!session) return;
    if (index + 1 < session.questions.length) {
      setIndex((i) => i + 1);
      setSecondsLeft(15);
    } else {
      submitRound(currentAnswers);
    }
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0E1621] text-white p-6 flex flex-col items-center justify-center text-center">
        <p className="text-red-400 text-sm mb-4">{error}</p>
        <button onClick={onExit} className="bg-[#2B7EF6] px-5 py-2.5 rounded-xl text-sm font-bold">
          Back to Play
        </button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#0E1621] text-white flex items-center justify-center text-sm text-slate-400">
        Loading round...
      </div>
    );
  }

  if (result) {
    return (
      <div className="min-h-screen bg-[#0E1621] text-white p-4 space-y-4">
        <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-6 text-center">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            {result.isScored ? "Scored Round Complete" : "Practice Complete"}
          </div>
          <div className="text-4xl font-extrabold mt-2">
            {result.correct} / {result.total}
          </div>
          <div className="text-[#F5B731] font-bold text-lg mt-2">
            🪙 +{result.pointsEarned.toLocaleString()} pts
          </div>
          <button
            onClick={onExit}
            className="mt-6 w-full bg-[#2B7EF6] text-white font-bold py-3 rounded-xl text-sm"
          >
            Back to Play
          </button>
        </div>

        <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-4 space-y-3">
          <h2 className="font-bold text-sm">Answer Breakdown</h2>
          {session.questions.map((q, idx) => {
            const r = result.results[q.id];
            return (
              <div key={q.id} className="border-t border-[#232E3C] pt-3 text-xs space-y-1">
                <div className="font-semibold text-white">
                  {idx + 1}. {q.prompt}
                </div>
                <div className={r?.isCorrect ? "text-emerald-400" : "text-rose-400"}>
                  Your answer: {r?.selected !== null && r?.selected !== undefined ? q.options[r.selected] : "Timed out"}
                </div>
                {!r?.isCorrect && (
                  <div className="text-slate-300">Correct: {q.options[r.correctIndex]}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const question = session.questions[index];
  const progressPct = ((index + 1) / session.questions.length) * 100;

  return (
    <div className="min-h-screen bg-[#0E1621] text-white p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <button onClick={onExit} className="text-xs text-slate-400">
          ← Exit
        </button>
        <div className="text-xs font-semibold text-slate-300">
          {session.title} · {index + 1}/{session.questions.length}
        </div>
        <div className="bg-[#17212B] border border-[#232E3C] px-2.5 py-1 rounded-full text-xs font-bold text-[#5AA8FF]">
          {secondsLeft}s
        </div>
      </div>

      <div className="w-full h-1.5 bg-[#17212B] rounded-full overflow-hidden mb-5">
        <div className="h-full bg-[#2B7EF6] transition-all" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="bg-[#17212B] border border-[#232E3C] rounded-2xl p-5 mb-4">
        <div className="text-[11px] text-slate-400 mb-2">
          {session.isScored ? "Scored round (50 pts / correct)" : "Practice mode (0 pts)"}
        </div>
        <h1 className="text-lg font-bold leading-snug">{question.prompt}</h1>
      </div>

      <div className="space-y-2.5">
        {question.options.map((opt, optIdx) => (
          <button
            key={optIdx}
            disabled={submitting}
            onClick={() => handleSelect(question.id, optIdx)}
            className="w-full text-left bg-[#17212B] hover:bg-[#1F2D3B] border border-[#232E3C] rounded-2xl p-4 text-sm font-medium transition-colors"
          >
            <span className="text-slate-400 mr-2.5">{String.fromCharCode(65 + optIdx)}.</span>
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
