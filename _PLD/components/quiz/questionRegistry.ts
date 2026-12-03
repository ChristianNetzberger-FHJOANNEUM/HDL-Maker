import type { Component } from "vue";
import QuizBlank from "./QuizBlank.vue";
import QuizChoose from "./QuizChoose.vue";
import QuizMatch from "./QuizMatch.vue";
import QuizSelect from "./QuizSelect.vue";
import QuizSort from "./QuizSort.vue";
import type {
  BlankQuestion,
  ChooseQuestion,
  MatchAnswer,
  MatchQuestion,
  Question,
  QuizAnswer,
  SelectQuestion,
  ShuffledItems,
  SortAnswer,
  SortQuestion,
} from "~/types/quiz";

type RendererContext<T extends Question> = {
  question: T;
  modelValue: QuizAnswer;
  isSubmitted: boolean;
  showCorrect: boolean;
  shuffledItems?: ShuffledItems;
};

type QuestionRenderer<T extends Question> = {
  type: T["type"];
  label: string;
  icon: string | null;
  supportsShowCorrect: boolean;
  component: Component;
  mapProps: (context: RendererContext<T>) => Record<string, unknown>;
};

function asArray<T>(value: QuizAnswer): T[] | null {
  return Array.isArray(value) ? (value as T[]) : null;
}

function asObject<T extends object>(value: QuizAnswer, fallback: T): T {
  return value && typeof value === "object" ? (value as T) : fallback;
}

function makeRenderer<T extends Question>(
  entry: QuestionRenderer<T>
): QuestionRenderer<T> {
  return entry;
}

const registry = {
  select: makeRenderer<SelectQuestion>({
    type: "select",
    label: "Multiple choice",
    icon: "material-symbols:checklist",
    supportsShowCorrect: true,
    component: QuizSelect,
    mapProps: ({ question, modelValue, isSubmitted, showCorrect, shuffledItems }) => ({
      question,
      modelValue: asArray<number>(modelValue),
      isSubmitted,
      showCorrect,
      shuffledAnswers: shuffledItems?.select,
    }),
  }),
  sort: makeRenderer<SortQuestion>({
    type: "sort",
    label: "Sort order",
    icon: "material-symbols:sort",
    supportsShowCorrect: true,
    component: QuizSort,
    mapProps: ({ question, modelValue, isSubmitted, showCorrect, shuffledItems }) => ({
      question,
      modelValue: asObject<SortAnswer | null>(modelValue, null),
      isSubmitted,
      showCorrect,
      shuffledItems: shuffledItems?.sort,
    }),
  }),
  match: makeRenderer<MatchQuestion>({
    type: "match",
    label: "Match pairs",
    icon: "material-symbols:compare-arrows",
    supportsShowCorrect: true,
    component: QuizMatch,
    mapProps: ({ question, modelValue, isSubmitted, showCorrect, shuffledItems }) => ({
      question,
      modelValue: asObject<MatchAnswer>(modelValue, { connections: [] }),
      isSubmitted,
      showCorrect,
      shuffledItems: shuffledItems?.match,
    }),
  }),
  choose: makeRenderer<ChooseQuestion>({
    type: "choose",
    label: "Fill with choices",
    icon: "material-symbols:edit-document",
    supportsShowCorrect: true,
    component: QuizChoose,
    mapProps: ({ question, modelValue, isSubmitted, showCorrect, shuffledItems }) => ({
      question,
      modelValue: asArray<string>(modelValue),
      isSubmitted,
      showCorrect,
      shuffledOptions: shuffledItems?.choose,
    }),
  }),
  blank: makeRenderer<BlankQuestion>({
    type: "blank",
    label: "Fill in the blank",
    icon: "material-symbols:search",
    supportsShowCorrect: true,
    component: QuizBlank,
    mapProps: ({ question, modelValue, isSubmitted, showCorrect }) => ({
      question,
      modelValue: asArray<string>(modelValue),
      isSubmitted,
      showCorrect,
    }),
  }),
} as const satisfies Record<Question["type"], QuestionRenderer<Question>>;

export function getQuestionRenderer(question: Question) {
  return registry[question.type];
}

export function getQuestionIcon(type: Question["type"]) {
  return registry[type]?.icon ?? null;
}

export function supportsShowCorrect(type: Question["type"]) {
  return registry[type]?.supportsShowCorrect ?? false;
}

export function getQuestionLabel(type: Question["type"]) {
  return registry[type]?.label ?? "";
}

export type QuestionRegistry = typeof registry;
