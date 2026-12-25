"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Swal from "sweetalert2";
import {
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  FileSpreadsheet,
  PenTool,
  Clock,
  Sliders,
  CheckCircle2,
  Rocket,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  Check,
} from "lucide-react";
import { CSVUploader } from "@/components/CSVUploader";
import type { AnswerOptionKey, QuestionDraft } from "@/lib/types";

const HEADER_LOGO_URL =
  "https://image2url.com/r2/default/images/1774017661157-2d5d8e90-5296-409d-8cbe-26f20f6dca57.png";

const CHAMFER_SM =
  "polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)";
const CHAMFER_MD =
  "polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)";

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function QuizCreatePage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  // Step 1: Quiz Info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [organization, setOrganization] = useState("");
  const [category, setCategory] = useState("");

  // Step 2: Questions
  const [method, setMethod] = useState<"manual" | "csv">("manual");
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [draft, setDraft] = useState<Omit<QuestionDraft, "id">>({
    question_text: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_answer: "A",
    explanation: "",
    image_url: "",
    timer_seconds: 30,
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  // Step 3: Timer
  const [timerMode, setTimerMode] = useState<"same" | "individual">("same");
  const [defaultTimer, setDefaultTimer] = useState(30);

  // Step 4: Scoring
  const [positiveMarks, setPositiveMarks] = useState(10);
  const [negativeMarks, setNegativeMarks] = useState(5);
  const [unansweredMarks, setUnansweredMarks] = useState(0);
  const [allowNegativeScore, setAllowNegativeScore] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/host/auth")
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated) {
          router.replace("/");
        } else {
          setAuthChecked(true);
        }
      });
  }, [router]);

  const loadSampleQuestions = () => {
    const samples: QuestionDraft[] = [
      {
        id: generateId(),
        question_text: "Which planet is known as the Red Planet?",
        option_a: "Venus",
        option_b: "Mars",
        option_c: "Jupiter",
        option_d: "Saturn",
        correct_answer: "B",
        explanation: "Mars looks red because of iron oxide on its surface.",
        image_url: "",
        timer_seconds: defaultTimer,
      },
      {
        id: generateId(),
        question_text: "What is the capital city of India?",
        option_a: "Mumbai",
        option_b: "Kolkata",
        option_c: "New Delhi",
        option_d: "Chennai",
        correct_answer: "C",
        explanation: "New Delhi is the capital of India.",
        image_url: "",
        timer_seconds: defaultTimer,
      },
    ];
    setQuestions((prev) => [...prev, ...samples]);
  };

  const saveManualQuestion = () => {
    if (
      !draft.question_text.trim() ||
      !draft.option_a.trim() ||
      !draft.option_b.trim() ||
      !draft.option_c.trim() ||
      !draft.option_d.trim()
    ) {
      Swal.fire({
        title: "Almost There!",
        text: "Please write the question and fill in all 4 options (A, B, C, and D) before adding.",
        icon: "warning",
        background: "#0b0d12",
        color: "#ffffff",
        confirmButtonColor: "#f59e0b",
      });
      return;
    }

    if (editingId) {
      setQuestions((prev) =>
        prev.map((q) => (q.id === editingId ? { ...draft, id: editingId } : q)),
      );
      setEditingId(null);
    } else {
      setQuestions((prev) => [...prev, { ...draft, id: generateId() }]);
    }

    setDraft({
      question_text: "",
      option_a: "",
      option_b: "",
      option_c: "",
      option_d: "",
      correct_answer: "A",
      explanation: "",
      image_url: "",
      timer_seconds: defaultTimer,
    });
  };

  const moveQuestion = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setQuestions(copy);
  };

  const handleCreateQuiz = async () => {
    if (!title.trim()) {
      Swal.fire({
        title: "Add a Quiz Name",
        text: "Please enter a name for your quiz in Step 1.",
        icon: "warning",
        background: "#0b0d12",
        color: "#ffffff",
        confirmButtonColor: "#f59e0b",
      });
      return;
    }
    if (questions.length === 0) {
      Swal.fire({
        title: "No Questions Yet",
        text: "Please add at least 1 question in Step 2 (type manually or upload an Excel/CSV file).",
        icon: "warning",
        background: "#0b0d12",
        color: "#ffffff",
        confirmButtonColor: "#f59e0b",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/quiz/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          organization,
          category,
          timer_mode: timerMode,
          default_timer_seconds: defaultTimer,
          positive_marks: positiveMarks,
          negative_marks: negativeMarks,
          unanswered_marks: unansweredMarks,
          allow_negative_score: allowNegativeScore,
          questions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        Swal.fire({
          title: "Could Not Start Quiz",
          text: data.error || "Something went wrong. Please try again.",
          icon: "error",
          background: "#0b0d12",
          color: "#ffffff",
          confirmButtonColor: "#f59e0b",
        });
        return;
      }

      router.push(`/waitingroom?code=${encodeURIComponent(data.joinCode)}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#050609] text-zinc-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
          Opening Host Panel...
        </p>
      </div>
    );
  }

  const hasTitle = title.trim().length > 0;
  const hasQuestions = questions.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#050609] text-white selection:bg-amber-400 selection:text-black">
      {/* BORDERLESS TOURNAMENT HEADER */}
      <header className="sticky top-0 z-40 w-full bg-[#050609]/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center">
              <img
                src={HEADER_LOGO_URL}
                alt="Logo"
                className="h-9 w-auto object-contain"
              />
            </Link>
            <div className="hidden h-6 w-px bg-zinc-800 sm:block" />
            <div className="hidden sm:block">
              <h1 className="text-sm font-black uppercase italic tracking-wider text-white">
                QUIZ SETUP STUDIO
              </h1>
              <p className="text-[11px] text-zinc-400">
                Follow the 4 easy steps below to start your live quiz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 font-mono text-xs font-bold text-amber-300">
              {questions.length}{" "}
              {questions.length === 1 ? "Question" : "Questions"} Ready
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-bold text-zinc-300 transition hover:border-amber-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-5 py-8 sm:px-8">
        {/* FRIENDLY PROGRESS CHECKLIST */}
        <div
          style={{ clipPath: CHAMFER_MD }}
          className="grid grid-cols-1 gap-3 border border-zinc-800 bg-[#0b0d14] p-4 sm:grid-cols-3"
        >
          <div className="flex items-center gap-3 px-2 py-1">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                hasTitle
                  ? "bg-emerald-500 text-black"
                  : "bg-amber-400 text-black"
              }`}
            >
              {hasTitle ? <Check className="h-4 w-4" /> : "1"}
            </span>
            <div>
              <p className="text-xs font-bold text-white">Quiz Name</p>
              <p className="text-[11px] text-zinc-400">
                {hasTitle ? "Done!" : "Enter a title below"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-2 py-1">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                hasQuestions
                  ? "bg-emerald-500 text-black"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {hasQuestions ? <Check className="h-4 w-4" /> : "2"}
            </span>
            <div>
              <p className="text-xs font-bold text-white">Add Questions</p>
              <p className="text-[11px] text-zinc-400">
                {hasQuestions
                  ? `${questions.length} added`
                  : "Type or upload CSV"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-2 py-1">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                hasTitle && hasQuestions
                  ? "bg-amber-400 text-black"
                  : "bg-zinc-800 text-zinc-500"
              }`}
            >
              3
            </span>
            <div>
              <p className="text-xs font-bold text-white">Launch Arena</p>
              <p className="text-[11px] text-zinc-400">
                {hasTitle && hasQuestions
                  ? "Ready to go live!"
                  : "Complete steps 1 & 2"}
              </p>
            </div>
          </div>
        </div>

        {/* STEP 1: QUIZ DETAILS */}
        <section
          style={{ clipPath: CHAMFER_MD }}
          className="border border-zinc-800 bg-[#0b0d14] p-6 sm:p-7"
        >
          <div className="mb-5 border-l-4 border-amber-400 pl-4">
            <h2 className="text-lg font-black uppercase italic text-white">
              STEP 1 — NAME YOUR QUIZ
            </h2>
            <p className="text-xs text-zinc-400">
              Only the Quiz Name is required. Everything else is optional.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                Quiz Name <span className="text-amber-400">*</span>
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Annual College Tech Quiz 2026"
                className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                College / Organization Name (Optional)
              </label>
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g., MGM College"
                className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                Topic / Category (Optional)
              </label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., General Knowledge, Science, Sports"
                className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                Short Note for Players (Optional)
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., 20 questions, fast rounds!"
                className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* STEP 2: ADD QUESTIONS */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-l-4 border-amber-400 pl-4">
            <div>
              <h2 className="text-lg font-black uppercase italic text-white">
                STEP 2 — ADD YOUR QUESTIONS
              </h2>
              <p className="text-xs text-zinc-400">
                Choose the easiest way for you: type them one by one, or upload
                a spreadsheet file.
              </p>
            </div>
            <button
              type="button"
              onClick={loadSampleQuestions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-400/20"
            >
              <Sparkles className="h-3.5 w-3.5" /> Add 2 Sample Questions
            </button>
          </div>

          {/* Method Switcher Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMethod("manual")}
              style={{ clipPath: CHAMFER_SM }}
              className={`flex items-center gap-4 border-2 p-5 text-left transition ${
                method === "manual"
                  ? "border-amber-400 bg-amber-400/10"
                  : "border-zinc-800 bg-[#0b0d14] hover:border-zinc-700"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  method === "manual"
                    ? "bg-amber-400 text-black"
                    : "bg-zinc-900 text-zinc-400"
                }`}
              >
                <PenTool className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-black uppercase tracking-wide text-white">
                  Type Questions Manually
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Best for quick quizzes. Just type the question, 4 choices, and
                  click the right answer.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMethod("csv")}
              style={{ clipPath: CHAMFER_SM }}
              className={`flex items-center gap-4 border-2 p-5 text-left transition ${
                method === "csv"
                  ? "border-amber-400 bg-amber-400/10"
                  : "border-zinc-800 bg-[#0b0d14] hover:border-zinc-700"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  method === "csv"
                    ? "bg-amber-400 text-black"
                    : "bg-zinc-900 text-zinc-400"
                }`}
              >
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-black uppercase tracking-wide text-white">
                  Upload Spreadsheet (CSV)
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Best for 10+ questions. Download our ready template and upload
                  all questions at once.
                </p>
              </div>
            </button>
          </div>

          {/* Manual Question Builder OR CSV Uploader */}
          {method === "manual" ? (
            <div
              style={{ clipPath: CHAMFER_MD }}
              className="space-y-5 border border-zinc-800 bg-[#0b0d14] p-6"
            >
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                  Write Your Question <span className="text-amber-400">*</span>
                </label>
                <textarea
                  rows={2}
                  value={draft.question_text}
                  onChange={(e) =>
                    setDraft({ ...draft, question_text: e.target.value })
                  }
                  placeholder="Example: Who invented the World Wide Web?"
                  className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                  Fill in All 4 Answer Choices{" "}
                  <span className="text-amber-400">*</span>
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(["a", "b", "c", "d"] as const).map((key) => {
                    const upper = key.toUpperCase() as AnswerOptionKey;
                    const isPicked = draft.correct_answer === upper;
                    return (
                      <div key={key} className="relative flex items-center">
                        <span
                          className={`absolute left-3 flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-black ${
                            isPicked
                              ? "bg-emerald-500 text-black"
                              : "bg-zinc-800 text-amber-400"
                          }`}
                        >
                          {upper}
                        </span>
                        <input
                          value={draft[`option_${key}`]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [`option_${key}`]: e.target.value,
                            })
                          }
                          placeholder={`Type Option ${upper}...`}
                          className={`w-full rounded-lg border bg-black/70 py-3 pl-12 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none ${
                            isPicked
                              ? "border-emerald-500/70"
                              : "border-zinc-700 focus:border-amber-400"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Big Clickable Correct Answer Picker */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                    Which Option is Correct?{" "}
                    <span className="text-emerald-400">*</span>
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(["A", "B", "C", "D"] as const).map((ans) => (
                      <button
                        key={ans}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, correct_answer: ans })
                        }
                        className={`rounded-lg border py-2.5 font-mono text-sm font-black transition ${
                          draft.correct_answer === ans
                            ? "border-emerald-400 bg-emerald-500 text-black"
                            : "border-zinc-700 bg-black/60 text-zinc-400 hover:border-zinc-500 hover:text-white"
                        }`}
                      >
                        {ans}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                    Short Explanation (Optional — shown after reveal)
                  </label>
                  <input
                    value={draft.explanation}
                    onChange={(e) =>
                      setDraft({ ...draft, explanation: e.target.value })
                    }
                    placeholder="e.g., Tim Berners-Lee invented it in 1989."
                    className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {timerMode === "individual" && (
                <div className="max-w-xs">
                  <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                    Seconds for This Question
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={draft.timer_seconds}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        timer_seconds: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-black/70 px-4 py-2.5 text-sm font-bold text-white"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={saveManualQuestion}
                  style={{ clipPath: CHAMFER_SM }}
                  className="inline-flex items-center gap-2 bg-amber-400 px-6 py-3 text-xs font-black uppercase tracking-wider text-black transition hover:bg-amber-300"
                >
                  <Plus className="h-4 w-4" />
                  {editingId ? "Save Changes" : "Add Question to List"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setDraft({
                        question_text: "",
                        option_a: "",
                        option_b: "",
                        option_c: "",
                        option_d: "",
                        correct_answer: "A",
                        explanation: "",
                        image_url: "",
                        timer_seconds: defaultTimer,
                      });
                    }}
                    className="rounded-lg border border-zinc-700 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:text-white"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-slate-900">
              <CSVUploader
                defaultTimer={defaultTimer}
                onImport={(imported) =>
                  setQuestions((prev) => [...prev, ...imported])
                }
              />
            </div>
          )}

          {/* Added Questions List */}
          {questions.length > 0 && (
            <div
              style={{ clipPath: CHAMFER_MD }}
              className="space-y-3 border border-zinc-800 bg-[#0b0d14] p-6"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-black uppercase tracking-wider text-amber-400">
                  Your Question List ({questions.length})
                </h3>
                <span className="text-xs text-zinc-400">
                  Use arrows to change order
                </span>
              </div>

              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-black/60 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      <span className="mr-2 font-mono text-amber-400">
                        Q{idx + 1}.
                      </span>
                      {q.question_text}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      Correct Answer:{" "}
                      <span className="font-mono font-bold text-emerald-400">
                        Option {q.correct_answer}
                      </span>
                      {timerMode === "individual"
                        ? ` • ${q.timer_seconds} sec`
                        : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      title="Move Up"
                      onClick={() => moveQuestion(idx, -1)}
                      className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:border-amber-400 hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move Down"
                      onClick={() => moveQuestion(idx, 1)}
                      className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:border-amber-400 hover:text-white"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMethod("manual");
                        setEditingId(q.id);
                        setDraft({ ...q });
                      }}
                      className="rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-zinc-200 hover:border-amber-400"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      title="Duplicate Question"
                      onClick={() =>
                        setQuestions((prev) => [
                          ...prev,
                          { ...q, id: generateId() },
                        ])
                      }
                      className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:border-amber-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete Question"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.filter((item) => item.id !== q.id),
                        )
                      }
                      className="rounded border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* STEP 3 & 4: TIMER & POINTS */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Timer */}
          <div
            style={{ clipPath: CHAMFER_MD }}
            className="space-y-4 border border-zinc-800 bg-[#0b0d14] p-6"
          >
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-base font-black uppercase italic text-white">
                  STEP 3 — TIME PER QUESTION
                </h2>
                <p className="text-xs text-zinc-400">
                  How many seconds should teams get to answer?
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              {(["same", "individual"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTimerMode(m)}
                  className={`flex-1 rounded-lg border px-3 py-2.5 text-xs font-black uppercase tracking-wide transition ${
                    timerMode === m
                      ? "border-amber-400 bg-amber-400 text-black"
                      : "border-zinc-700 bg-black/60 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  {m === "same" ? "Same Time for All" : "Custom Per Question"}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[10, 15, 20, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDefaultTimer(sec)}
                  className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-black transition ${
                    defaultTimer === sec
                      ? "border-amber-400 bg-amber-400/20 text-amber-300"
                      : "border-zinc-800 bg-black/60 text-zinc-400 hover:text-white"
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={defaultTimer}
                  onChange={(e) => setDefaultTimer(Number(e.target.value))}
                  className="w-20 rounded-lg border border-zinc-700 bg-black/70 px-3 py-2 font-mono text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                />
                <span className="text-xs text-zinc-400">sec</span>
              </div>
            </div>
          </div>

          {/* Scoring */}
          <div
            style={{ clipPath: CHAMFER_MD }}
            className="space-y-4 border border-zinc-800 bg-[#0b0d14] p-6"
          >
            <div className="flex items-center gap-2.5">
              <Sliders className="h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-base font-black uppercase italic text-white">
                  STEP 4 — POINTS &amp; RULES
                </h2>
                <p className="text-xs text-zinc-400">
                  Set how many points teams win or lose per question.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="text-xs font-bold text-zinc-300">
                Right Answer (+)
                <input
                  type="number"
                  value={positiveMarks}
                  onChange={(e) => setPositiveMarks(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-emerald-500/40 bg-black/70 px-3 py-2.5 font-mono text-sm font-black text-emerald-400 focus:border-emerald-400 focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-zinc-300">
                Wrong Answer (-)
                <input
                  type="number"
                  min={0}
                  value={negativeMarks}
                  onChange={(e) => setNegativeMarks(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-rose-500/40 bg-black/70 px-3 py-2.5 font-mono text-sm font-black text-rose-400 focus:border-rose-400 focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-zinc-300">
                Skipped
                <input
                  type="number"
                  value={unansweredMarks}
                  onChange={(e) => setUnansweredMarks(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-black/70 px-3 py-2.5 font-mono text-sm font-black text-zinc-200 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-800 bg-black/40 px-3.5 py-2.5 text-xs font-medium text-zinc-300">
              <input
                type="checkbox"
                checked={allowNegativeScore}
                onChange={(e) => setAllowNegativeScore(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>Allow a team&apos;s total score to go below 0</span>
              <HelpCircle className="ml-auto h-4 w-4 text-zinc-500" />
            </label>
          </div>
        </section>

        {/* STEP 5: FINAL LAUNCH BAR */}
        <section
          style={{ clipPath: CHAMFER_MD }}
          className="flex flex-col items-start justify-between gap-5 border border-amber-500/40 bg-gradient-to-r from-[#140e06] via-[#0b0d14] to-[#170909] p-6 sm:flex-row sm:items-center sm:p-7"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs font-black uppercase tracking-widest text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> READY TO LAUNCH
            </div>
            <p className="text-xl font-black uppercase italic text-white">
              {title || "Untitled Quiz"}
            </p>
            <p className="text-xs font-medium text-zinc-300">
              {questions.length} Questions • Time:{" "}
              {timerMode === "same" ? `${defaultTimer}s each` : "Per Question"}{" "}
              • Points: +{positiveMarks} Right / -{negativeMarks} Wrong
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleCreateQuiz}
            style={{ clipPath: CHAMFER_SM }}
            className="inline-flex w-full items-center justify-center gap-2.5 bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-4 text-sm font-black uppercase tracking-wider text-black shadow-[0_0_30px_rgba(245,158,11,0.4)] transition hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 sm:w-auto"
          >
            <Rocket className="h-4 w-4" />
            {submitting ? "STARTING ARENA..." : "CREATE & LAUNCH QUIZ"}
          </button>
        </section>
      </main>

      {/* MATCHING DARK FOOTER */}
      <footer className="mt-10 w-full border-t border-zinc-800 bg-[#030406] px-6 py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-widest text-zinc-500">
          <span>Designed and Developed by</span>
          <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1">
            <img
              src="https://teju0051.github.io/Assets/zentehc-remove-bg.png"
              alt="Zen-Tech Logo"
              className="h-5 w-auto object-contain"
            />
          </span>
        </div>
      </footer>
    </div>
  );
}
