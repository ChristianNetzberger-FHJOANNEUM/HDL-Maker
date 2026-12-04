import { computed, ref } from "vue";
import { isAnswerCorrect, initializeAllShuffledItems } from "./quiz/handlers";
import { useQuizStorage } from "./quiz/useQuizStorage";
import type {
  Question,
  Quiz,
  QuizAnswer,
  ShuffledItems,
  UserAnswer,
} from "~/types/quiz";

export interface UseQuizReturn {
  // State
  questions: Ref<Question[]>;
  currentQuestionIndex: Ref<number>;
  userAnswers: Ref<UserAnswer[]>;
  shuffledItems: Ref<Record<number, ShuffledItems>>;
  highScore: Ref<number>;
  quizAttempts: Ref<number>;

  // Computed
  currentQuestion: ComputedRef<Question | null>;
  showResults: ComputedRef<boolean>;
  score: ComputedRef<number>;
  allQuestionsAnswered: ComputedRef<boolean>;
  answeredCount: ComputedRef<number>;

  // Methods
  isQuestionCorrect: (index: number) => boolean;
  resetQuiz: () => void;
  goToQuestion: (index: number) => void;
  submitAnswer: (answer: QuizAnswer) => void;
  finishQuiz: () => void;
  resetHighscore: () => void;
}

export function useQuiz(quiz: Quiz, id?: string): UseQuizReturn {
  // Validate quiz input
  if (!quiz?.questions || !Array.isArray(quiz.questions)) {
    throw new Error("Invalid quiz data: quiz must have a questions array");
  }

  if (quiz.questions.length === 0) {
    throw new Error("Invalid quiz data: quiz must have at least one question");
  }

  // Storage
  const storage = useQuizStorage(id ?? null);

  // State
  const questions = ref<Question[]>(quiz.questions);
  const currentQuestionIndex = ref(0);
  const userAnswers = ref<UserAnswer[]>([]);
  const showingResults = ref(false);
  const shuffledItems = ref<Record<number, ShuffledItems>>({});
  const highScore = ref(0);
  const quizAttempts = ref(0);

  // Computed
  const currentQuestion = computed(() => {
    const index = currentQuestionIndex.value;
    if (index < 0 || index >= questions.value.length) {
      return null;
    }
    return questions.value[index];
  });

  const allQuestionsAnswered = computed(() => {
    if (userAnswers.value.length !== questions.value.length) {
      return false;
    }
    return userAnswers.value.every((a) => a?.answer !== null);
  });

  const answeredCount = computed(() => {
    return userAnswers.value.filter((a) => a?.answer !== null).length;
  });

  const showResults = computed(() => showingResults.value);

  const score = computed(() => {
    return userAnswers.value.filter((_, idx) => isQuestionCorrect(idx)).length;
  });

  // Methods
  function isQuestionCorrect(index: number): boolean {
    if (index < 0 || index >= questions.value.length) return false;
    if (index >= userAnswers.value.length) return false;

    const question = questions.value[index];
    const answer = userAnswers.value[index];

    if (!answer?.answer || !question) return false;

    return isAnswerCorrect(question, answer.answer);
  }

  function initializeAnswers() {
    userAnswers.value = questions.value.map((_, idx) => ({
      questionId: idx,
      answer: null,
    }));
  }

  function initializeShuffle() {
    shuffledItems.value = initializeAllShuffledItems(questions.value);
  }

  function resetQuiz() {
    currentQuestionIndex.value = 0;
    showingResults.value = false;
    initializeAnswers();
    initializeShuffle();
    storage.clearProgress();
  }

  function goToQuestion(index: number) {
    if (index < 0 || index >= questions.value.length) return;
    currentQuestionIndex.value = index;
    showingResults.value = false;
  }

  function submitAnswer(answer: QuizAnswer) {
    const questionId = currentQuestionIndex.value;

    if (questionId < 0 || questionId >= questions.value.length) return;

    userAnswers.value[questionId] = {
      questionId,
      answer,
    };

    storage.saveProgress(userAnswers.value);
  }

  function finishQuiz() {
    showingResults.value = true;

    const currentScore = score.value;

    // Update highscore
    if (currentScore > highScore.value) {
      highScore.value = currentScore;
    }

    storage.saveHighScore(currentScore, questions.value.length);
    quizAttempts.value = storage.incrementAttempts();
  }

  function resetHighscore() {
    highScore.value = 0;
    quizAttempts.value = 0;
    storage.resetAll();
  }

  function loadStoredData() {
    if (!storage.isEnabled.value) return;

    const data = storage.loadAll(questions.value.length);
    highScore.value = data.highScore;
    quizAttempts.value = data.attempts;

    if (data.progress) {
      userAnswers.value = data.progress;
    }
  }

  // Initialize
  initializeAnswers();
  initializeShuffle();

  // Load stored data on client
  if (import.meta.client) {
    loadStoredData();
  }

  return {
    // State
    questions,
    currentQuestionIndex,
    userAnswers,
    shuffledItems,
    highScore,
    quizAttempts,

    // Computed
    currentQuestion,
    showResults,
    score,
    allQuestionsAnswered,
    answeredCount,

    // Methods
    isQuestionCorrect,
    resetQuiz,
    goToQuestion,
    submitAnswer,
    finishQuiz,
    resetHighscore,
  };
}
