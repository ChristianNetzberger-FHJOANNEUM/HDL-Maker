<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

function toggleShowCorrect() {
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <div class="mb-4 flex justify-end">
    <button @click="toggleShowCorrect"
      class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all duration-200" :class="[
        props.modelValue
          ? 'bg-emerald-500 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-700'
          : 'border-2 border-border hover:border-muted-foreground/50'
      ]">
      <Icon :name="props.modelValue ? 'material-symbols:visibility' : 'material-symbols:check-circle'" class="w-4 h-4"
        aria-hidden="true" />
      {{ props.modelValue ? 'Hide Correct Answers' : 'Show Correct Answers' }}
    </button>
  </div>
</template>