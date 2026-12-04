import type { InjectionKey } from 'vue'

export interface QuizChooseState {
  answers: string[]
  isSubmitted: boolean
  showCorrect: boolean
  placeholders: string[]
  allChoices: string[]
  activeSlotIndex: number | null
  activeChoice: string | null
  updateAnswer: (index: number, value: string) => void
  handleSlotClick: (index: number) => void
  handleChoiceClick: (choice: string) => void
}

export const QuizChooseKey = Symbol('QuizChoose') as InjectionKey<QuizChooseState>

export function useQuizChoose(initialAnswers: string[] = [], placeholders: string[] = [], choices: string[] = []) {
  const answers = ref<string[]>(initialAnswers)
  const isSubmitted = ref(false)
  const showCorrect = ref(false)
  const activeSlotIndex = ref<number | null>(null)
  const activeChoice = ref<string | null>(null)

  // Get all available choices plus placeholders
  const allChoices = computed(() => {
    return [...new Set([...choices, ...placeholders])]
  })

  const updateAnswer = (index: number, value: string) => {
    if (isSubmitted.value) {
      return
    }

    // Validate index
    if (index < 0 || index >= placeholders.length) {
      console.error('Invalid index in updateAnswer:', index)
      return
    }

    // Validate value
    if (typeof value !== 'string') {
      console.error('Invalid value type in updateAnswer:', typeof value)
      return
    }

    answers.value[index] = value
  }

  // Handle clicking a slot
  function handleSlotClick(index: number) {
    if (isSubmitted.value) {
      return
    }

    // Validate index
    if (index < 0 || index >= placeholders.length) {
      console.error('Invalid slot index in handleSlotClick:', index)
      return
    }

    try {
      if (answers.value[index]) {
        // If slot has a value, clear it
        updateAnswer(index, '')
        activeSlotIndex.value = null
        activeChoice.value = null
      } else if (activeChoice.value) {
        // If we have an active choice, place it in this slot
        updateAnswer(index, activeChoice.value)
        activeChoice.value = null
        activeSlotIndex.value = null
      } else {
        // Toggle slot selection
        activeSlotIndex.value = activeSlotIndex.value === index ? null : index
        activeChoice.value = null
      }
    } catch (error) {
      console.error('Error in handleSlotClick:', error)
    }
  }

  // Handle clicking a choice
  function handleChoiceClick(choice: string) {
    if (isSubmitted.value) {
      return
    }

    // Validate choice
    if (!choice || typeof choice !== 'string') {
      console.error('Invalid choice in handleChoiceClick:', choice)
      return
    }

    try {
      if (activeSlotIndex.value !== null) {
        // If we have an active slot, place the choice there
        updateAnswer(activeSlotIndex.value, choice)
        activeSlotIndex.value = null
        activeChoice.value = null
      } else if (activeChoice.value === choice) {
        // Deselect if clicking the same choice
        activeChoice.value = null
      } else {
        // Select the choice
        activeChoice.value = choice
        activeSlotIndex.value = null
      }
    } catch (error) {
      console.error('Error in handleChoiceClick:', error)
    }
  }

  // Watch for submission state changes
  watch(isSubmitted, (newValue) => {
    if (newValue) {
      // Clear active states when submitted
      activeSlotIndex.value = null
      activeChoice.value = null
    }
  })

  const state = reactive<QuizChooseState>({
    answers: answers.value,
    isSubmitted: isSubmitted.value,
    showCorrect: showCorrect.value,
    placeholders,
    allChoices: allChoices.value,
    activeSlotIndex: activeSlotIndex.value,
    activeChoice: activeChoice.value,
    updateAnswer,
    handleSlotClick,
    handleChoiceClick
  })

  // Keep the reactive state in sync with refs
  watch([answers, isSubmitted, showCorrect, activeSlotIndex, activeChoice], () => {
    state.answers = answers.value
    state.isSubmitted = isSubmitted.value
    state.showCorrect = showCorrect.value
    state.activeSlotIndex = activeSlotIndex.value
    state.activeChoice = activeChoice.value
    state.allChoices = allChoices.value
  }, { deep: true })

  provide(QuizChooseKey, state)

  return {
    answers,
    isSubmitted,
    showCorrect,
    updateAnswer,
    activeSlotIndex,
    activeChoice,
    handleSlotClick,
    handleChoiceClick,
    // Return computed properties for template usage
    isChoiceActive: (choice: string) => activeChoice.value === choice
  }
}

export function useQuizChooseInput() {
  const state = inject(QuizChooseKey)
  if (!state) throw new Error('useQuizChooseInput must be used within a QuizChoose provider')
  return state
}
