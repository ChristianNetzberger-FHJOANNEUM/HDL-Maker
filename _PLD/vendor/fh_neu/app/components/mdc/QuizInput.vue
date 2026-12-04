<script setup lang="ts">
import { useQuizFillInput } from '~/composables/useQuizFill';

const props = defineProps<{
  index: string | number
}>()

const state = useQuizFillInput()
const numericIndex = computed(() => Number(props.index))

// Local answer state
const answer = computed({
  get: () => state.answers[numericIndex.value] || '',
  set: (value: string) => {

    state.updateAnswer(numericIndex.value, value)
  }
})

// Check if the answer is correct
const isCorrect = computed(() => {
  if (!state.isSubmitted) return false
  const solution = state.solutions[numericIndex.value]
  const correct = solution?.some(s => answer.value.toLowerCase() === s.toLowerCase()) ?? false
  return correct
})

// Get the current display value
const currentValue = computed(() => {
  const value = state.showCorrect && !isCorrect.value
    ? state.solutions[numericIndex.value]?.[0] || ''
    : answer.value
  return value
})

// Handle input updates
function handleInput(event: Event) {
  const input = event.target as HTMLInputElement
  if (!state.isSubmitted) {
    answer.value = input.value
  }
}
</script>

<template>
  <span class="inline-flex items-center relative">
    <!-- Input field with enhanced visual feedback -->
    <div class="relative inline-flex items-center">
      <input :value="currentValue" @input="handleInput" type="text"
        class="rounded-lg border-2 px-2 py-0.5 my-0.5 pr-8 transition-all duration-200 bg-card" :class="{
          'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300': state.isSubmitted && isCorrect,
          'border-destructive bg-destructive/10 text-destructive': state.isSubmitted && !isCorrect && !state.showCorrect,
          'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300': state.isSubmitted && !isCorrect && state.showCorrect,
          'border-border focus:border-primary focus:ring-1 focus:ring-primary': !state.isSubmitted
        }" :style="{ width: '6em' }" :disabled="state.isSubmitted" :placeholder="`Answer ${numericIndex + 1}`" />

      <!-- Status indicator -->
      <span v-if="state.isSubmitted"
        class="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center transition-all duration-200"
        :class="{
          'text-emerald-500': isCorrect,
          'text-destructive': !isCorrect && !state.showCorrect,
          'text-amber-500': !isCorrect && state.showCorrect
        }">
        <Icon v-if="isCorrect" name="material-symbols:check-circle-outline" class="w-5 h-5" />
        <Icon v-else-if="!state.showCorrect" name="material-symbols:cancel-outline" class="w-5 h-5" />
        <Icon v-else name="material-symbols:error-outline" class="w-5 h-5" />
      </span>
    </div>


  </span>
</template>