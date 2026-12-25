import { z } from "zod";

export const questionSchema = z.object({
  question_text: z.string().trim().min(3, "Question text is required"),
  option_a: z.string().trim().min(1, "Option A is required"),
  option_b: z.string().trim().min(1, "Option B is required"),
  option_c: z.string().trim().min(1, "Option C is required"),
  option_d: z.string().trim().min(1, "Option D is required"),
  correct_answer: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().trim().optional().default(""),
  image_url: z.string().url().optional().or(z.literal("")),
  timer_seconds: z.number().int().min(5).max(300).default(30),
});

export const createQuizSchema = z.object({
  title: z.string().trim().min(3, "Quiz title must be at least 3 characters"),
  description: z.string().trim().optional().default(""),
  organization: z.string().trim().optional().default(""),
  category: z.string().trim().optional().default(""),
  timer_mode: z.enum(["same", "individual"]),
  default_timer_seconds: z.number().int().min(5).max(300),
  positive_marks: z.number().int().min(1).max(1000),
  negative_marks: z.number().int().min(0).max(1000),
  unanswered_marks: z.number().int().min(-1000).max(1000),
  allow_negative_score: z.boolean(),
  questions: z.array(questionSchema).min(1, "Add at least one question"),
});

export const joinTeamSchema = z.object({
  join_code: z.string().trim().min(4).max(12),
  team_name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(40),
});

export const submitAnswerSchema = z.object({
  join_code: z.string().trim().min(4),
  selected_answer: z.enum(["A", "B", "C", "D"]),
});
