<template>
  <div class="banner">
    <!-- Binary Background -->
    <div class="binary-background">
      <div v-for="n in 50" :key="n" class="binary" 
           :style="{ 
             left: `${Math.random() * 100}%`, 
             top: `${Math.random() * 100}%`,
             opacity: 0.2 + Math.random() * 0.3
           }">
        {{ Math.random() > 0.5 ? '0' : '1' }}
      </div>
    </div>

    <!-- Code Trees Container -->
    <div class="trees-container">
      <div v-for="(tree, index) in trees" :key="index" 
           class="tree" 
           :style="{ left: `${tree.x}px` }">
        <!-- Tree Node -->
        <div class="node root"
             :class="{ highlight: tree.highlightNode === 'root' }">
          <span>{{ tree.rootValue }}</span>
          <!-- Left Branch -->
          <div class="branch left-branch">
            <div class="node left"
                 :class="{ highlight: tree.highlightNode === 'left' }">
              <span>0</span>
            </div>
          </div>
          <!-- Right Branch -->
          <div class="branch right-branch">
            <div class="node right"
                 :class="{ highlight: tree.highlightNode === 'right' }">
              <span>1</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Title -->
    <div class="title" :style="{ opacity: titleOpacity }">
      {{ currentTitle }}
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const titles = ["Codierung", "Codebaum", "Huffman Code"]
const currentTitle = ref(titles[0])
const titleOpacity = ref(1)
const currentTitleIndex = ref(0)

const trees = ref([
  { 
    x: 100,
    rootValue: 'A',
    highlightNode: null
  },
  {
    x: 300,
    rootValue: 'B',
    highlightNode: null
  },
  {
    x: 500,
    rootValue: 'C',
    highlightNode: null
  }
])

let animationFrame
let startTime = 0

// Animation der Bäume
const animate = (timestamp) => {
  if (!startTime) startTime = timestamp
  const progress = timestamp - startTime

  // Titel-Animation alle 3 Sekunden
  const titleTime = Math.floor(progress / 3000) % titles.length
  if (titleTime !== currentTitleIndex.value) {
    titleOpacity.value = 0
    setTimeout(() => {
      currentTitleIndex.value = titleTime
      currentTitle.value = titles[titleTime]
      titleOpacity.value = 1
    }, 500)
  }

  // Baum-Animationen
  trees.value.forEach((tree, index) => {
    const treeTime = (progress + index * 1000) % 3000
    
    if (treeTime < 1000) {
      tree.highlightNode = 'root'
    } else if (treeTime < 2000) {
      tree.highlightNode = 'left'
    } else {
      tree.highlightNode = 'right'
    }
  })

  animationFrame = requestAnimationFrame(animate)
}

onMounted(() => {
  animationFrame = requestAnimationFrame(animate)
})

onBeforeUnmount(() => {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame)
  }
})
</script>

<style scoped>
.banner {
  width: 100%;
  height: 200px;
  background: #001a1a;
  position: relative;
  overflow: hidden;
  border-radius: 10px;
}

.binary-background {
  position: absolute;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.binary {
  position: absolute;
  font-family: monospace;
  font-size: 24px;
  color: #00ff00;
  animation: float 10s infinite linear;
}

@keyframes float {
  0% {
    transform: translateY(0) rotate(0deg);
  }
  100% {
    transform: translateY(-20px) rotate(360deg);
  }
}

.trees-container {
  position: relative;
  width: 100%;
  height: 100%;
}

.tree {
  position: absolute;
  top: 40px;
}

.node {
  width: 40px;
  height: 40px;
  background: #004444;
  border: 2px solid #00ffff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  transition: all 0.3s ease;
}

.node span {
  color: #00ffff;
  font-family: monospace;
  font-size: 18px;
}

.node.highlight {
  background: #00ffff;
}

.node.highlight span {
  color: #004444;
}

.branch {
  position: absolute;
  top: 100%;
  width: 2px;
  height: 40px;
  background: #00ffff;
}

.left-branch {
  left: 50%;
  transform: rotate(-45deg);
  transform-origin: top;
}

.right-branch {
  left: 50%;
  transform: rotate(45deg);
  transform-origin: top;
}

.left-branch .node {
  position: absolute;
  bottom: -20px;
  left: -20px;
}

.right-branch .node {
  position: absolute;
  bottom: -20px;
  left: -20px;
}

.title {
  position: absolute;
  width: 100%;
  text-align: center;
  bottom: 20px;
  color: #00ffff;
  font-family: 'Arial Black', sans-serif;
  font-size: 36px;
  transition: opacity 0.5s ease;
  text-shadow: 0 0 10px #00ffff;
}
</style> 