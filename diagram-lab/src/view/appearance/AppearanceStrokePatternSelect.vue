<script setup lang="ts">
import type { StrokePattern } from '../../core/document'

const props = defineProps<{
  modelValue: StrokePattern
  dataAttr?: string
  onChange: (pattern: StrokePattern) => void
}>()

function onSelect(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const pattern: StrokePattern =
    value === 'dashed' || value === 'dotted' || value === 'none' ? value : 'solid'
  if (pattern === props.modelValue) return
  props.onChange(pattern)
}
</script>

<template>
  <label>
    Line pattern
    <select :value="modelValue" :data-appearance-stroke-pattern="dataAttr" @change="onSelect">
      <option value="solid">Solid</option>
      <option value="dashed">Dashed</option>
      <option value="dotted">Dotted</option>
      <option value="none">None</option>
    </select>
  </label>
</template>