<script setup lang="ts">
interface Props {
  isCorrect: boolean
  feedback: {
    correct: string
    hint: string
  }
  isSubmitted?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isSubmitted: false
})

const feedbackType = computed(() => {
  if (!props.isSubmitted) return null
  return props.isCorrect ? {
    icon: 'material-symbols:check-circle',
    textColor: 'text-emerald-500 dark:text-emerald-400',
    borderColor: 'border-emerald-500 dark:border-emerald-600',
    bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
    title: 'Correct!'
  } : {
    icon: 'material-symbols:info',
    textColor: 'text-amber-500 dark:text-amber-400',
    borderColor: 'border-amber-500 dark:border-amber-600',
    bgColor: 'bg-amber-50 dark:bg-amber-900/20',
    title: 'Not quite right'
  }
})
</script>

<template>
  <Transition name="fade">
    <div v-if="isSubmitted && feedbackType">
      <div class="relative block rounded-lg border-l-4 pl-4 pr-6 py-4 mt-6" :class="[
        feedbackType.borderColor,
        feedbackType.bgColor
      ]">
        <div class="flex items-center gap-3 mb-2">
          <Icon :name="feedbackType.icon" class="w-6 h-6" :class="feedbackType.textColor" />
          <h3 class=" font-medium" :class="feedbackType.textColor">
            {{ feedbackType.title }}
          </h3>
        </div>
        <div class="px-2">
          <MDC :value="isCorrect ? feedback.correct : feedback.hint" tag="div"
            class="prose dark:prose-invert max-w-none" />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>