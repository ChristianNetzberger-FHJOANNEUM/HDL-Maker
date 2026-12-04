<script setup lang="ts">
import { computed } from "vue";
import { useQuizChooseInput } from "~/composables/useQuizChoose";

const props = defineProps<{
  index: string | number;
}>();

const state = useQuizChooseInput();
const numericIndex = computed(() => Number(props.index));

// Local answer state
const answer = computed({
  get: () => state.answers[numericIndex.value] || "",
  set: (value: string) => {
    if (state.isSubmitted) return; // Prevent changes if submitted
    state.updateAnswer(numericIndex.value, value);
  },
});

// Check if the answer is correct
function isCorrect(answer: string): boolean {
  const correctAnswer = state.placeholders[numericIndex.value];
  return answer.toLowerCase() === correctAnswer?.toLowerCase();
}

// Check if this slot is active
const isActive = computed(
  () => !state.isSubmitted && state.activeSlotIndex === numericIndex.value
);

// Get the correct answer for this slot
const correctAnswer = computed(() => {
  const answer = state.placeholders[numericIndex.value];
  return answer;
});

// Get the current display value
const displayValue = computed(() => {
  // When showing correct answers for an incorrect answer after submission, display the correct one
  if (state.isSubmitted && state.showCorrect && !isCorrect(answer.value)) {
    return correctAnswer.value;
  }
  // Otherwise show the user's answer (or correct answer if correct)
  return answer.value;
});

// Compute button state
const buttonState = computed(() => {
  const states = {
    isDisabled: state.isSubmitted,
    showActive: !state.isSubmitted && isActive.value,
    showChoice: !state.isSubmitted && !answer.value && state.activeChoice,
    isCorrect: state.isSubmitted && isCorrect(answer.value),
    isIncorrect: state.isSubmitted && answer.value && !isCorrect(answer.value),
    showCorrectAnswer:
      state.isSubmitted && state.showCorrect && !isCorrect(answer.value),
  };

  return states;
});
</script>

<template>
  <button
    @click="state.handleSlotClick(numericIndex)"
    :disabled="buttonState.isDisabled"
    class="min-w-[180px] py-1 px-3 mx-0.5 my-0.5 rounded-lg text-sm transition-all relative pr-9"
    :class="[
      answer ? 'bg-muted' : 'border-2 border-dashed border-border',
      buttonState.showActive &&
        'border-primary border-2 border-dashed bg-primary/10',
      buttonState.showChoice &&
        'border-primary border-2 border-dashed bg-primary/5',
      state.isSubmitted && {
        'bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300':
          buttonState.isCorrect,
        'bg-destructive/10 text-destructive':
          buttonState.isIncorrect && !state.showCorrect,
        'bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300':
          buttonState.showCorrectAnswer,
      },
    ]">
    <span v-if="displayValue" class="not-prose">
      <MDC
        :key="`${numericIndex}-${displayValue}-${state.showCorrect}`"
        :value="displayValue"
        tag="span"
        class="inline-flex items-center"
        unwrap="p" />
    </span>
    <span v-else class="text-muted-foreground flex items-center gap-2">
      <span>Empty</span>
    </span>

    <!-- Remove button - show when answer is set and not submitted -->
    <span
      v-if="answer && !state.isSubmitted"
      class="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center transition-all duration-200 ml-2 text-muted-foreground hover:text-foreground">
      <Icon name="material-symbols:close" class="size-4" />
    </span>

    <!-- Status indicator - moved below remove button -->
    <span
      v-else-if="state.isSubmitted"
      class="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center transition-all duration-200 ml-2"
      :class="{
        'text-emerald-500': buttonState.isCorrect,
        'text-destructive': buttonState.isIncorrect && !state.showCorrect,
        'text-amber-500': buttonState.showCorrectAnswer,
      }">
      <Icon
        v-if="buttonState.isCorrect"
        name="material-symbols:check-circle-outline"
        class="size-4" />
      <Icon
        v-else-if="!state.showCorrect"
        name="material-symbols:cancel-outline"
        class="size-4" />
      <Icon v-else name="material-symbols:error-outline" class="size-4" />
    </span>

    <!-- Active choice indicator - only show if not submitted -->
    <span
      v-if="!state.isSubmitted && !answer && isActive && state.activeChoice"
      class="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-sm text-primary">
      <MDC
        :value="state.activeChoice"
        tag="span"
        class="inline-flex items-center" />
    </span>
  </button>
</template>
