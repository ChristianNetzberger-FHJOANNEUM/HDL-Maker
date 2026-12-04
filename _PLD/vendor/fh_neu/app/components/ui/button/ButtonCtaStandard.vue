<script setup lang="ts">
import { ref, computed } from "vue";

import { cn } from "@/lib/utils";

interface Props {
  variant?: "primary" | "black" | "dark";
  to?: string;
  href?: string;
  target?: string;
  class?: string;
  trackLocation?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: "primary",
});

const isHovered = ref(false);

// Track CTA clicks
function handleClick() {
  if (
    props.trackLocation &&
    typeof window !== "undefined" &&
    (window as any).umami
  ) {
    // trackLocation already contains the full event name in format "URL | Action"
    (window as any).umami.track(props.trackLocation);
  }
}

const buttonClasses = computed(() => {
  const base =
    "group relative flex items-center gap-2 px-8 py-4 rounded-sm text-lg w-fit transition-all duration-200 transform-gpu origin-center hover:scale-[1.02] active:scale-[0.98]";

  if (props.variant === "primary") {
    return `${base} bg-primary text-royal`;
  } else if (props.variant === "dark") {
    return `${base} bg-black dark:bg-white text-white dark:text-black`;
  } else {
    return `${base} bg-black text-white `;
  }
});
</script>

<template>
  <div @mouseenter="isHovered = true" @mouseleave="isHovered = false">
    <NuxtLink
      v-if="to"
      :to="to"
      :target="props.target"
      :class="cn(buttonClasses, props.class)"
      class="relative overflow-hidden"
      @click="handleClick">
      <!-- Hover background effect -->
      <div
        class="absolute inset-0 bg-black/5 dark:bg-white/5 transition-opacity duration-200"
        :class="{ 'opacity-100': isHovered, 'opacity-0': !isHovered }" />

      <!-- Content -->
      <span class="relative z-10 flex items-center gap-2">
        <slot />
        <span
          class="transition-transform duration-200 ease-out"
          :class="{ 'translate-x-1': isHovered, 'translate-x-0': !isHovered }">
          <Icon name="mdi:arrow-right" class="w-5 h-5" />
        </span>
      </span>
    </NuxtLink>
    <a
      v-else-if="href"
      :href="href"
      :target="props.target"
      :class="cn(buttonClasses, props.class)"
      class="relative overflow-hidden"
      @click="handleClick">
      <!-- Hover background effect -->
      <div
        class="absolute inset-0 bg-black/5 dark:bg-white/5 transition-opacity duration-200"
        :class="{ 'opacity-100': isHovered, 'opacity-0': !isHovered }" />

      <!-- Content -->
      <span class="relative z-10 flex items-center gap-2">
        <slot />
        <span
          class="transition-transform duration-200 ease-out"
          :class="{ 'translate-x-1': isHovered, 'translate-x-0': !isHovered }">
          <ChevronRight class="w-5 h-5" />
        </span>
      </span>
    </a>
    <button
      v-else
      :class="cn(buttonClasses, props.class)"
      class="relative overflow-hidden"
      @click="handleClick">
      <!-- Hover background effect -->
      <div
        class="absolute inset-0 bg-black/5 dark:bg-white/5 transition-opacity duration-200"
        :class="{ 'opacity-100': isHovered, 'opacity-0': !isHovered }" />

      <!-- Content -->
      <span class="relative z-10 flex items-center gap-2">
        <slot />
        <span
          class="transition-transform duration-200 ease-out"
          :class="{ 'translate-x-1': isHovered, 'translate-x-0': !isHovered }">
          <ChevronRight class="w-5 h-5" />
        </span>
      </span>
    </button>
  </div>
</template>
