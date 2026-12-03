<template>
  <div class="plot-container">
    <h3>Signalvorrat V in Abhängigkeit von der Zahlenbasis B</h3>
    
    <!-- Controls -->
    <div class="controls">
      <div class="control-group">
        <label>Bezeichnungsraum R: {{ R }}</label>
        <input 
          type="range" 
          v-model.number="R" 
          :min="1" 
          :max="40" 
          step="1"
          class="slider"
        >
      </div>
      <div class="control-group checkbox">
        <input 
          type="checkbox" 
          v-model="logScale" 
          id="logScale"
          class="checkbox-input"
        >
        <label for="logScale">Logarithmische Y-Achse</label>
      </div>
    </div>

    <!-- Plot Canvas -->
    <canvas 
      ref="plotCanvas" 
      :width="canvasWidth" 
      :height="canvasHeight"
      class="plot-canvas"
    ></canvas>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'

// Canvas dimensions
const canvasWidth = 600
const canvasHeight = 450  // Erhöht für Platz für X-Achsen-Beschriftung

// Margins für Beschriftungen
const margin = {
  left: 50,    // Platz für Y-Achsen-Beschriftung
  right: 20,
  top: 20,
  bottom: 50   // Platz für X-Achsen-Beschriftung
}

// Effektive Plot-Dimensionen
const plotWidth = canvasWidth - margin.left - margin.right
const plotHeight = canvasHeight - margin.top - margin.bottom

// Refs
const R = ref(1)
const plotCanvas = ref(null)
const logScale = ref(false)

// Plot parameters - angepasst für B von 1 bis 10
const xMin = 0  // B startet bei 1
const xMax = 20 // B endet bei 20
const yMin = 0  // V(B) ist immer positiv
const getYMax = () => logScale.value ? 2000000 : 1200

// Function to map x from domain to canvas coordinates
const mapX = (x) => {
  return margin.left + ((x - xMin) / (xMax - xMin)) * plotWidth
}

// Function to map y from range to canvas coordinates
const mapY = (y) => {
  const currentYMax = getYMax()
  if (logScale.value && y > 0) {
    // Logarithmische Skalierung
    const logY = Math.log10(y)
    const logYMin = 0 // log10(1) = 0
    const logYMax = Math.log10(currentYMax)
    return margin.top + plotHeight - ((logY - logYMin) / (logYMax - logYMin)) * plotHeight
  } else {
    // Lineare Skalierung
    return margin.top + plotHeight - ((y - yMin) / (currentYMax - yMin)) * plotHeight
  }
}

// Funktion V(B) = B^(R/B)
const calculateY = (B, R) => {
  if (B <= 0) return 0 // Vermeidung von negativen Werten
  return Math.pow(B, R/B)
}

// Drawing function
const drawPlot = () => {
  const canvas = plotCanvas.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  
  // Clear canvas
  ctx.clearRect(0, 0, canvasWidth, canvasHeight)
  
  // Draw axes
  ctx.beginPath()
  ctx.strokeStyle = '#666'
  ctx.lineWidth = 1
  
  // X-axis
  ctx.moveTo(margin.left, mapY(0))
  ctx.lineTo(margin.left + plotWidth, mapY(0))
  
  // Y-axis
  ctx.moveTo(mapX(0), 0)
  ctx.lineTo(mapX(0), margin.top + plotHeight)
  ctx.stroke()
  
  // Achsenbeschriftungen
  ctx.fillStyle = '#2196F3'
  ctx.font = '14px monospace'
  
  // X-Achsen-Beschriftung
  ctx.textAlign = 'center'
  ctx.fillText('Zahlenbasis B', margin.left + plotWidth/2, canvasHeight - 10)
  
  // Y-Achsen-Beschriftung
  ctx.save()
  ctx.translate(15, margin.top + plotHeight/2)
  ctx.rotate(-Math.PI/2)
  ctx.textAlign = 'center'
  ctx.fillText(logScale.value ? 'Signalvorrat V [log]' : 'Signalvorrat V', 0, 0)
  ctx.restore()
  
  // Draw grid
  ctx.strokeStyle = '#444'
  ctx.lineWidth = 0.5
  
  // Vertical grid lines (B-Werte)
  for (let x = Math.floor(xMin); x <= xMax; x++) {
    // Hauptgitterlinien
    ctx.strokeStyle = x % 4 === 0 ? '#666' : '#444'  // Hauptlinien alle 4 Einheiten
    ctx.lineWidth = x % 4 === 0 ? 0.8 : 0.5
    ctx.beginPath()
    ctx.moveTo(mapX(x), margin.top)
    ctx.lineTo(mapX(x), margin.top + plotHeight)
    ctx.stroke()
    
    // Add x-axis labels
    ctx.fillStyle = '#888'
    ctx.font = '12px monospace'
    ctx.textAlign = 'center'
    // Zeige nur jede zweite Zahl an, um Überlappung zu vermeiden
    if (x % 2 === 0) {
      ctx.fillText(x.toString(), mapX(x), mapY(0) + 15)
    }
  }
  
  // Horizontal grid lines (V-Werte)
  if (logScale.value) {
    // Logarithmische Skala: Linien bei 1, 10, 100, ..., 1000000
    for (let i = 0; i <= 6; i++) {
      const yPos = Math.pow(10, i)
      ctx.strokeStyle = '#666'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(margin.left, mapY(yPos))
      ctx.lineTo(margin.left + plotWidth, mapY(yPos))
      ctx.stroke()

      // Zwischenlinien für 2,3,4,5,6,7,8,9 * 10^n
      for (let j = 2; j <= 9; j++) {
        const subPos = j * Math.pow(10, i)
        ctx.strokeStyle = '#444'
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(margin.left, mapY(subPos))
        ctx.lineTo(margin.left + plotWidth, mapY(subPos))
        ctx.stroke()
      }

      // Labels nur für Hauptlinien
      ctx.fillStyle = '#888'
      ctx.font = '12px monospace'
      ctx.textAlign = 'right'
      // Formatiere große Zahlen mit wissenschaftlicher Notation
      const label = yPos >= 1000000 ? 
        yPos.toExponential() : 
        yPos.toLocaleString()
      ctx.fillText(label, margin.left - 5, mapY(yPos) + 4)
    }
  } else {
    // Lineare Skala
    const step = 100  // Feste Schrittweite von 100
    for (let y = 0; y <= getYMax(); y += step) {
      ctx.strokeStyle = y % (step * 2) === 0 ? '#666' : '#444'
      ctx.lineWidth = y % (step * 2) === 0 ? 0.8 : 0.5
      ctx.beginPath()
      ctx.moveTo(margin.left, mapY(y))
      ctx.lineTo(margin.left + plotWidth, mapY(y))
      ctx.stroke()

      // Labels
      ctx.fillStyle = '#888'
      ctx.font = '12px monospace'
      ctx.textAlign = 'right'
      // Bei linearer Skala immer mit Tausendertrennzeichen
      const label = y.toLocaleString()
      ctx.fillText(label, margin.left - 5, mapY(y) + 4)
    }
  }
  
  // Draw function
  ctx.beginPath()
  ctx.strokeStyle = '#00ff00'
  ctx.lineWidth = 2
  
  // Plot points with higher resolution
  const steps = 1000
  const dx = (xMax - xMin) / steps
  
  // Array für spezielle Punkte
  const specialPoints = [
    { B: 2, color: '#ff0' },  // Gelb für B=2
    { B: 10, color: '#0ff' }, // Cyan für B=10
    { B: 16, color: '#fff' }  // Weiß für B=16
  ]
  
  for (let i = 0; i <= steps; i++) {
    const x = xMin + i * dx
    if (x > 0) { // Nur für positive B-Werte plotten
      const y = calculateY(x, R.value)
      
      if (i === 0 || !isFinite(y)) {
        ctx.moveTo(mapX(x), mapY(y))
      } else {
        ctx.lineTo(mapX(x), mapY(y))
      }
    }
  }
  
  ctx.stroke()
  
  // Zeichne spezielle Punkte und ihre Werte
  specialPoints.forEach(point => {
    const y = calculateY(point.B, R.value)
    const x = mapX(point.B)
    const yPos = mapY(y)
    
    // Zeichne Marker
    ctx.beginPath()
    ctx.arc(x, yPos, 5, 0, 2 * Math.PI)
    ctx.fillStyle = point.color
    ctx.fill()
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 1
    ctx.stroke()
    
    // Schreibe Wert
    ctx.fillStyle = point.color
    ctx.font = '12px monospace'
    ctx.textAlign = 'left'
    
    // Formatiere den Wert
    let valueText
    if (y >= 1000000) {
      valueText = y.toExponential(2)
    } else if (y >= 1000) {
      valueText = Math.round(y).toLocaleString()
    } else {
      valueText = y.toFixed(1)
    }
    
    // Position des Textes
    const textOffset = 8
    const textY = yPos - textOffset
    ctx.fillText(`B=${point.B}: V=${valueText}`, x + textOffset, textY)
  })
  
  // Add formula display
  ctx.fillStyle = '#2196F3'
  ctx.font = '14px monospace'
  ctx.textAlign = 'left'
  ctx.fillText(`Signalvorrat V = B^(${R.value}/B)`, margin.left, margin.top - 5)
}

// Watch for changes in R and logScale
watch([R, logScale], () => {
  drawPlot()
})

// Initialize on mount
onMounted(() => {
  drawPlot()
})
</script>

<style scoped>
.plot-container {
  background: #111;
  padding: 20px;
  border-radius: 10px;
  max-width: 800px;
  margin: 0 auto;
}

h3 {
  color: #2196F3;
  margin: 0 0 20px 0;
}

.controls {
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

label {
  color: #fff;
  font-family: monospace;
}

.slider {
  width: 100%;
  height: 20px;
  -webkit-appearance: none;
  background: #2a2a2a;
  outline: none;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: inset 0 0 5px rgba(0, 0, 0, 0.2);
}

.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #2196F3;
  cursor: pointer;
  border: 4px solid #fff;
  box-shadow: -407px 0 0 400px #2196F3;
}

.plot-canvas {
  background: #1a1a1a;
  border-radius: 5px;
  width: 100%;
  height: auto;
}

.control-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
}

.checkbox-input {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.checkbox label {
  cursor: pointer;
}
</style> 