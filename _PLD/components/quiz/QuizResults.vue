<script setup lang="ts">
interface Props {
  score: number
  totalQuestions: number
  highScore: number
  attempts: number
  showStats: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  reset: []
  resetProgress: []
}>()

const scorePercentage = computed(() =>
  props.totalQuestions > 0 ? (props.score / props.totalQuestions) * 100 : 0
)

const isNewHighScore = computed(() => props.score > props.highScore)
const isPerfect = computed(() => props.score === props.totalQuestions)

const feedbackMessage = computed(() => {
  if (isPerfect.value) return 'Perfect score! You have mastered these concepts!'
  if (scorePercentage.value >= 70) return 'Great job! Keep practicing to achieve perfection.'
  return 'Keep learning! Review the concepts and try again.'
})

const trophyIcon = computed(() => {
  if (scorePercentage.value >= 80) return 'material-symbols:trophy'
  return null
})

const trophyColor = computed(() => {
  if (scorePercentage.value >= 100) return 'text-yellow-500 dark:text-yellow-400'
  if (scorePercentage.value >= 90) return 'text-slate-400 dark:text-slate-500'
  if (scorePercentage.value >= 80) return 'text-amber-600 dark:text-amber-500'
  return ''
})

const scoreColorClass = computed(() => {
  return trophyColor.value || 'text-primary'
})
</script>

<template>
  <div class="bg-card rounded-xl p-8">
    <div class="text-center space-y-8">
      <div class="space-y-4">
        <h2 class="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
          Quiz Complete!
        </h2>
        <p class="text-xl text-foreground">
          You scored {{ score }} out of {{ totalQuestions }}
        </p>
      </div>

      <div class="p-6 bg-muted/50 rounded-lg">
        <p class="text-lg text-muted-foreground">
          {{ feedbackMessage }}
        </p>

        <!-- Stats display -->
        <div v-if="showStats" class="mt-4 pt-4 border-t border-border">
          <!-- Trophy Display -->
          <div v-if="score > 0 && trophyIcon" class="mb-4 flex justify-center">
            <div class="flex items-center gap-2">
              <Icon
                :name="trophyIcon"
                class="w-8 h-8"
                :class="trophyColor"
              />
            </div>
          </div>

          <div class="flex justify-between items-center">
            <span class="text-muted-foreground">Your best score:</span>
            <span class="font-medium text-primary">
              {{ highScore }} / {{ totalQuestions }}
            </span>
          </div>

          <div class="flex justify-between items-center mt-2">
            <span class="text-muted-foreground">Current score:</span>
            <div class="flex items-center gap-2">
              <span class="font-medium" :class="scoreColorClass">
                {{ score }} / {{ totalQuestions }}
              </span>
              <Icon
                v-if="trophyIcon"
                :name="trophyIcon"
                class="w-5 h-5"
                :class="trophyColor"
              />
            </div>
          </div>

          <div class="flex justify-between items-center mt-2">
            <span class="text-muted-foreground">Attempts:</span>
            <span class="font-medium text-primary">{{ attempts }}</span>
          </div>

          <div
            v-if="isNewHighScore"
            class="mt-2 text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-2"
          >
            <span>New high score!</span>
          </div>

          <!-- Reset progress button -->
          <div class="mt-4 flex justify-end">
            <button
              type="button"
              class="text-sm text-destructive hover:text-destructive/80 transition-colors"
              @click="emit('resetProgress')"
            >
              Reset Progress
            </button>
          </div>
        </div>
      </div>

      <div class="flex gap-4 justify-center">
        <button
          type="button"
          class="px-8 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors shadow-sm hover:shadow-md"
          @click="emit('reset')"
        >
          Try Again
        </button>
      </div>
    </div>
  </div>
</template>

