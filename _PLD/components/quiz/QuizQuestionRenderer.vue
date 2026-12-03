<script setup lang="ts">
import { computed } from "vue";
import {
  getQuestionRenderer,
  supportsShowCorrect,
} from "./questionRegistry";
import type { Question, QuizAnswer, ShuffledItems } from "~/types/quiz";

const props = defineProps<{
  question: Question;
  modelValue: QuizAnswer;
  isSubmitted: boolean;
  showCorrect: boolean;
  shuffledItems?: ShuffledItems;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: QuizAnswer): void;
}>();

const renderer = computed(() => getQuestionRenderer(props.question));

const boundProps = computed(() => {
  if (!renderer.value) return null;

  return renderer.value.mapProps({
    question: props.question as never,
    modelValue: props.modelValue,
    isSubmitted: props.isSubmitted,
    showCorrect: props.showCorrect && supportsShowCorrect(props.question.type),
    shuffledItems: props.shuffledItems,
  });
});

function handleUpdate(value: QuizAnswer) {
  emit("update:modelValue", value);
}
</script>

<template>
  <component
    :is="renderer?.component"
    v-if="renderer && boundProps"
    v-bind="boundProps"
    @update:model-value="handleUpdate"
  />
  <div
    v-else
    class="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
  >
    Unsupported question type: {{ question.type }}
  </div>
</template>
