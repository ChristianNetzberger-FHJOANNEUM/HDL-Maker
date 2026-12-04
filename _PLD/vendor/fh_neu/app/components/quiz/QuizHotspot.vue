<script setup lang="ts">

interface HotspotAnswer {
  texts: string[]
  isCorrect?: boolean
}

interface HotspotQuestion {
  hotspot: Array<{
    x: number
    y: number
    text: string
  }>
  question: {
    text?: string
    image: string
  }
}

const props = defineProps<{
  modelValue: HotspotAnswer | null
  question: HotspotQuestion
  isSubmitted?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: HotspotAnswer | null): void
}>()

// State
const hotspotAnswers = ref<string[]>(Array(props.question.hotspot?.length || 0).fill(''))
const showCorrectAnswers = ref(false)

// Computed
const isAnswered = computed(() => props.modelValue?.isCorrect !== undefined)

function updateAnswer(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  hotspotAnswers.value[index] = input.value

  // Only emit if all fields are filled - but DON'T check correctness
  const allFilled = hotspotAnswers.value.every(text => text.trim())
  emit('update:modelValue', allFilled ? { texts: hotspotAnswers.value } : null)
}

// ONLY check correctness when explicitly submitted
watch(() => props.isSubmitted, (newValue) => {
  if (!newValue) return

  const hotspots = props.question.hotspot || []
  const answer = {
    texts: [...hotspotAnswers.value],
    isCorrect: hotspots.every((spot, idx) =>
      hotspotAnswers.value[idx]?.toLowerCase() === spot.text.toLowerCase()
    )
  }
  emit('update:modelValue', answer)
})

// Reset answers when question changes
watch(() => props.question, () => {
  hotspotAnswers.value = Array(props.question.hotspot?.length || 0).fill('')
  emit('update:modelValue', null)
}, { immediate: true })
</script>

<template>
  <div class="relative">
    <div class="mb-6">
      <div v-if="question.question.text" class="mb-4">
        <p>{{ question.question.text }}</p>
      </div>

      <!-- Only show toggle after submission -->
      <div v-if="props.isSubmitted" class="mb-4 flex justify-end">
        <button @click="showCorrectAnswers = !showCorrectAnswers"
          class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border-2 border-border hover:border-muted-foreground/50">
          <Icon name="material-symbols:check-circle" class="w-4 h-4" />
          {{ showCorrectAnswers ? 'Show Your Answers' : 'Show Correct Answers' }}
        </button>
      </div>

      <div class="relative">
        <!-- Labels positioned above image -->
        <div v-for="(spot, index) in question.hotspot" :key="index"
          class="absolute z-10 transform -translate-x-1/2 -translate-y-full" :style="{
            left: `${spot.x}%`,
            top: `${spot.y}%`
          }">
          <!-- Input field - only show validation after submission -->
          <input v-if="!props.isSubmitted || !showCorrectAnswers" v-model="hotspotAnswers[index]"
            @input="updateAnswer(index, $event)" type="text"
            class="px-2 py-1 text-sm rounded border-2 transition-colors w-24 text-center bg-background" :class="{
              'border-border': !props.isSubmitted,
              'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30': props.isSubmitted && hotspotAnswers[index]?.toLowerCase() === spot.text.toLowerCase(),
              'border-destructive bg-destructive/10 dark:bg-destructive/20': props.isSubmitted && hotspotAnswers[index]?.toLowerCase() !== spot.text.toLowerCase()
            }" :placeholder="`Label ${index + 1}`" :disabled="props.isSubmitted" />

          <!-- Show correct answer when toggled -->
          <div v-else class="px-2 py-1 text-sm rounded bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-500 w-24 text-center">
            {{ spot.text }}
          </div>

          <!-- Only show validation marks after submission -->
          <span v-if="props.isSubmitted && !showCorrectAnswers"
            class="absolute -right-6 top-1/2 -translate-y-1/2 text-sm" :class="{
              'text-emerald-500': hotspotAnswers[index]?.toLowerCase() === spot.text.toLowerCase(),
              'text-destructive': hotspotAnswers[index]?.toLowerCase() !== spot.text.toLowerCase()
            }">
            {{ hotspotAnswers[index]?.toLowerCase() === spot.text.toLowerCase() ? '✓' : '✗' }}
          </span>
        </div>

        <img :src="question.question.image" class="max-w-full h-auto rounded-lg" alt="Hotspot question image" />
      </div>
    </div>
  </div>
</template>
