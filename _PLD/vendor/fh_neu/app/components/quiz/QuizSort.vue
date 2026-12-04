<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { vDraggable } from "vue-draggable-plus";
import QuizFeedback from "~/components/quiz/QuizFeedback.vue";
import { normalizeSortItemTexts, useQuizSort } from "~/composables/useQuizSort";
import type { SortAnswer, SortItem, SortQuestion } from "~/types/quiz";

// Props and emits
const props = defineProps<{
  modelValue: SortAnswer | null;
  question: SortQuestion;
  isSubmitted: boolean;
  shuffledItems?: string[];
  showCorrect?: boolean;
}>();

const sortItemTexts = computed(() => normalizeSortItemTexts(props.question));

const emit = defineEmits<{
  "update:modelValue": [value: SortAnswer];
}>();

// Use the sort quiz composable
const {
  displayOrder,
  isCorrect,
  showingCorrectOrder,
  toggleView,
  createAnswer,
  items,
} = useQuizSort(props);

// Watch for showCorrect changes
watch(
  () => props.showCorrect,
  (newVal) => {
    if (newVal !== undefined) {
      showingCorrectOrder.value = newVal;
    }
  },
  { immediate: true }
);

// Emit the initial state
onMounted(() => {
  emitUpdate();
});

function emitUpdate() {
  const answer = createAnswer();
  emit("update:modelValue", answer);
}

function onDragEnd() {
  // Update the model when dragging ends
  emitUpdate();
}

// Computed classes for items
function getItemClasses(item: SortItem, index: number): string[] {
  const baseClasses =
    "p-4 rounded-lg flex items-center transition-all border-2";

  if (props.isSubmitted) {
    if (showingCorrectOrder.value) {
      // When showing correct order, check if the item was in this position before showing correct order
      const wasInCorrectPosition =
        items.value.findIndex((i: SortItem) => i.text === item.text) ===
        item.position - 1;
      return [
        baseClasses,
        "cursor-not-allowed",
        wasInCorrectPosition
          ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-500/50"
          : "border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-500/50",
      ];
    }
    return [
      baseClasses,
      "cursor-not-allowed",
      item.position === index + 1
        ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-500/50"
        : "border-destructive bg-destructive/10 dark:bg-destructive/20",
    ];
  }

  return [baseClasses, "cursor-move", "hover:border-primary/50 border-border"];
}
</script>

<template>
  <div class="space-y-4">
    <!-- Question Display -->
    <div class="mb-4 [&_p]:my-0">
      <MDC :value="question.question" class="" />
    </div>

    <p
      v-if="sortItemTexts.length === 0"
      class="rounded-lg border border-amber-500/40 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
      Diese Sortierfrage enthält keine Einträge (<code class="text-xs">items</code> fehlt im Quiz-JSON).
      Unter <code class="text-xs">--sort</code> sind Zeilen mit <code class="text-xs">1. …</code> oder
      <code class="text-xs">- …</code> nötig; danach Quiz in Ginko erneut exportieren.
    </p>

    <!-- Sort Quiz Content -->
    <div v-else class="flex gap-8">
      <!-- Position Numbers -->
      <div class="flex flex-col justify-between py-2">
        <div
          v-for="index in displayOrder.length"
          :key="index"
          class="w-10 h-10 rounded-full flex items-center justify-center font-medium border-2 transition-all"
          :class="
            !isSubmitted
              ? 'bg-primary/10 border-primary/30 text-primary dark:bg-primary/20 dark:border-primary/50'
              : showingCorrectOrder
                ? items.findIndex(
                    (i: SortItem) => i.text === sortItemTexts[index - 1]
                  ) ===
                  index - 1
                  ? 'bg-emerald-50 border-emerald-500/30 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-500/50 dark:text-emerald-400'
                  : 'bg-amber-50 border-amber-500/30 text-amber-700 dark:bg-amber-950/30 dark:border-amber-500/50 dark:text-amber-400'
                : displayOrder[index - 1]?.position === index
                  ? 'bg-emerald-50 border-emerald-500/30 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-500/50 dark:text-emerald-400'
                  : 'bg-destructive/10 border-destructive/30 text-destructive dark:bg-destructive/20 dark:border-destructive/50'
          ">
          {{ index }}
        </div>
      </div>

      <!-- Draggable Items -->
      <div class="flex-1">
        <div
          v-draggable="[
            displayOrder,
            {
              animation: 150,
              disabled: isSubmitted,
              onEnd: onDragEnd,
            },
          ]"
          class="space-y-2">
          <div
            v-for="(item, index) in displayOrder"
            :key="item.id"
            :class="getItemClasses(item, index)">
            <MDC :value="item.text" tag="span" class="flex-1 [&_p]:my-0" />

            <div class="flex items-center gap-2">
              <span
                v-if="isSubmitted && !showingCorrectOrder"
                class="text-sm font-medium"
                :class="
                  item.position === index + 1
                    ? 'text-emerald-500'
                    : 'text-destructive'
                ">
                {{
                  item.position === index + 1
                    ? "✓"
                    : `Should be ${item.position}`
                }}
              </span>

              <Icon
                v-if="!isSubmitted"
                name="material-symbols:drag-indicator"
                class="w-6 h-6 text-muted-foreground" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Feedback -->
    <QuizFeedback
      :is-submitted="isSubmitted"
      :is-correct="isCorrect"
      :feedback="question.feedback" />
  </div>
</template>
