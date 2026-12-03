<template>
    <div>
      <h2>Noise + Morse Code Generator</h2>
      <div class="controls">
        <div class="control-group">
          <label>Noise Volume:</label>
          <input type="range" v-model.number="noiseVolume" min="0" max="1" step="0.01" />
          <span>{{ noiseVolume.toFixed(2) }}</span>
        </div>
        <div class="control-group">
          <label>Morse Volume:</label>
          <input type="range" v-model.number="morseVolume" min="0" max="1" step="0.01" />
          <span>{{ morseVolume.toFixed(2) }}</span>
        </div>
        <div class="control-group">
          <label>Morse Speed (dot sec):</label>
          <input type="range" v-model.number="morseSpeed" min="0.05" max="0.5" step="0.01" />
          <span>{{ morseSpeed.toFixed(2) }} s</span>
        </div>
        <div class="control-group">
          <label>Morse Frequency (Hz):</label>
          <input type="range" v-model.number="morseFreq" min="300" max="1000" step="1" />
          <span>{{ morseFreq.toFixed(0) }} Hz</span>
        </div>
        <div class="control-group">
          <button @click="toggleAudio">
            {{ audioOn ? 'Stop Audio' : 'Start Audio' }}
          </button>
        </div>
      </div>
    </div>
  </template>
  
  <script setup lang="ts">
  import { ref } from 'vue';
  
  //
  // REACTIVE CONTROLS
  //
  const noiseVolume = ref(0.5);
  const morseVolume = ref(0.8);
  const morseSpeed = ref(0.2); // dot duration in seconds
  const morseFreq = ref(600);  // tone frequency in Hz
  const audioOn = ref(false);
  
  //
  // WEB AUDIO SETUP
  //
  let audioCtx: AudioContext | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let morseSource: AudioBufferSourceNode | null = null;
  let noiseGain: GainNode | null = null;
  let morseGain: GainNode | null = null;
  
  //
  // Helper: Create white noise buffer
  //
  function createNoiseBuffer(context: AudioContext): AudioBuffer {
    const bufferSize = context.sampleRate * 2; // 2 seconds noise
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
  
  //
  // Morse Code synthesis
  // We use the standard International Morse code for letters A-Z
  //
  const morseMap: Record<string, string> = {
    A: ".-",
    B: "-...",
    C: "-.-.",
    D: "-..",
    E: ".",
    F: "..-.",
    G: "--.",
    H: "....",
    I: "..",
    J: ".---",
    K: "-.-",
    L: ".-..",
    M: "--",
    N: "-.",
    O: "---",
    P: ".--.",
    Q: "--.-",
    R: ".-.",
    S: "...",
    T: "-",
    U: "..-",
    V: "...-",
    W: ".--",
    X: "-..-",
    Y: "-.--",
    Z: "--.."
  };
  
  // We choose the message "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  const message = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  
  // Generate an array of segments.
  // Each segment is an object { tone: boolean, duration: number }
  // (Duration in seconds.)
  function generateMorseSegments(dotDuration: number): { tone: boolean; duration: number }[] {
    const segments: { tone: boolean; duration: number }[] = [];
    // Inter-element gap (between dots/dashes) is one dot duration.
    // Inter-letter gap is three dot durations (we already add one after each symbol, so add extra 2).
    for (const ch of message) {
      const code = morseMap[ch];
      if (!code) continue;
      for (let i = 0; i < code.length; i++) {
        // For dot: tone = true, duration = dotDuration.
        // For dash: tone = true, duration = 3 * dotDuration.
        if (code[i] === ".") {
          segments.push({ tone: true, duration: dotDuration });
        } else if (code[i] === "-") {
          segments.push({ tone: true, duration: 3 * dotDuration });
        }
        // Intra-character gap (if not last element)
        if (i < code.length - 1) {
          segments.push({ tone: false, duration: dotDuration });
        }
      }
      // Inter-letter gap: total gap 3 dot durations; we already had one gap after last symbol so add 2 dots.
      segments.push({ tone: false, duration: 2 * dotDuration });
    }
    return segments;
  }
  
  // Generate an AudioBuffer from Morse segments.
  // When tone is true, fill with a sine wave at the given frequency and amplitude.
  // When tone is false, fill with 0.
  function generateMorseBuffer(context: AudioContext, dotDuration: number, freq: number, amplitude: number): AudioBuffer {
    const segments = generateMorseSegments(dotDuration);
    const totalDuration = segments.reduce((sum, seg) => sum + seg.duration, 0);
    const frameCount = Math.floor(totalDuration * context.sampleRate);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    let offset = 0;
    for (const seg of segments) {
      const frames = Math.floor(seg.duration * context.sampleRate);
      for (let i = 0; i < frames && (offset + i) < frameCount; i++) {
        if (seg.tone) {
          // Sine wave value: amplitude * sin(2*pi*freq*time)
          const time = (offset + i) / context.sampleRate;
          data[offset + i] = amplitude * Math.sin(2 * Math.PI * freq * time);
        } else {
          data[offset + i] = 0;
        }
      }
      offset += frames;
    }
    return buffer;
  }
  
  //
  // Start the noise and morse code signals and mix them
  //
  function startAudio() {
    if (!audioCtx) {
      audioCtx = new AudioContext();
    }
    // Create Gain nodes for noise and morse code
    noiseGain = audioCtx.createGain();
    noiseGain.gain.value = noiseVolume.value;
    morseGain = audioCtx.createGain();
    morseGain.gain.value = morseVolume.value;
  
    // Create and start white noise
    noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = createNoiseBuffer(audioCtx);
    noiseSource.loop = true;
    noiseSource.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noiseSource.start();
  
    // Create and start Morse code buffer source
    morseSource = audioCtx.createBufferSource();
    // Generate Morse buffer using current parameters:
    const morseBuf = generateMorseBuffer(audioCtx, morseSpeed.value, morseFreq.value, 1.0);
    morseSource.buffer = morseBuf;
    morseSource.loop = true;
    morseSource.connect(morseGain);
    morseGain.connect(audioCtx.destination);
    morseSource.start();
  }
  
  //
  // Stop the audio and clean up
  //
  function stopAudio() {
    if (noiseSource) {
      noiseSource.stop();
      noiseSource.disconnect();
      noiseSource = null;
    }
    if (morseSource) {
      morseSource.stop();
      morseSource.disconnect();
      morseSource = null;
    }
    if (audioCtx) {
      // Optionally, close the context:
      audioCtx.close();
      audioCtx = null;
    }
  }
  
  //
  // Toggle Audio On/Off
  //
  function toggleAudio() {
    if (!audioOn.value) {
      startAudio();
      audioOn.value = true;
    } else {
      stopAudio();
      audioOn.value = false;
    }
  }
  
  //
  // Watch for parameter changes and update gain or restart Morse buffer if necessary.
  // (For simplicity, we update noiseGain and morseGain values on change.)
  //
  watch(noiseVolume, (newVal) => {
    if (noiseGain) noiseGain.gain.value = newVal;
  });
  watch(morseVolume, (newVal) => {
    if (morseGain) morseGain.gain.value = newVal;
  });
  watch([morseSpeed, morseFreq], ([newSpeed, newFreq]) => {
    // If audio is running, restart the morseSource with the new parameters.
    if (audioOn.value && audioCtx) {
      if (morseSource) {
        morseSource.stop();
        morseSource.disconnect();
        morseSource = null;
      }
      morseSource = audioCtx.createBufferSource();
      const buf = generateMorseBuffer(audioCtx, newSpeed, newFreq, 1.0);
      morseSource.buffer = buf;
      morseSource.loop = true;
      morseSource.connect(morseGain!);
      morseSource.start();
    }
  });
  </script>
  
  <style scoped>
  .controls {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 400px;
    margin-bottom: 20px;
  }
  .control-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  label {
    width: 150px;
    font-weight: bold;
  }
  button {
    padding: 5px 10px;
    font-size: 1em;
  }
  </style>
  