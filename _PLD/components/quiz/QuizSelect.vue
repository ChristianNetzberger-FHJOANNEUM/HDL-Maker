<template>
  <div class="space-y-3">
    <!-- Question text -->
    <div class="mb-4">
      <MDC
        :value="props.question.question"
        tag="div"
        class="prose dark:prose-invert max-w-none [&_p]:my-0" />
    </div>

    <!-- Answer options -->
    <button
      v-for="(answer, displayIndex) in answers"
      :key="displayIndex"
      @click="() => toggleChoice(displayIndex)"
      :class="getOptionClasses(displayIndex)"
      :disabled="isSubmitted">
      <!-- Checkbox/Radio -->
      <div
        class="flex items-center justify-center w-5 h-5 border-2 rounded transition-colors"
        :class="[
          isSingleChoice ? 'rounded-full' : 'rounded',
          // Submitted states take precedence
          getOptionStatus(displayIndex) === 'correct'
            ? 'bg-emerald-500 border-emerald-500'
            : getOptionStatus(displayIndex) === 'incorrect'
              ? 'bg-destructive border-destructive'
              : getOptionStatus(displayIndex) === 'correct-missing'
                ? 'bg-amber-500 border-amber-500'
                : isSelected(displayIndex)
                  ? 'bg-primary border-primary'
                  : 'border-muted-foreground/40',
        ]">
        <Icon
          v-if="
            isSelected(displayIndex) ||
            ((isSubmitted || props.showCorrect) &&
              ['correct', 'correct-missing', 'incorrect'].includes(
                getOptionStatus(displayIndex)
              ))
          "
          :name="
            getOptionStatus(displayIndex) === 'incorrect'
              ? 'material-symbols:close'
              : 'material-symbols:check'
          "
          class="w-4 h-4 text-white"
          aria-hidden="true" />
      </div>

      <!-- Answer text -->
      <span class="flex-1 [&_p]:my-0">
        <MDC :value="answer.text" tag="span" />
      </span>
    </button>

    <!-- Feedback -->
    <QuizFeedback
      :is-submitted="isSubmitted"
      :is-correct="isAllCorrect"
      :feedback="props.question.feedback" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import QuizFeedback from "~/components/quiz/QuizFeedback.vue";
import type { SelectQuestion } from "~/types/quiz";

// Define props with type validation
interface Props {
  question: SelectQuestion;
  modelValue: number[] | null;
  isSubmitted: boolean;
  showCorrect?: boolean;
  shuffledAnswers?: Array<{
    text: string;
    correct: boolean;
    originalIndex?: number; // Tracking originalIndex is essential to fix
  }>;
}

const props = withDefaults(defineProps<Props>(), {
  shuffledAnswers: () => [],
  showCorrect: false,
});

// Define emits
const emit = defineEmits<{
  (e: "update:modelValue", value: number[]): void;
}>();

// State
const selectedChoices = ref<number[]>([]);

// Computed
const isAllCorrect = computed(() => {
  if (!props.isSubmitted) return false;

  // Map selected display indices to original indices
  const selectedOriginalIndices = selectedChoices.value
    .map((displayIndex) => getOriginalIndex(displayIndex))
    .filter((index) => index !== null) as number[];

  // Check if all selected answers are correct
  return (
    props.question.options?.every((option, index) => {
      const isCorrect = option.correct;
      const isSelected = selectedOriginalIndices.includes(index);
      return isCorrect === isSelected;
    }) || false
  );
});

const isSingleChoice = computed(() => {
  return props.question.options?.filter((o) => o.correct).length === 1;
});

// Use shuffled answers from props or original answers
const answers = computed(() => {
  if (props.shuffledAnswers?.length) {
    // Add original indices to shuffled answers if not already present
    return props.shuffledAnswers.map((answer, shuffledIndex) => {
      if (answer.originalIndex === undefined) {
        // Find the matching option in the original array
        const originalIndex =
          props.question.options?.findIndex(
            (option) =>
              option.text === answer.text && option.correct === answer.correct
          ) ?? -1;
        return { ...answer, originalIndex };
      }
      return answer;
    });
  }

  // Fallback to original answers with their indices
  return (
    props.question.options?.map((option, index) => ({
      ...option,
      originalIndex: index,
    })) || []
  );
});

// Initialize selectedChoices and watch for changes
onMounted(() => {
  try {
    if (Array.isArray(props.modelValue)) {
      // Convert original indices from modelValue to display indices
      selectedChoices.value = props.modelValue
        .map((originalIndex) => findDisplayIndexByOriginalIndex(originalIndex))
        .filter((index) => index !== -1);
    } else {
      selectedChoices.value = [];
    }
  } catch (error) {
    console.error("Error initializing QuizSelect:", error);
    selectedChoices.value = [];
  }
});

watch(
  () => props.modelValue,
  (newValue) => {
    if (newValue === null) {
      selectedChoices.value = [];
    } else {
      // Convert original indices to display indices
      selectedChoices.value = newValue
        .map((originalIndex) => findDisplayIndexByOriginalIndex(originalIndex))
        .filter((index) => index !== -1);
    }
  },
  { immediate: true }
);

// Helper function to find display index from original index
function findDisplayIndexByOriginalIndex(originalIndex: number): number {
  return answers.value.findIndex(
    (answer) => answer.originalIndex === originalIndex
  );
}

// Helper function to get original index from display index
function getOriginalIndex(displayIndex: number): number | null {
  const answer = answers.value[displayIndex];
  return answer?.originalIndex ?? null;
}

// Check if a display index is selected
function isSelected(displayIndex: number): boolean {
  return selectedChoices.value.includes(displayIndex);
}

function toggleChoice(displayIndex: number) {
  if (props.isSubmitted) return;

  try {
    // Validate displayIndex
    if (displayIndex < 0 || displayIndex >= answers.value.length) {
      console.error("Invalid display index in toggleChoice:", displayIndex);
      return;
    }

    const newSelectedChoices = [...selectedChoices.value];
    const idx = newSelectedChoices.indexOf(displayIndex);

    if (isSingleChoice.value) {
      // For single choice, replace the selection
      newSelectedChoices.length = 0;
      if (idx === -1) {
        newSelectedChoices.push(displayIndex);
      }
    } else {
      // For multiple choice, toggle the selection
      if (idx === -1) {
        newSelectedChoices.push(displayIndex);
      } else {
        newSelectedChoices.splice(idx, 1);
      }
    }

    selectedChoices.value = newSelectedChoices;

    // Convert display indices to original indices for the model
    const originalIndices = newSelectedChoices
      .map(getOriginalIndex)
      .filter((index) => index !== null) as number[];

    emit("update:modelValue", originalIndices);
  } catch (error) {
    console.error("Error in toggleChoice:", error);
  }
}

function getOptionStatus(displayIndex: number): string {
  if (!props.isSubmitted && !props.showCorrect) return "";

  const originalIndex = getOriginalIndex(displayIndex);
  if (originalIndex === null) return "";

  const option = props.question.options?.[originalIndex];
  if (!option) return "";

  const isCorrect = option.correct;
  const selected = isSelected(displayIndex);

  if (isCorrect && selected) return "correct";
  if (isCorrect) return "correct-missing";
  if (!isCorrect && selected) return "incorrect";
  return "";
}

function getOptionClasses(displayIndex: number): string {
  const status = getOptionStatus(displayIndex);
  const selected = isSelected(displayIndex);

  const classes = [
    "w-full text-left px-6 py-4 transition-all border-2 flex items-center gap-3 bg-card",
    // Add rounded corners based on single/multiple choice
    isSingleChoice.value ? "rounded-full" : "rounded-lg",
    // Default state
    !props.isSubmitted && [
      selected
        ? "border-primary bg-primary/10"
        : "border-border hover:border-muted-foreground/30",
    ],
    // Answer states
    status === "correct" &&
      "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500/50",
    status === "incorrect" &&
      "border-destructive bg-destructive/10 dark:bg-destructive/20",
    status === "correct-missing" &&
      "border-amber-500 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-500/50",
  ];
  return classes.filter(Boolean).join(" ");
}
</script>
