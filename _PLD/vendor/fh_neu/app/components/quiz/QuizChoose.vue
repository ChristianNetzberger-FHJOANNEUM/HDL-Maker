<script setup lang="ts">
import QuizFeedback from "~/components/quiz/QuizFeedback.vue";
import { useQuizChoose } from "~/composables/useQuizChoose";
import type { ChooseQuestion } from "~/types/quiz";

const props = defineProps<{
  modelValue: string[] | null;
  question: ChooseQuestion;
  isSubmitted?: boolean;
  showCorrect?: boolean;
  shuffledOptions?: string[];
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string[] | null): void;
}>();

// Parse the question text to get parts and placeholders
function parseChooseQuestion(text: string): {
  parts: string[];
  placeholders: string[];
} {
  // Allow placeholders that span line breaks (source may use multi-line ++...++)
  const parts = text.split(/\+\+([\s\S]*?)\+\+/);
  const placeholders: string[] = [];
  const displayParts: string[] = [];

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      displayParts.push(parts[i] || "");
    } else {
      const placeholder = parts[i];
      if (placeholder) {
        placeholders.push(placeholder.trim());
      }
    }
  }

  return { parts: displayParts, placeholders };
}

// Parse the question text
const { placeholders } = parseChooseQuestion(props.question.question);

function pipeSeparatedOptions(s: string): string[] {
  return s
    .split("|")
    .map((o) => o.trim())
    .filter((o) => o.length > 0);
}

function canonicalChooseOptionStrings(): string[] {
  if (
    props.question.chooseOptions &&
    typeof props.question.chooseOptions === "string"
  ) {
    return pipeSeparatedOptions(props.question.chooseOptions);
  }
  if (props.question.options && typeof props.question.options === "string") {
    return pipeSeparatedOptions(props.question.options);
  }
  return [];
}

// Get choices from options and add placeholders to ensure correct answers are available
const choices = computed(() => {
  const canonical = canonicalChooseOptionStrings();

  // Prefer shuffled list only when it matches the canonical option count (avoids stale/wrong shuffle, e.g. legacy bug using options="true")
  let optionsList: string[] = [];
  if (
    props.shuffledOptions &&
    props.shuffledOptions.length > 0 &&
    (canonical.length === 0 ||
      props.shuffledOptions.length === canonical.length)
  ) {
    optionsList = props.shuffledOptions.map((o) => String(o).trim()).filter((o) => o.length > 0);
  } else {
    optionsList = canonical;
  }

  // Add placeholders to options if they're not already included
  const allChoices = [...new Set([...optionsList, ...placeholders])];
  return allChoices;
});

// Convert the question into markdown with quiz-input components
const questionMarkdown = computed(() => {
  // Legacy exports sometimes contain a literal backslash+n (".\n" rendered as ".n")
  let markdown = props.question.question.replace(/\\n/g, "\n").replace(/\r/g, "");
  let index = 0;
  return markdown.replace(/\+\+([\s\S]*?)\+\+/g, () => {
    return `:quiz-input-choose{index="${index++}"}`;
  });
});

// Initialize the quiz state
const {
  answers,
  isSubmitted,
  showCorrect,
  handleChoiceClick,
  activeChoice,
  isChoiceActive,
} = useQuizChoose(
  props.modelValue || Array(placeholders.length).fill(""),
  placeholders,
  choices.value
);

// Watch for changes in answers and emit updates
watch(
  answers,
  (newAnswers) => {
    emit("update:modelValue", newAnswers.some((a) => a) ? newAnswers : null);
  },
  { deep: true }
);

// Watch for prop changes
watch(
  () => props.isSubmitted,
  (newValue) => {
    isSubmitted.value = !!newValue;
  },
  { immediate: true }
);

// Handle showCorrect changes
watch(
  () => props.showCorrect,
  (newValue) => {
    showCorrect.value = !!newValue;
  },
  { immediate: true }
);
</script>

<template>
  <div>
    <div class="prose dark:prose-invert max-w-none mb-6 [&_p]:my-0">
      <MDC :value="questionMarkdown" tag="div" />
    </div>

    <!-- Available choices -->
    <div class="mt-6" v-if="!isSubmitted">
      <h3 class="text-sm font-medium text-muted-foreground mb-2">
        Available Answers:
      </h3>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="choice in choices"
          :key="choice"
          @click="handleChoiceClick(choice)"
          :disabled="answers.includes(choice) || isSubmitted"
          class="px-3 py-1.5 rounded-lg text-sm transition-colors inline-flex items-center relative"
          :class="[
            answers.includes(choice) || isSubmitted
              ? 'bg-muted border border-border opacity-50 cursor-not-allowed text-muted-foreground'
              : isChoiceActive(choice)
                ? 'bg-primary/10 border-2 border-primary text-primary dark:bg-primary/20'
                : 'bg-card border border-border hover:bg-accent hover:text-accent-foreground',
          ]">
          <MDC
            :value="choice"
            tag="span"
            class="inline-flex items-center"
            unwrap="p" />
          <!-- Active choice indicator -->
        </button>
      </div>
    </div>

    <!-- Feedback -->
    <QuizFeedback
      :is-submitted="isSubmitted"
      :is-correct="
        answers.every(
          (ans, idx) => ans.toLowerCase() === placeholders[idx]?.toLowerCase()
        )
      "
      :feedback="question.feedback" />
  </div>
</template>
