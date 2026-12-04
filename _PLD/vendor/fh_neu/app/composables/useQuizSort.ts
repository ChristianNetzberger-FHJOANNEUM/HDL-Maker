import { computed, ref, watch } from 'vue'
import type { SortAnswer, SortItem, SortQuestion } from '~/types/quiz'

export type { SortItem }

/** Sort items from question; handles missing/invalid `items` (broken Ginko export). */
export function normalizeSortItemTexts(question: SortQuestion): string[] {
  const raw = question.items
  if (!Array.isArray(raw) || raw.length === 0) return []
  return raw.filter((t): t is string => typeof t === 'string' && t.length > 0)
}

export function useQuizSort(props: {
  modelValue: SortAnswer | null
  question: SortQuestion
  isSubmitted: boolean
  shuffledItems?: string[]
}) {
  const showingCorrectOrder = ref(false)
  const items = ref<SortItem[]>([])

  // Initialize items from question or saved answer
  watch(() => [props.question, props.modelValue, props.shuffledItems], () => {
    if (props.modelValue?.items) {
      items.value = props.modelValue.items
    } else {
      items.value = createInitialItems(props.question)
    }
  }, { immediate: true })

  // Create initial shuffled items from question
  function createInitialItems(question: SortQuestion): SortItem[] {
    const texts = normalizeSortItemTexts(question)
    if (texts.length === 0) {
      if (import.meta.dev && question.type === 'sort') {
        console.warn(
          '[QuizSort] Sort question has no `items` array. Under --sort use lines like `1. …` or `- …`, then re-export from Ginko.',
          question.question?.slice?.(0, 80),
        )
      }
      return []
    }
    // Create items with correct positions
    const mappedItems = texts.map((text, idx) => ({
      id: idx + 1,
      text,
      position: idx + 1
    }))

    // If we have pre-shuffled items, use their order
    if (props.shuffledItems) {
      return props.shuffledItems.map((text, idx) => {
        const originalItem = mappedItems.find(item => item.text === text)
        return {
          id: idx + 1,
          text,
          position: originalItem?.position || idx + 1
        }
      })
    }

    // Otherwise, shuffle the items
    return shuffleArray(mappedItems)
  }

  function shuffleArray<T>(array: T[]): T[] {
    const newArray = [...array]
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const temp = newArray[i]
      newArray[i] = newArray[j]
      newArray[j] = temp
    }
    return newArray
  }

  // Computed display order based on view state
  const displayOrder = computed({
    get: () => {
      if (props.isSubmitted && showingCorrectOrder.value) {
        const texts = normalizeSortItemTexts(props.question)
        const correctOrder = texts.map((text, index) => ({
          id: items.value.find(item => item.text === text)?.id || index + 1,
          text,
          position: index + 1
        }))
        return correctOrder
      }
      return items.value
    },
    set: (newValue) => {
      items.value = newValue
    }
  })

  // Check if current order is correct
  const isCorrect = computed(() =>
    items.value.every((item, index) => item.position === index + 1)
  )

  // Create answer object for emitting
  function createAnswer(): SortAnswer {
    return {
      items: items.value,
      isCorrect: isCorrect.value
    }
  }

  return {
    displayOrder,
    isCorrect,
    showingCorrectOrder,
    toggleView: () => showingCorrectOrder.value = !showingCorrectOrder.value,
    createAnswer,
    items
  }
} 