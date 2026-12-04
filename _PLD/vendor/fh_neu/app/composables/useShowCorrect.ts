import { computed, ref, watch } from "vue";
import type { ComputedRef } from "vue";
import { supportsShowCorrect } from "../components/quiz/questionRegistry";
import type { Question } from "~/types/quiz";

export function useShowCorrect(
  question: ComputedRef<Question | null>,
  isAnswered: ComputedRef<boolean>,
  isCorrect: () => boolean
) {
  const showCorrect = ref(false);

  const isCurrentlyCorrect = computed(() => isCorrect());

  const canShowCorrect = computed(() => {
    const q = question.value;
    if (!q) return false;
    if (!isAnswered.value) return false;
    if (isCurrentlyCorrect.value) return false;
    return supportsShowCorrect(q.type);
  });

  const showCorrectModel = computed({
    get: () => showCorrect.value,
    set: (value: boolean) => {
      showCorrect.value = value && canShowCorrect.value;
    },
  });

  watch([question, isAnswered, isCurrentlyCorrect], () => {
    showCorrect.value = false;
  });

  return {
    showCorrect,
    canShowCorrect,
    showCorrectModel,
  };
}
