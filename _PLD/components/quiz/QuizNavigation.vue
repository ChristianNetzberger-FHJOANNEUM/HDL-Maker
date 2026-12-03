<script setup lang="ts">
import { Button } from '@/components/ui/button';
import type { Question } from '~/types/quiz';

// Define props
const props = defineProps<{
  questions: Question[]
  currentQuestionIndex: number
  userAnswers: { questionId: number; answer: any }[]
  isQuestionCorrect: (index: number) => boolean
}>()

// Define emits
const emit = defineEmits<{
  (e: 'navigate', index: number): void
}>()

function goToQuestion(index: number) {
  emit('navigate', index)
}
</script>

<template>
  <div class="flex gap-1.5 mb-6 flex-wrap">
    <Button v-for="(question, index) in questions" :key="index" variant="outline" size="icon"
      :title="`Question ${index + 1} (${question.type})`" :class="[
        'relative',
        // Current question
        currentQuestionIndex === index && !userAnswers[index]?.answer &&
        'border-primary bg-primary/10 text-primary dark:bg-primary/20',
        // Answered questions
        userAnswers[index]?.answer && {
          'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/50': isQuestionCorrect(index),
          'border-destructive bg-destructive/10 text-destructive dark:bg-destructive/20': !isQuestionCorrect(index)
        },
        // Unanswered questions
        !userAnswers[index]?.answer && currentQuestionIndex !== index &&
        'border-border text-muted-foreground'
      ]" @click="goToQuestion(index)">
      <span>{{ index + 1 }}</span>
      <!-- Status indicator -->
      <div v-if="userAnswers[index]?.answer"
        class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-xs" :class="{
          'bg-emerald-500 text-white dark:bg-emerald-500': isQuestionCorrect(index),
          'bg-destructive text-destructive-foreground': !isQuestionCorrect(index)
        }">
        <Icon :name="isQuestionCorrect(index) ? 'material-symbols:check' : 'material-symbols:close'" class="w-3 h-3" />
      </div>
    </Button>
  </div>
</template>
