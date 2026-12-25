"use client";

import { useState } from "react";
import Papa from "papaparse";
import {
  Upload,
  Download,
  AlertTriangle,
  CheckCircle2,
  Copy,
} from "lucide-react";
import type { AnswerOptionKey, QuestionDraft } from "@/lib/types";

interface Props {
  defaultTimer: number;
  onImport: (questions: QuestionDraft[]) => void;
}

const SAMPLE_CSV = `question,option_a,option_b,option_c,option_d,correct_answer,explanation
What is the capital of India?,Mumbai,New Delhi,Kolkata,Chennai,B,New Delhi is the capital of India.
Which planet is known as the Red Planet?,Venus,Mars,Jupiter,Saturn,B,Mars appears red due to iron oxide on its surface.`;

const AI_PROMPT =
  "Generate 30 multiple-choice quiz questions about Indian history in the provided CSV format (columns: question,option_a,option_b,option_c,option_d,correct_answer,explanation). Each question must have four options and one correct answer. Include an explanation and ensure the correct_answer column contains A, B, C, or D.";

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function copyTextSafely(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

export function CSVUploader({ defaultTimer, onImport }: Props) {
  const [preview, setPreview] = useState<QuestionDraft[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zen-tech-quiz-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (file: File) => {
    setErrors([]);
    setPreview([]);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rowErrors: string[] = [];
        const valid: QuestionDraft[] = [];

        results.data.forEach((row, index) => {
          const rowNum = index + 2; // Account for header row
          const q = row.question?.trim();
          const a = row.option_a?.trim();
          const b = row.option_b?.trim();
          const c = row.option_c?.trim();
          const d = row.option_d?.trim();
          const ans = row.correct_answer?.trim().toUpperCase();

          if (!q) rowErrors.push(`Row ${rowNum}: Missing question text.`);
          if (!a || !b || !c || !d) {
            rowErrors.push(
              `Row ${rowNum}: All four options (A-D) are required.`,
            );
          }
          if (!["A", "B", "C", "D"].includes(ans)) {
            rowErrors.push(
              `Row ${rowNum}: correct_answer must be A, B, C, or D (found "${ans || "empty"}").`,
            );
          }

          if (q && a && b && c && d && ["A", "B", "C", "D"].includes(ans)) {
            valid.push({
              id: generateId(),
              question_text: q,
              option_a: a,
              option_b: b,
              option_c: c,
              option_d: d,
              correct_answer: ans as AnswerOptionKey,
              explanation: row.explanation?.trim() || "",
              timer_seconds: defaultTimer,
            });
          }
        });

        setErrors(rowErrors);
        setPreview(valid);
      },
      error: () =>
        setErrors([
          "Failed to parse CSV file. Ensure valid UTF-8 CSV formatting.",
        ]),
    });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Bulk Import via CSV
          </h3>
          <p className="text-sm text-slate-500">
            Columns: question, option_a, option_b, option_c, option_d,
            correct_answer, explanation
          </p>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" /> Download Template
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-semibold text-slate-800">
            AI Question Generator Prompt
          </span>
          <button
            type="button"
            onClick={() => {
              copyTextSafely(AI_PROMPT);
              setCopiedPrompt(true);
              setTimeout(() => setCopiedPrompt(false), 2000);
            }}
            className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-950"
          >
            <Copy className="h-3.5 w-3.5" />{" "}
            {copiedPrompt ? "Copied" : "Copy Prompt"}
          </button>
        </div>
        <p className="italic">{AI_PROMPT}</p>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 py-10 hover:border-slate-500">
        <Upload className="mb-2 h-8 w-8 text-slate-400" />
        <span className="text-sm font-semibold text-slate-700">
          Click to select a .csv file
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
      </label>

      {errors.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="mb-2 flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Validation Errors (
            {errors.length})
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs">
            {errors.slice(0, 10).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.length > 0 && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> {preview.length} valid
              questions ready
            </span>
            <button
              type="button"
              onClick={() => {
                onImport(preview);
                setPreview([]);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Import Questions
            </button>
          </div>
          <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs text-slate-700">
            {preview.map((q, i) => (
              <div
                key={q.id}
                className="rounded border border-slate-200 bg-white px-3 py-2"
              >
                <span className="font-bold">Q{i + 1}:</span> {q.question_text}{" "}
                <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                  Ans: {q.correct_answer}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
