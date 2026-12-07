<script setup lang="ts">
import type { StrokePattern } from '../../core/document'

const props = defineProps<{
  modelValue: StrokePattern
  mixed?: boolean
  dataAttr?: string
  label?: string
  onChange: (pattern: StrokePattern) => void
}>()

function onSelect(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value === '') return
  const pattern: StrokePattern =
    value === 'dashed' || value === 'dotted' || value === 'none' ? value : 'solid'
  if (!props.mixed && pattern === props.modelValue) return
  props.onChange(pattern)
}
</script>

<template>
  <label>
    {{ label ?? 'Line pattern' }}
    <select :value="mixed ? '' : modelValue" :data-appearance-stroke-pattern="dataAttr" @change="onSelect">
      <option v-if="mixed" value="" disabled selected hidden>Mixed</option>
      <option value="solid">Solid</option>
      <option value="dashed">Dashed</option>
      <option value="dotted">Dotted</option>
      <option value="none">None</option>
    </select>
  </label>
</template>