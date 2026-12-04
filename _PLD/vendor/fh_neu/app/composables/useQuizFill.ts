import type { InjectionKey } from "vue";

export interface QuizFillState {
  answers: string[];
  isSubmitted: boolean;
  showCorrect: boolean;
  solutions: string[][];
  updateAnswer: (index: number, value: string) => void;
}

export const QuizFillKey = Symbol("QuizFill") as InjectionKey<QuizFillState>;

export function useQuizFill(
  initialAnswers: string[] = [],
  solutions: string[][] = []
) {
  const answers = ref<string[]>(initialAnswers);
  const isSubmitted = ref(false);
  const showCorrect = ref(false);

  const updateAnswer = (index: number, value: string) => {
    // Validate index
    if (index < 0 || index >= solutions.length) {
      console.error('Invalid index in updateAnswer:', index);
      return;
    }

    // Validate value
    if (typeof value !== 'string') {
      console.error('Invalid value type in updateAnswer:', typeof value);
      return;
    }

    answers.value[index] = value;
  };

  const state: QuizFillState = {
    answers: answers.value,
    isSubmitted: isSubmitted.value,
    showCorrect: showCorrect.value,
    solutions,
    updateAnswer,
  };

  provide(QuizFillKey, reactive(state));

  return {
    answers,
    isSubmitted,
    showCorrect,
    updateAnswer,
  };
}

export function useQuizFillInput() {
  const state = inject(QuizFillKey);
  if (!state)
    throw new Error("useQuizFillInput must be used within a QuizFill provider");
  return state;
}
