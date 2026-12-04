<template>
  <div>
    <Quiz v-if="quizData" :quiz="quizData" :id="id" />
    <div v-else class="p-4 text-red-500">Loading quiz...</div>
  </div>
</template>

<script setup lang="ts">
import type { Quiz as QuizType } from "~/types/quiz";

const props = defineProps<{
  questions: any[] | string;
  id?: string;
}>();

const parsedQuestions = computed<any[] | null>(() => {
  if (!props.questions) {
    return null;
  }

  if (Array.isArray(props.questions)) {
    return props.questions;
  }

  if (typeof props.questions === "string") {
    try {
      // Fix LaTeX backslashes: Replace single backslashes with double backslashes
      // This allows LaTeX commands like \sum, \operatorname, etc. to work in JSON
      const escapedQuestions = props.questions.replace(/\\/g, '\\\\');
      const parsed = JSON.parse(escapedQuestions);

      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch (error) {
      // Silently fail and return null
    }
  }

  return null;
});

const quizData = computed<QuizType | null>(() => {
  const questions = parsedQuestions.value;

  if (!questions || questions.length === 0) {
    return null;
  }

  return {
    questions,
  };
});
</script>
