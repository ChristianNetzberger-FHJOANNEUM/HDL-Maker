<script setup lang="ts">
import { computed } from 'vue'
import { parseMdcValue } from './pld-mdc-parse'
import QuizInput from '~/components/mdc/QuizInput.vue'
import QuizInputChoose from '~/components/mdc/QuizInputChoose.vue'

const props = withDefaults(
  defineProps<{
    value: string
    tag?: string
    class?: string
    unwrap?: string
  }>(),
  { tag: 'div' }
)

const parts = computed(() => parseMdcValue(props.value ?? ''))
</script>

<template>
  <component :is="tag" :class="class">
    <template v-for="(part, idx) in parts" :key="idx">
      <QuizInputChoose v-if="part.kind === 'quiz-input-choose'" :index="part.index" />
      <QuizInput v-else-if="part.kind === 'quiz-input'" :index="part.index" />
      <span v-else class="pld-mdc-html" v-html="part.html" />
    </template>
  </component>
</template>