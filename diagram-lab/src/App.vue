<script setup lang="ts">
import { computed } from 'vue'
import DiagramStage from './view/DiagramStage.vue'
import BenchmarkCenterView from './view/benchmark/BenchmarkCenterView.vue'

const benchmarkMode = computed(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('benchmark'))
</script>

<template>
  <BenchmarkCenterView v-if="benchmarkMode" />
  <DiagramStage v-else />
</template>