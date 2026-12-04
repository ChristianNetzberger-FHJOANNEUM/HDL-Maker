// Common types used across different question types
export type Difficulty = "easy" | "medium" | "hard";

export type Feedback = {
  correct: string; // Markdown supported
  hint: string; // Markdown supported
};

export type ImageContent = {
  src: string;
  figure: string; // Markdown supported
};

// Answer types for each question type
export type SelectAnswer = number[];

export type BlankAnswer = string[];

export type ChooseAnswer = string[];

export type SortItem = {
  id: number;
  text: string;
  position: number;
};

export type SortAnswer = {
  items: SortItem[];
  isCorrect: boolean;
};

export type MatchConnection = {
  from: number;
  to: number;
};

export type MatchAnswer = {
  connections: MatchConnection[];
  isCorrect: boolean;
};

// Union type for all answer types
export type QuizAnswer =
  | SelectAnswer
  | BlankAnswer
  | ChooseAnswer
  | SortAnswer
  | MatchAnswer
  | null;

// User answer entry
export interface UserAnswer {
  questionId: number;
  answer: QuizAnswer;
}

// Base interface for all question types
export interface BaseQuestion {
  type: "select" | "blank" | "match" | "choose" | "sort";
  difficulty: Difficulty;
  question: string; // Markdown supported
  feedback: Feedback;
}

// Multiple choice question
export interface SelectQuestion extends BaseQuestion {
  type: "select";
  options: Array<{
    text: string; // Markdown supported
    correct: boolean;
  }>;
}

// Fill in the blank question
export interface BlankQuestion extends BaseQuestion {
  type: "blank";
}

// Term-definition pairs for matching
export type MatchPair = {
  term: string | ImageContent; // Markdown supported in string
  definition: string | ImageContent; // Markdown supported in string
  id?: number;
  match?: string;
};

// Matching question
export interface MatchQuestion extends BaseQuestion {
  type: "match";
  pairs: MatchPair[];
}

// Choose from options question
export interface ChooseQuestion extends BaseQuestion {
  type: "choose";
  options?: string; // Pipe-separated options (deprecated, use chooseOptions)
  chooseOptions?: string; // Pipe-separated options
}

// Sorting question
export interface SortQuestion extends BaseQuestion {
  type: "sort";
  items: string[]; // Markdown supported
}

// Union type for all question types
export type Question =
  | SelectQuestion
  | BlankQuestion
  | MatchQuestion
  | ChooseQuestion
  | SortQuestion;

// Complete quiz structure
export interface Quiz {
  questions: Question[];
}

// Shuffled items storage
export interface ShuffledItems {
  match?: { left: MatchPair[]; right: MatchPair[] };
  select?: Array<{ text: string; correct: boolean; originalIndex: number }>;
  sort?: string[];
  choose?: string[];
}

// Question handler interface
export interface QuestionHandler<Q extends Question, A extends QuizAnswer> {
  type: Q["type"];
  isCorrect(question: Q, answer: A): boolean;
  createShuffledItems?(question: Q): ShuffledItems[keyof ShuffledItems];
}
