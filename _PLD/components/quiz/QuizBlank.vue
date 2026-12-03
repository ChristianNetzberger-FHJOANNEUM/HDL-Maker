<script setup lang="ts">
import QuizFeedback from "~/components/quiz/QuizFeedback.vue";
import { QuizFillKey } from "~/composables/useQuizFill";
import type { BlankQuestion } from "~/types/quiz";

const props = defineProps<{
  modelValue: string[] | null;
  question: BlankQuestion;
  isSubmitted?: boolean;
  showCorrect?: boolean;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string[] | null): void;
}>();

// Parse the question text to get parts and solutions
function parseFillQuestion(text: string): {
  parts: string[];
  solutions: string[][];
} {
  const parts = text.split(/\+\+(.*?)\+\+/);
  const solutions: string[][] = [];
  const displayParts: string[] = [];

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      // Even indexes are text parts
      displayParts.push(parts[i] || "");
    } else {
      // Odd indexes are solutions
      const solution = parts[i];
      if (solution) {
        // Split by | to handle synonyms and trim each option
        solutions.push(solution.split("|").map((s) => s.trim()));
      }
    }
  }

  return { parts: displayParts, solutions };
}

// Parse the question text
const { parts, solutions } = parseFillQuestion(props.question.question);

// Local state
const answers = ref<string[]>(
  props.modelValue || Array(solutions.length).fill("")
);
const isSubmitted = ref(props.isSubmitted || false);

// Provide the state
const state = reactive({
  answers: answers.value,
  isSubmitted: isSubmitted.value,
  showCorrect: props.showCorrect || false,
  solutions,
  updateAnswer: (index: number, value: string) => {
    answers.value[index] = value;
    state.answers = [...answers.value];
  },
});

provide(QuizFillKey, state);

// Watch for changes in answers and emit updates
watch(
  answers,
  (newAnswers) => {
    emit("update:modelValue", [...newAnswers]);
    state.answers = [...newAnswers];
  },
  { deep: true }
);

// Watch for prop changes
watch(
  () => props.isSubmitted,
  (newValue) => {
    isSubmitted.value = !!newValue;
    state.isSubmitted = !!newValue;
  }
);

// Handle showCorrect changes
watch(
  () => props.showCorrect,
  (newValue) => {
    state.showCorrect = !!newValue;
  }
);

// Convert the question into markdown with quiz-input components
const questionMarkdown = computed(() => {
  let markdown = "";
  parts.forEach((part, index) => {
    markdown += part;
    if (index < solutions.length && solutions[index]?.[0]) {
      markdown += `:quiz-input{index="${index}"}`;
    }
  });
  return markdown;
});

// Add computed property to check if all answers are correct
const allAnswersCorrect = computed(() => {
  return answers.value.every((answer, index) => {
    const solution = solutions[index];
    return (
      solution?.some((s) => answer.toLowerCase() === s.toLowerCase()) ?? false
    );
  });
});
</script>

<template>
  <div>
    <div class="max-w-none [&_p]:my-0">
      <MDC :value="questionMarkdown" tag="div" />
    </div>

    <!-- Feedback -->
    <QuizFeedback
      :is-submitted="isSubmitted"
      :is-correct="
        answers.every(
          (ans, idx) => ans.toLowerCase() === solutions[idx]?.[0]?.toLowerCase()
        )
      "
      :feedback="question.feedback" />
  </div>
</template>

<style scoped>
:deep(p) {
  margin: 0;
  display: inline;
}
</style>
