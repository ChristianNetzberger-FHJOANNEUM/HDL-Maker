<script setup lang="ts">
import { onMounted, computed, ref } from 'vue'
import GinkoQuiz from '@components/ginko-quiz.vue'
import { useQuizIdentity } from '~/composables/quiz/useQuizIdentity'
import type { Question } from '~/types/quiz'

const props = defineProps<{
  quizId?: string
  questions?: Question[] | string
  questionsRef?: string
}>()

const loaded = ref<Question[] | null>(null)

onMounted(() => {
  const { saveIdentity } = useQuizIdentity()
  const host = (window as { __PLD_QUIZ_HOST__?: { autoIdentity?: { firstName: string; lastName: string } } })
    .__PLD_QUIZ_HOST__
  const id = host?.autoIdentity ?? { firstName: 'PLD', lastName: 'OfflinePilot' }
  saveIdentity(id.firstName, id.lastName)
})

onMounted(() => {
  if (Array.isArray(props.questions)) {
    loaded.value = props.questions
    return
  }
  if (typeof props.questions === 'string' && props.questions.trim().startsWith('[')) {
    try {
      loaded.value = JSON.parse(props.questions) as Question[]
      return
    } catch {
      /* fall through */
    }
  }
  if (props.questionsRef && typeof document !== 'undefined') {
    const el = document.getElementById(props.questionsRef)
    if (el?.textContent) {
      try {
        loaded.value = JSON.parse(el.textContent) as Question[]
      } catch (e) {
        console.error('pld-ginko-quiz: invalid JSON in', props.questionsRef, e)
      }
    }
  }
})

const questionsProp = computed(() => loaded.value ?? props.questions ?? null)
</script>

<template>
  <div class="pld-quiz-root" data-pld-quiz-offline="true">
    <ginko-quiz v-if="questionsProp" :id="quizId" :questions="questionsProp" />
    <p v-else class="pld-quiz-load-error">Quiz data could not be loaded.</p>
  </div>
</template>