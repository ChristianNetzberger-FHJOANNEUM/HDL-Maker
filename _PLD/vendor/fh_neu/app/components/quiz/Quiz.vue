<script setup lang="ts">
import { Button } from "@/components/ui/button";
import QuizQuestionRenderer from "~/components/quiz/QuizQuestionRenderer.vue";
import { getQuestionIcon } from "~/components/quiz/questionRegistry";
import { useQuizIdentity } from "~/composables/quiz/useQuizIdentity";
import { useQuiz } from "~/composables/useQuiz";
import { useShowCorrect } from "~/composables/useShowCorrect";
import type { Quiz as QuizType, QuizAnswer } from "~/types/quiz";
import { stripMarkdownForTracking } from "~/utils/stripMarkdownForTracking";
import { computed, ref, watch } from "vue";

const props = defineProps<{
  quiz: QuizType;
  id?: string;
}>();

const route = useRoute();

// Initialize quiz state
const {
  questions,
  currentQuestionIndex,
  userAnswers,
  shuffledItems,
  currentQuestion,
  showResults,
  score,
  isQuestionCorrect,
  resetQuiz,
  goToQuestion,
  submitAnswer,
  finishQuiz,
  allQuestionsAnswered,
  answeredCount,
  highScore,
  quizAttempts,
  resetHighscore,
} = useQuiz(props.quiz, props.id);

const {
  identity,
  hasIdentity,
  isLoaded: isIdentityLoaded,
  saveIdentity,
  clearIdentity,
} = useQuizIdentity();

// Local UI state
const currentAnswer = ref<QuizAnswer>(null);
const firstNameInput = ref("");
const lastNameInput = ref("");
const identityError = ref("");
const isSubmittingResults = ref(false);
const isResultsSent = ref(false);
const resultsMessage = ref("");
const identityInputIdSuffix = Math.random().toString(36).slice(2, 10);
const firstNameInputId = `quiz-first-name-${identityInputIdSuffix}`;
const lastNameInputId = `quiz-last-name-${identityInputIdSuffix}`;

// Get question type icon
const questionTypeIcon = computed(() => {
  if (!currentQuestion.value) return null;
  return getQuestionIcon(currentQuestion.value.type);
});

// Check if current question is already answered
const isCurrentQuestionAnswered = computed(() => {
  return !!userAnswers.value[currentQuestionIndex.value]?.answer;
});

const activeShuffledItems = computed(
  () => shuffledItems.value[currentQuestionIndex.value]
);

const { canShowCorrect, showCorrectModel } = useShowCorrect(
  currentQuestion,
  isCurrentQuestionAnswered,
  () => isQuestionCorrect(currentQuestionIndex.value)
);

const canSubmit = computed(() => {
  return currentAnswer.value !== null && !isCurrentQuestionAnswered.value;
});

const scorePercentage = computed(() => {
  if (questions.value.length === 0) return 0;
  return Math.round((score.value / questions.value.length) * 100);
});

const participantName = computed(() => {
  if (!identity.value) return "";
  return `${identity.value.firstName} ${identity.value.lastName}`;
});

const sendResultsLabel = computed(() => {
  if (isSubmittingResults.value) return "Sending...";
  if (isResultsSent.value) return "Results sent";
  return "Send Results";
});

const canSendResults = computed(() => {
  return (
    showResults.value &&
    hasIdentity.value &&
    !isSubmittingResults.value &&
    !isResultsSent.value
  );
});

const perQuestionResults = computed(() => {
  return questions.value.map((question, index) => {
    const entry = userAnswers.value[index];
    return {
      questionIndex: index,
      type: question.type,
      question: question.question,
      answer: entry?.answer ?? null,
      isCorrect: isQuestionCorrect(index),
    };
  });
});

// Track wrong answers in Plausible when results are shown
const { plausibleTrack } = useTracking()

watch(showResults, (showing) => {
  if (!showing) return
  questions.value.forEach((question, index) => {
    if (userAnswers.value[index]?.answer !== null && !isQuestionCorrect(index)) {
      plausibleTrack('Quiz Wrong Answer', {
        quiz_id: props.id ?? 'unknown',
        question_index: String(index),
        question_type: question.type,
        question_text: stripMarkdownForTracking(question.question),
        quiz_path: route.fullPath,
        difficulty: question.difficulty,
      })
    }
  })
})

// Watch for question changes
watch(currentQuestionIndex, () => {
  const index = currentQuestionIndex.value;
  if (index >= 0 && index < userAnswers.value.length) {
    currentAnswer.value = userAnswers.value[index]?.answer ?? null;
  } else {
    currentAnswer.value = null;
  }
});

// Handle answer updates from child components
function onAnswerUpdate(value: QuizAnswer) {
  currentAnswer.value = value;
}

// Submit answer
function handleSubmit() {
  if (!canSubmit.value || currentAnswer.value === null) return;
  submitAnswer(currentAnswer.value);
}

function handleIdentitySubmit() {
  const firstName = firstNameInput.value.trim();
  const lastName = lastNameInput.value.trim();

  if (!firstName || !lastName) {
    identityError.value = "Please provide both first name and last name.";
    return;
  }

  const saved = saveIdentity(firstName, lastName);
  if (!saved) {
    identityError.value = "Could not save your name locally. Please try again.";
    return;
  }

  identityError.value = "";
}

function resetResultSendState() {
  isSubmittingResults.value = false;
  isResultsSent.value = false;
  resultsMessage.value = "";
}

async function handleSendResults() {
  if (!canSendResults.value || !identity.value) return;

  try {
    isSubmittingResults.value = true;
    resultsMessage.value = "";

    const summary = {
      quizId: props.id ?? null,
      quizPath: route.fullPath,
      quizUrl: import.meta.client ? window.location.href : route.fullPath,
      submittedAt: new Date().toISOString(),
      participant: identity.value,
      score: score.value,
      totalQuestions: questions.value.length,
      answeredCount: answeredCount.value,
      percentage: scorePercentage.value,
      attempts: quizAttempts.value,
      highScore: highScore.value,
    };

    const formData = new FormData();
    formData.append("first-name", identity.value.firstName);
    formData.append("last-name", identity.value.lastName);
    formData.append("quiz-id", props.id ?? "");
    formData.append("quiz-path", route.fullPath);
    formData.append("quiz-url", summary.quizUrl);
    formData.append("submitted-at", summary.submittedAt);
    formData.append("score", String(summary.score));
    formData.append("total-questions", String(summary.totalQuestions));
    formData.append("answered-count", String(summary.answeredCount));
    formData.append("score-percentage", String(summary.percentage));
    formData.append("attempts", String(summary.attempts));
    formData.append("high-score", String(summary.highScore));
    formData.append("participant-name", participantName.value);
    formData.append("quiz-summary-json", JSON.stringify(summary));
    formData.append("quiz-questions-json", JSON.stringify(questions.value));
    formData.append("quiz-answers-json", JSON.stringify(userAnswers.value));
    formData.append(
      "quiz-question-results-json",
      JSON.stringify(perQuestionResults.value)
    );

    const config = useRuntimeConfig();
    const response = await fetch(config.public.basinFormEndpoint, {
      method: "POST",
      body: formData,
    });

    if (response.ok) {
      isResultsSent.value = true;
      resultsMessage.value = "Your results were sent successfully.";
    } else {
      let errorMessage = "Something went wrong";
      try {
        const data = await response.json();
        errorMessage =
          data?.error || data?.message || data?.detail || errorMessage;
      } catch {
        // Keep generic message if response is not JSON.
      }
      resultsMessage.value = errorMessage;
    }
  } catch (error) {
    console.error("Quiz results submission error:", error);
    resultsMessage.value = "An unexpected error occurred";
  } finally {
    isSubmittingResults.value = false;
  }
}

function handleEditIdentity() {
  clearIdentity();
  firstNameInput.value = "";
  lastNameInput.value = "";
  identityError.value = "";
}

// Reset quiz and reshuffle
function handleReset() {
  resetQuiz();
  currentAnswer.value = null;
  resetResultSendState();
}
</script>

<template>
  <ClientOnly>
    <div
      class="mx-auto bg-card rounded-3xl ring-1 ring-border not-prose mb-6"
    >
      <!-- Identity gate -->
      <div v-if="isIdentityLoaded && !hasIdentity" class="p-6">
        <div class="relative">
          <div class="pointer-events-none select-none opacity-70 blur-[1.5px]">
            <QuizNavigation
              :questions="questions"
              :current-question-index="currentQuestionIndex"
              :user-answers="userAnswers"
              :is-question-correct="isQuestionCorrect"
            />

            <div class="bg-card rounded-xl transition-all duration-300">
              <div v-if="currentQuestion">
                <div class="mb-6">
                  <QuizProgress
                    :current-index="currentQuestionIndex"
                    :total-questions="questions.length"
                    :answered-count="answeredCount"
                    :high-score="highScore"
                    :show-high-score="!!props.id"
                  >
                    <template #icon>
                      <Icon
                        v-if="questionTypeIcon"
                        :name="questionTypeIcon"
                        class="w-6 h-6 text-primary"
                        aria-hidden="true"
                      />
                    </template>
                  </QuizProgress>
                </div>

                <div class="mb-6">
                  <div class="rounded-xl border border-border bg-muted/40 p-4">
                    <p class="text-base font-medium text-foreground line-clamp-2">
                      {{ currentQuestion.question }}
                    </p>
                    <div class="mt-4 space-y-3">
                      <div class="h-10 rounded-md bg-muted" />
                      <div class="h-10 rounded-md bg-muted" />
                      <div class="h-10 rounded-md bg-muted" />
                    </div>
                  </div>
                </div>

                <div class="flex justify-between gap-2 sm:gap-3">
                  <Button
                    v-if="currentQuestionIndex > 0"
                    variant="outline"
                    class="h-9"
                    disabled
                  >
                    <Icon name="material-symbols:chevron-left" />
                    <span class="hidden sm:inline">Previous</span>
                  </Button>

                  <Button class="flex-1 h-9" disabled>
                    Submit Answer
                  </Button>

                  <Button
                    v-if="currentQuestionIndex < questions.length - 1"
                    variant="outline"
                    class="h-9"
                    disabled
                  >
                    <span class="hidden sm:inline">Next</span>
                    <Icon name="material-symbols:chevron-right" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div class="absolute inset-0 flex items-center justify-center p-4">
            <form
              class="w-full max-w-sm rounded-xl border border-border bg-card/95 p-6 text-center shadow-xl backdrop-blur-sm space-y-3"
              @submit.prevent="handleIdentitySubmit"
            >
              <div class="mb-4 flex justify-center">
                <Button
                  variant="outline"
                  class="h-12 w-12 rounded-full p-0"
                  type="button"
                  aria-label="Enter your name to unlock this quiz"
                >
                  <Icon name="lucide:lock" class="h-5 w-5" />
                </Button>
              </div>
              <h2 class="text-xl font-semibold text-foreground">Quiz Locked</h2>
              <p class="mt-2 text-sm text-muted-foreground">
                Enter your name once to unlock all quizzes on this page.
              </p>

              <div class="grid gap-2 text-left">
                <div>
                  <label :for="firstNameInputId" class="sr-only">
                    First Name
                  </label>
                  <input
                    :id="firstNameInputId"
                    v-model="firstNameInput"
                    type="text"
                    autocomplete="given-name"
                    placeholder="First name"
                    required
                    class="block w-full rounded-md border border-border/70 bg-muted/40 px-3 py-2 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary"
                  >
                </div>
                <div>
                  <label :for="lastNameInputId" class="sr-only">
                    Last Name
                  </label>
                  <input
                    :id="lastNameInputId"
                    v-model="lastNameInput"
                    type="text"
                    autocomplete="family-name"
                    placeholder="Last name"
                    required
                    class="block w-full rounded-md border border-border/70 bg-muted/40 px-3 py-2 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary"
                  >
                </div>
              </div>

              <p v-if="identityError" class="text-sm text-destructive">
                {{ identityError }}
              </p>

              <div class="flex justify-end">
                <Button type="submit">Save And Start Quiz</Button>
              </div>
            </form>
          </div>
        </div>
      </div>
            
      <!-- Results screen -->
      <div v-else-if="showResults">
        <QuizResults
          :score="score"
          :total-questions="questions.length"
          :high-score="highScore"
          :attempts="quizAttempts"
          :show-stats="!!props.id"
          @reset="handleReset"
          @reset-progress="resetHighscore"
        />

        <div class="px-8 pb-8">
          <div class="rounded-lg border border-border bg-muted/40 p-4">
            <p class="text-sm text-muted-foreground">
              Send your quiz result as <span class="font-medium text-foreground">{{ participantName }}</span>.
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <Button
                :disabled="!canSendResults"
                @click="handleSendResults"
              >
                {{ sendResultsLabel }}
              </Button>
              <Button
                variant="outline"
                @click="handleEditIdentity"
              >
                Change Name
              </Button>
            </div>
            <p
              v-if="resultsMessage"
              class="mt-2 text-sm"
              :class="isResultsSent ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'"
            >
              {{ resultsMessage }}
            </p>
          </div>
        </div>
      </div>

      <!-- Quiz interface -->
      <div v-else-if="isIdentityLoaded" class="p-6">
        <!-- Question navigation -->
        <QuizNavigation
          :questions="questions"
          :current-question-index="currentQuestionIndex"
          :user-answers="userAnswers"
          :is-question-correct="isQuestionCorrect"
          @navigate="goToQuestion"
        />

        <!-- Main quiz card -->
        <div class="bg-card rounded-xl transition-all duration-300">
          <Transition name="slide" mode="out-in">
            <div v-if="currentQuestion" :key="currentQuestionIndex">
              <!-- Question header -->
              <div class="mb-6">
                <QuizProgress
                  :current-index="currentQuestionIndex"
                  :total-questions="questions.length"
                  :answered-count="answeredCount"
                  :high-score="highScore"
                  :show-high-score="!!props.id"
                >
                  <template #icon>
                    <Icon
                      v-if="questionTypeIcon"
                      :name="questionTypeIcon"
                      class="w-6 h-6 text-primary"
                      aria-hidden="true"
                    />
                  </template>
                </QuizProgress>

              </div>

              <!-- Question content -->
              <div class="mb-6">
                <QuizQuestionRenderer
                  v-if="currentQuestion"
                  v-model="currentAnswer"
                  :question="currentQuestion"
                  :is-submitted="isCurrentQuestionAnswered"
                  :show-correct="showCorrectModel"
                  :shuffled-items="activeShuffledItems"
                  @update:model-value="onAnswerUpdate"
                />

                <!-- Show correct answers button -->
                <QuizCorrectButton
                  v-if="canShowCorrect"
                  v-model="showCorrectModel"
                  class="mt-4"
                />
              </div>

              <!-- Navigation buttons -->
              <div class="flex justify-between gap-2 sm:gap-3">
                <Button
                  v-if="currentQuestionIndex > 0"
                  variant="outline"
                  class="h-9"
                  @click="goToQuestion(currentQuestionIndex - 1)"
                >
                  <Icon name="material-symbols:chevron-left" />
                  <span class="hidden sm:inline">Previous</span>
                </Button>

                <Button
                  v-if="!isCurrentQuestionAnswered"
                  :disabled="!canSubmit"
                  class="flex-1 h-9"
                  @click="handleSubmit"
                >
                  Submit Answer
                </Button>

                <template v-if="currentQuestionIndex < questions.length - 1">
                  <Button
                    variant="outline"
                    class="h-9"
                    @click="goToQuestion(currentQuestionIndex + 1)"
                  >
                    <span class="hidden sm:inline">Next</span>
                    <Icon name="material-symbols:chevron-right" />
                  </Button>
                </template>
                <template v-else-if="allQuestionsAnswered">
                  <Button variant="default" class="flex-1 h-9" @click="finishQuiz">
                    Finish Quiz
                  </Button>
                </template>

                <!-- Finish button when all answered but not on last question -->
                <Button
                  v-if="allQuestionsAnswered && currentQuestionIndex < questions.length - 1"
                  variant="default"
                  class="h-9"
                  @click="finishQuiz"
                >
                  Finish Quiz
                </Button>
              </div>
            </div>
          </Transition>
        </div>
      </div>

      <div v-else class="p-6 text-sm text-muted-foreground">
        Loading quiz...
      </div>
    </div>
  </ClientOnly>
</template>

<style>
.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
}

.slide-enter-from {
  opacity: 0;
  transform: translateX(20px);
}

.slide-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
</style>
