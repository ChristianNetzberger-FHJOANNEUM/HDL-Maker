<script setup lang="ts">
interface Props {
  currentIndex: number
  totalQuestions: number
  answeredCount: number
  highScore: number
  showHighScore: boolean
}

const props = defineProps<Props>()

const progressPercentage = computed(() =>
  props.totalQuestions > 0 ? (props.answeredCount / props.totalQuestions) * 100 : 0
)

const highScorePercentage = computed(() =>
  props.totalQuestions > 0 ? (props.highScore / props.totalQuestions) * 100 : 0
)

const trophyIcon = computed(() => {
  if (highScorePercentage.value >= 80) return 'material-symbols:trophy'
  return null
})

const trophyColor = computed(() => {
  if (highScorePercentage.value >= 100) return 'text-yellow-500 dark:text-yellow-400'
  if (highScorePercentage.value >= 90) return 'text-slate-400 dark:text-slate-500'
  if (highScorePercentage.value >= 80) return 'text-amber-600 dark:text-amber-500'
  return ''
})
</script>

<template>
  <div>
    <!-- Question counter and highscore -->
    <div class="flex items-center justify-between mb-6 not-prose">
      <div class="flex items-center gap-3">
        <slot name="icon" />
        <h2 class="text-2xl font-bold">
          Question {{ currentIndex + 1 }} of {{ totalQuestions }}
        </h2>
      </div>

      <!-- Highscore display -->
      <div v-if="showHighScore" class="text-sm text-muted-foreground flex items-center gap-2">
        <span>Best: {{ highScore }}/{{ totalQuestions }}</span>
        <Icon
          v-if="trophyIcon"
          :name="trophyIcon"
          class="size-10"
          :class="trophyColor"
        />
      </div>
    </div>

    <!-- Progress bar -->
    <div class="w-full h-2 bg-muted rounded-full mb-6">
      <div
        class="h-2 bg-primary rounded-full transition-all duration-300"
        :style="{ width: `${progressPercentage}%` }"
      />
    </div>
  </div>
</template>

