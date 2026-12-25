export type AnswerOptionKey = "A" | "B" | "C" | "D";

export type QuizStatus =
  | "waiting"
  | "active"
  | "paused"
  | "revealing"
  | "completed"
  | "cancelled";

export interface QuestionDraft {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: AnswerOptionKey;
  explanation?: string;
  image_url?: string;
  timer_seconds: number;
}

export interface TeamSummary {
  id: string;
  team_name: string;
  total_score: number;
  correct_answers: number;
  wrong_answers: number;
  unanswered_answers: number;
  joined_at: string;
}

export interface HostQuestionView {
  id: string;
  question_number: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  image_url?: string | null;
  timer_seconds: number;
  correct_answer?: AnswerOptionKey; // Only populated when status === 'revealing'
  explanation?: string | null; // Only populated when status === 'revealing'
}

export interface AttendeeRevealView {
  selected_answer: AnswerOptionKey | null;
  correct_answer: AnswerOptionKey;
  is_correct: boolean;
  points_awarded: number;
  timed_out: boolean;
}

export interface QuizStatePayload {
  role: "host" | "attendee";
  serverTime: string;
  session: {
    id: string;
    title: string;
    description?: string | null;
    organization?: string | null;
    join_code: string;
    status: QuizStatus;
    total_questions: number;
    current_question_index: number;
    current_question_started_at: string | null;
    current_question_deadline: string | null;
    paused_remaining_ms: number | null;
    reveal_ends_at: string | null;
    completed_at: string | null;
    positive_marks: number;
    negative_marks: number;
    unanswered_marks: number;
  };
  teams: TeamSummary[];
  // Host-only fields
  currentQuestion?: HostQuestionView | null;
  answeredTeamIds?: string[];
  answerDistribution?: Record<AnswerOptionKey, number>;
  // Attendee-only fields
  myTeam?: TeamSummary | null;
  myLockedAnswer?: AnswerOptionKey | null;
  myReveal?: AttendeeRevealView | null;
}
