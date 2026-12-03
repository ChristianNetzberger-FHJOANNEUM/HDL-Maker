<template>
    <div class="banner">
      <canvas ref="matrixCanvas"></canvas>
    </div>
  </template>
  
  <script setup>
  import { onMounted, onBeforeUnmount, ref } from 'vue'
  
  const matrixCanvas = ref(null)
  
  onMounted(() => {
    const canvas = matrixCanvas.value
    const ctx = canvas.getContext("2d")
  
    // Passe die Canvas-Größe an die Größe des Banners an
    canvas.width = canvas.parentElement.clientWidth
    canvas.height = canvas.parentElement.clientHeight
  
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const fontSize = 16
    const columns = Math.floor(canvas.width / fontSize)
    const drops = Array.from({ length: columns }, () => Math.floor(Math.random() * canvas.height / fontSize))
  
    function draw() {
      // Leichtes Verdunkeln für den Schleier-Effekt
      ctx.fillStyle = "rgba(0, 0, 0, 0.05)"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
  
      ctx.fillStyle = "#0F0" // Grüne Farbe
      ctx.font = fontSize + "px monospace"
  
      for (let i = 0; i < drops.length; i++) {
        const text = letters.charAt(Math.floor(Math.random() * letters.length))
        const x = i * fontSize
        const y = drops[i] * fontSize
        ctx.fillText(text, x, y)
  
        // Setze den Fall zurück, wenn das Zeichen den unteren Rand erreicht hat
        if (y > canvas.height && Math.random() > 0.975) {
          drops[i] = 0
        }
        drops[i]++
      }
    }
  
    const interval = setInterval(draw, 50)
  
    onBeforeUnmount(() => {
      clearInterval(interval)
    })
  })
  </script>
  
  <style scoped>
  .banner {
    position: relative;
    width: 100%;
    height: 200px; /* Höhe des Banners */
    background: black;
  }
  
  canvas {
    position: absolute;
    top: 0;
    left: 0;
    display: block;
  }
  </style>
  