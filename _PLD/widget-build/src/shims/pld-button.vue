<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    variant?: string
    size?: string
    type?: string
    disabled?: boolean
    class?: string
  }>(),
  { type: 'button', variant: 'default', size: 'default' }
)
</script>

<template>
  <button
    :type="props.type"
    :disabled="props.disabled"
    class="pld-btn inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
    :class="[
      props.variant === 'outline' ? 'border border-border bg-background' : 'bg-primary text-primary-foreground',
      props.class,
    ]"
  >
    <slot />
  </button>
</template>