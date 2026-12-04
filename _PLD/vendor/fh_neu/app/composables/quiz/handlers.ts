import type {
  BlankAnswer,
  BlankQuestion,
  ChooseAnswer,
  ChooseQuestion,
  MatchAnswer,
  MatchPair,
  MatchQuestion,
  Question,
  QuestionHandler,
  QuizAnswer,
  SelectAnswer,
  SelectQuestion,
  ShuffledItems,
  SortAnswer,
  SortQuestion,
} from "~/types/quiz";

// Utility: Shuffle array
export function shuffleArray<T>(array: T[]): T[] {
  if (!Array.isArray(array)) return [];
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}

// Utility: Array equality check
function arrayEquals(a: unknown[], b: unknown[]): boolean {
  return (
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((val, index) => val === b[index])
  );
}

// Utility: Parse fill/blank question solutions
export function parseFillSolutions(text: string): string[][] {
  if (!text || typeof text !== "string") return [];
  const matches = text.match(/\+\+(.*?)\+\+/g) || [];
  return matches
    .map((m) => {
      const solutions = m.replace(/\+\+/g, "").split("|");
      return solutions.map((s) => s.trim()).filter((s) => s.length > 0);
    })
    .filter((arr) => arr.length > 0);
}

// Utility: Parse choose question placeholders
export function parseChoosePlaceholders(text: string): string[] {
  return (
    text
      .match(/\+\+([\s\S]*?)\+\+/g)
      ?.map((p) => p.replace(/\+\+/g, "").trim()) || []
  );
}

// Select Question Handler
const selectHandler: QuestionHandler<SelectQuestion, SelectAnswer> = {
  type: "select",

  isCorrect(question, answer) {
    if (!question.options || !Array.isArray(question.options)) return false;
    if (!Array.isArray(answer)) return false;

    const correctAnswers = question.options
      .map((o, idx) => (o.correct ? idx : -1))
      .filter((idx) => idx !== -1);

    return arrayEquals([...answer].sort(), correctAnswers.sort());
  },

  createShuffledItems(question) {
    if (!question.options) return undefined;
    return shuffleArray([...question.options]).map((option, shuffledIdx) => {
      const originalIndex =
        question.options.findIndex(
          (orig) => orig.text === option.text && orig.correct === option.correct
        ) ?? shuffledIdx;
      return { ...option, originalIndex };
    });
  },
};

// Blank Question Handler
const blankHandler: QuestionHandler<BlankQuestion, BlankAnswer> = {
  type: "blank",

  isCorrect(question, answer) {
    if (!Array.isArray(answer)) return false;

    const solutions = parseFillSolutions(question.question);
    if (solutions.length === 0) return false;

    return (
      answer.length === solutions.length &&
      answer.every((ans, idx) => {
        const solutionOptions = solutions[idx] || [];
        if (!ans || typeof ans !== "string") return false;
        return solutionOptions.some(
          (solution) =>
            ans.toLowerCase().trim() === solution.toLowerCase().trim()
        );
      })
    );
  },
};

// Choose Question Handler
const chooseHandler: QuestionHandler<ChooseQuestion, ChooseAnswer> = {
  type: "choose",

  isCorrect(question, answer) {
    if (!Array.isArray(answer)) return false;
    if (!question.question || typeof question.question !== "string")
      return false;

    const placeholders = parseChoosePlaceholders(question.question);
    if (placeholders.length === 0) return false;

    return (
      answer.length === placeholders.length &&
      answer.every((ans, idx) => {
        const placeholder = placeholders[idx];
        if (!ans || !placeholder) return false;
        return ans.toLowerCase().trim() === placeholder.toLowerCase().trim();
      })
    );
  },

  createShuffledItems(question) {
    // Ginko / current pipeline sets chooseOptions (pipe-separated). Legacy quizzes used options.
    const raw =
      question.chooseOptions && typeof question.chooseOptions === "string"
        ? question.chooseOptions
        : question.options && typeof question.options === "string"
          ? question.options
          : "";
    if (!raw) return undefined;
    const options = raw
      .split("|")
      .map((o) => o.trim())
      .filter((o) => o.length > 0);
    if (options.length === 0) return undefined;
    return shuffleArray([...options]);
  },
};

// Sort Question Handler
const sortHandler: QuestionHandler<SortQuestion, SortAnswer> = {
  type: "sort",

  isCorrect(question, answer) {
    if (!question.items || !Array.isArray(question.items)) return false;

    // If answer has isCorrect property, use it
    if (typeof answer === "object" && answer !== null && "isCorrect" in answer) {
      return answer.isCorrect;
    }

    return false;
  },

  createShuffledItems(question) {
    if (!question.items) return undefined;
    return shuffleArray([...question.items]);
  },
};

// Match Question Handler
const matchHandler: QuestionHandler<MatchQuestion, MatchAnswer> = {
  type: "match",

  isCorrect(question, answer) {
    if (!question.pairs || !Array.isArray(question.pairs)) return false;

    // If answer has isCorrect property, use it
    if (typeof answer === "object" && answer !== null && "isCorrect" in answer) {
      return answer.isCorrect;
    }

    return false;
  },

  createShuffledItems(question) {
    if (!question.pairs) return undefined;

    // Add IDs and match values to pairs
    const pairsWithIds = question.pairs.map((pair, index) => ({
      ...pair,
      id: pair.id ?? index + 1,
      match: pair.match ?? `match_${index + 1}`,
    }));

    return {
      left: shuffleArray([...pairsWithIds]),
      right: shuffleArray([...pairsWithIds]),
    };
  },
};

// Handler registry
const handlers = {
  select: selectHandler,
  blank: blankHandler,
  choose: chooseHandler,
  sort: sortHandler,
  match: matchHandler,
} as const;

// Get handler for a question type
export function getQuestionHandler(type: Question["type"]) {
  return handlers[type];
}

// Check if answer is correct for any question type
export function isAnswerCorrect(question: Question, answer: QuizAnswer): boolean {
  if (!answer) return false;

  const handler = getQuestionHandler(question.type);
  if (!handler) return false;

  // Type assertion needed due to union type complexity
  return handler.isCorrect(question as never, answer as never);
}

// Create shuffled items for a question
export function createShuffledItems(question: Question): ShuffledItems {
  const handler = getQuestionHandler(question.type);
  if (!handler?.createShuffledItems) return {};

  const shuffled = handler.createShuffledItems(question as never);
  if (!shuffled) return {};

  // Return with correct key
  return { [question.type]: shuffled } as ShuffledItems;
}

// Initialize shuffled items for all questions
export function initializeAllShuffledItems(
  questions: Question[]
): Record<number, ShuffledItems> {
  const result: Record<number, ShuffledItems> = {};

  questions.forEach((question, index) => {
    const shuffled = createShuffledItems(question);
    if (Object.keys(shuffled).length > 0) {
      result[index] = shuffled;
    }
  });

  return result;
}

