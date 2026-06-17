<template>
  <div
    class="music-player-float"
    ref="floatRef"
    :class="{ 'is-mobile': isMobile }"
    :style="{ left: posX + 'px', top: posY + 'px' }"
  >
    <!-- 唱片 + 面板整体容器 -->
    <div
      class="player-inner"
      @mouseenter="onPanelEnter"
      @mouseleave="onPanelLeave"
      @touchstart="onPanelEnter"
    >
      <!-- 唱片按钮（可拖动整个悬浮窗） -->
      <div
        class="record-wrapper"
        @mousedown="startMoveDrag"
        @touchstart.prevent="startTouchMove"
        @touchend="onTouchEnd"
        @click="onRecordClick"
      >
        <div
          class="record-disc"
          :class="{ playing: isPlaying, paused: !isPlaying }"
          :style="{
            background: currentColors.disc,
            borderColor: currentColors.border,
            boxShadow: isPlaying ? '0 0 20px ' + currentColors.glow : '0 0 10px rgba(0,0,0,0.2)'
          }"
        >
          <!-- 唱片纹路环 -->
          <div class="groove-ring"></div>
          <div class="groove-ring"></div>
          <div class="groove-ring"></div>
          <!-- 唱片标签 -->
          <div class="record-label" :style="{ background: currentColors.label }">
            <span class="label-text">🎵</span>
          </div>
        </div>
        <!-- 唱针 -->
        <div class="tonearm" :class="{ active: isPlaying }">
          <div class="tonearm-base"></div>
          <div class="tonearm-arm">
            <div class="tonearm-head"></div>
          </div>
        </div>
      </div>

      <!-- 悬浮控制面板 -->
      <transition name="slide-up">
        <div v-if="showControls" class="control-panel" :class="panelDirection" @mousedown.stop @touchstart.stop @click.stop>
          <div class="panel-header">
            <span class="song-title">{{ currentSong.name }}</span>
            <span class="time-display">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
          </div>
          <!-- 进度条 -->
          <div
            class="progress-bar"
            ref="progressBar"
            @mousedown="startDrag"
            @touchstart.prevent="startTouchDrag"
          >
            <div class="progress-track">
              <div class="progress-fill" :style="{ width: progressPercent + '%', background: currentColors.progress }"></div>
              <div class="progress-thumb" :style="{ left: progressPercent + '%' }"></div>
            </div>
          </div>
          <div class="panel-footer">
            <!-- 循环模式切换 -->
            <button class="ctrl-btn" @click="toggleLoopMode" :title="loopLabel">
              {{ loopIcon }}
            </button>
            <!-- 上一首 -->
            <button class="ctrl-btn" @click="prevSong" title="上一首">⏮</button>
            <!-- 播放/暂停 -->
            <button class="ctrl-btn" @click="togglePlay" :title="isPlaying ? '暂停' : '播放'">
              {{ isPlaying ? '⏸' : '▶' }}
            </button>
            <!-- 下一首 -->
            <button class="ctrl-btn" @click="nextSong" title="下一首">⏭</button>
            <div class="volume-wrap">
              <span class="vol-icon">🔊</span>
              <input
                type="range"
                class="volume-slider"
                min="0"
                max="1"
                step="0.05"
                :value="volume"
                @input="setVolume"
              />
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- 隐藏的 audio 元素 -->
    <audio
      ref="audioRef"
      :src="currentSong.src"
      :loop="loopMode === 'single'"
      @timeupdate="onTimeUpdate"
      @loadedmetadata="onLoaded"
      @ended="onEnded"
    ></audio>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  theme: {
    type: String,
    default: 'ink-pink'
  }
})

/* ===== 歌曲列表 ===== */
const songList = [
  { name: '周深 - 若梦', src: '/music/周深 - 若梦.mp3' },
  { name: '剪', src: '/music/剪.mp3' },
  { name: 'DM_001', src: '/music/DM_20260522162704_001.mp3' },
  { name: 'DM_002', src: '/music/DM_20260522162929_001.mp3' }
]

const currentIndex = ref(0)
const currentSong = computed(() => songList[currentIndex.value])

/* ===== 循环模式：off / list / single ===== */
const loopMode = ref('list') // 'off' | 'list' | 'single'

const loopLabel = computed(() => {
  switch (loopMode.value) {
    case 'off': return '不循环'
    case 'list': return '列表循环'
    case 'single': return '单曲循环'
  }
})

const loopIcon = computed(() => {
  switch (loopMode.value) {
    case 'off': return '➡'
    case 'list': return '🔁'
    case 'single': return '🔂'
  }
})

function toggleLoopMode() {
  if (loopMode.value === 'off') loopMode.value = 'list'
  else if (loopMode.value === 'list') loopMode.value = 'single'
  else loopMode.value = 'off'
}

function nextSong() {
  if (currentIndex.value < songList.length - 1) {
    currentIndex.value++
  } else {
    if (loopMode.value === 'list') {
      currentIndex.value = 0
    } else {
      return // 不循环模式，到最后一首就不动了
    }
  }
  restartPlayback()
}

function prevSong() {
  if (currentIndex.value > 0) {
    currentIndex.value--
  } else {
    if (loopMode.value === 'list') {
      currentIndex.value = songList.length - 1
    } else {
      return
    }
  }
  restartPlayback()
}

function restartPlayback() {
  const audio = audioRef.value
  if (!audio) return
  audio.currentTime = 0
  currentTime.value = 0
  if (isPlaying.value) {
    audio.play().catch(() => {})
  }
}

const audioRef = ref(null)
const progressBar = ref(null)
const floatRef = ref(null)
const isPlaying = ref(false)
const showControls = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const volume = ref(0.5)
const isDragging = ref(false)
const isMoving = ref(false)
const hoverTimer = ref(null)
const wasDragged = ref(false)
const dragStartPos = ref({ x: 0, y: 0 })
const isMobile = ref(window.innerWidth < 768)
const panelDirection = ref('panel-right')
// 悬浮窗位置（默认右下角，移动端避开底部导航栏）
const posX = ref(window.innerWidth - 80)
const posY = ref(window.innerHeight - (window.innerWidth < 768 ? 220 : 180))
// 拖拽偏移
const offsetX = ref(0)
const offsetY = ref(0)

const progressPercent = computed(() => {
  if (duration.value === 0) return 0
  return (currentTime.value / duration.value) * 100
})

/* ===== 主题配色 ===== */
const themeColors = {
  'ink-pink': {
    disc: 'radial-gradient(circle at 50% 50%, #fffafa 0%, #fffafa 22%, #1a1a1a 24%, #111 60%, #0a0a0a 100%)',
    border: '#f0c0d0',
    label: '#fffafa',
    glow: 'rgba(255,255,255,0.15)',
    progress: 'linear-gradient(90deg, #f0c0d0, #ffd0e0)'
  },
  'blue-white': {
    disc: 'radial-gradient(circle at 50% 50%, #b2ebf2 0%, #b2ebf2 22%, #1a1a1a 24%, #111 60%, #0a0a0a 100%)',
    border: '#80c8d8',
    label: '#d6ecf0',
    glow: 'rgba(214,236,240,0.2)',
    progress: 'linear-gradient(90deg, #80c8d8, #d6ecf0)'
  },
  'dark-ink': {
    disc: 'radial-gradient(circle at 50% 50%, #a5d6a7 0%, #a5d6a7 22%, #1a1a1a 24%, #111 60%, #0a0a0a 100%)',
    border: '#6a9a6a',
    label: '#a5d6a7',
    glow: 'rgba(165,214,167,0.2)',
    progress: 'linear-gradient(90deg, #6a9a6a, #a5d6a7)'
  },
  'gold-black': {
    disc: 'radial-gradient(circle at 50% 50%, #D32F2F 0%, #D32F2F 22%, #000 24%, #000 100%)',
    border: '#D32F2F',
    label: '#D32F2F',
    glow: 'rgba(211,47,47,0.25)',
    progress: '#D32F2F'
  }
}

const currentColors = computed(() => {
  return themeColors[props.theme] || themeColors['ink-pink']
})

function togglePlay() {
  const audio = audioRef.value
  if (!audio) return
  if (isPlaying.value) {
    audio.pause()
    isPlaying.value = false
    localStorage.setItem('music-playing', 'false')
  } else {
    audio.play().then(() => {
      isPlaying.value = true
      localStorage.setItem('music-playing', 'true')
    }).catch(() => {})
  }
}

function stopMusic() {
  const audio = audioRef.value
  if (!audio) return
  audio.pause()
  audio.currentTime = 0
  currentTime.value = 0
  isPlaying.value = false
  localStorage.setItem('music-playing', 'false')
}

function onRecordClick() {
  // 如果刚刚拖动过唱片，忽略点击事件
  if (wasDragged.value) {
    wasDragged.value = false
    return
  }
  // 移动端：点击唱片只切换面板，不切换播放状态
  if (isMobile.value) {
    showControls.value = !showControls.value
    if (showControls.value) {
      updatePanelDirection()
      constrainPosition()
    }
    return
  }
  togglePlay()
  // 点击唱片切换面板显示状态
  showControls.value = !showControls.value
  if (showControls.value) {
    // 面板展开后，计算最佳展开方向
    updatePanelDirection()
    // 确保组件不超出屏幕边界
    constrainPosition()
  }
}

function onTimeUpdate() {
  if (isDragging.value) return
  const audio = audioRef.value
  if (audio) {
    currentTime.value = audio.currentTime
  }
}

function onLoaded() {
  const audio = audioRef.value
  if (audio) {
    duration.value = audio.duration
  }
}

function onEnded() {
  if (loopMode.value === 'single') {
    // 单曲循环由 audio.loop 处理，不会触发 ended
    return
  }
  if (loopMode.value === 'list') {
    nextSong()
  } else {
    // 不循环模式
    isPlaying.value = false
  }
}

function setVolume(e) {
  volume.value = parseFloat(e.target.value)
  const audio = audioRef.value
  if (audio) {
    audio.volume = volume.value
  }
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '00:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/* ===== 进度条拖拽 ===== */
function startDrag(e) {
  isDragging.value = true
  updateProgress(e)
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

function onDrag(e) {
  updateProgress(e)
}

function stopDrag() {
  isDragging.value = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
}

function updateProgress(e) {
  const bar = progressBar.value
  if (!bar) return
  const rect = bar.getBoundingClientRect()
  let pct = (e.clientX - rect.left) / rect.width
  pct = Math.max(0, Math.min(1, pct))
  const audio = audioRef.value
  if (audio && duration.value > 0) {
    audio.currentTime = pct * duration.value
    currentTime.value = audio.currentTime
  }
}

/* ===== 悬浮窗拖拽移动（鼠标） ===== */
function startMoveDrag(e) {
  if (e.button !== 0) return
  e.preventDefault()
  isMoving.value = true
  wasDragged.value = false
  dragStartPos.value = { x: e.clientX, y: e.clientY }
  offsetX.value = e.clientX - posX.value
  offsetY.value = e.clientY - posY.value
  document.addEventListener('mousemove', onMoveDrag)
  document.addEventListener('mouseup', stopMoveDrag)
}

/* ===== 悬浮窗拖拽移动（触屏） ===== */
function startTouchMove(e) {
  const touch = e.touches[0]
  if (!touch) return
  isMoving.value = true
  wasDragged.value = false
  dragStartPos.value = { x: touch.clientX, y: touch.clientY }
  offsetX.value = touch.clientX - posX.value
  offsetY.value = touch.clientY - posY.value
  document.addEventListener('touchmove', onTouchMove, { passive: false })
  document.addEventListener('touchend', stopTouchMove)
}

function onMoveDrag(e) {
  doMove(e.clientX, e.clientY)
}

function onTouchMove(e) {
  e.preventDefault()
  const touch = e.touches[0]
  if (!touch) return
  doMove(touch.clientX, touch.clientY)
}

function doMove(cx, cy) {
  let newX = cx - offsetX.value
  let newY = cy - offsetY.value
  // 边界约束，防止拖出屏幕
  const el = floatRef.value
  if (el) {
    const w = el.offsetWidth
    const h = el.offsetHeight
    newX = Math.max(0, Math.min(window.innerWidth - w, newX))
    newY = Math.max(0, Math.min(window.innerHeight - h, newY))
  }
  posX.value = newX
  posY.value = newY
  // 判断是否真的发生了拖动（移动超过 5px）
  const dx = cx - dragStartPos.value.x
  const dy = cy - dragStartPos.value.y
  if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
    wasDragged.value = true
  }
}

function stopMoveDrag() {
  isMoving.value = false
  document.removeEventListener('mousemove', onMoveDrag)
  document.removeEventListener('mouseup', stopMoveDrag)
}

function stopTouchMove() {
  isMoving.value = false
  document.removeEventListener('touchmove', onTouchMove)
  document.removeEventListener('touchend', stopTouchMove)
}

/* ===== 移动端点击检测（区分点击和拖拽） ===== */
function onTouchEnd(e) {
  // 如果拖拽过，不触发点击
  if (wasDragged.value) {
    wasDragged.value = false
    return
  }
  onRecordClick()
}

/* ===== 进度条拖拽（触屏） ===== */
function startTouchDrag(e) {
  isDragging.value = true
  updateProgressFromTouch(e)
  document.addEventListener('touchmove', onTouchDrag, { passive: false })
  document.addEventListener('touchend', stopTouchDrag)
}

function onTouchDrag(e) {
  e.preventDefault()
  updateProgressFromTouch(e)
}

function stopTouchDrag() {
  isDragging.value = false
  document.removeEventListener('touchmove', onTouchDrag)
  document.removeEventListener('touchend', stopTouchDrag)
}

function updateProgressFromTouch(e) {
  const touch = e.touches[0]
  if (!touch) return
  const bar = progressBar.value
  if (!bar) return
  const rect = bar.getBoundingClientRect()
  let pct = (touch.clientX - rect.left) / rect.width
  pct = Math.max(0, Math.min(1, pct))
  const audio = audioRef.value
  if (audio && duration.value > 0) {
    audio.currentTime = pct * duration.value
    currentTime.value = audio.currentTime
  }
}

/* ===== 面板显示/隐藏控制 ===== */
function onPanelEnter() {
  // 鼠标进入面板区域时取消隐藏定时器
  if (hoverTimer.value) {
    clearTimeout(hoverTimer.value)
    hoverTimer.value = null
  }
}

function onPanelLeave() {
  // 移动端不自动隐藏面板
  if (isMobile.value) return
  // 鼠标离开时延迟隐藏面板
  hoverTimer.value = setTimeout(() => {
    showControls.value = false
  }, 500)
}

onMounted(() => {
  const audio = audioRef.value
  if (audio) {
    audio.volume = volume.value
  }
  // 初始化位置在右下角
  isMobile.value = window.innerWidth < 768
  posX.value = window.innerWidth - 80
  posY.value = window.innerHeight - (isMobile.value ? 220 : 180)

  // 监听窗口大小变化
  window.addEventListener('resize', onResize)

  // ===== 不再自动播放音乐，用户需手动点击播放 =====
})

onUnmounted(() => {
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('mousemove', onMoveDrag)
  document.removeEventListener('mouseup', stopMoveDrag)
  document.removeEventListener('touchmove', onTouchDrag)
  document.removeEventListener('touchend', stopTouchDrag)
  document.removeEventListener('touchmove', onTouchMove)
  document.removeEventListener('touchend', stopTouchMove)
  window.removeEventListener('resize', onResize)
})

function updatePanelDirection() {
  const el = floatRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const panelWidth = 220
  const panelHeight = 120
  const gap = 10
  const margin = 10

  const spaceRight = window.innerWidth - rect.right - margin
  const spaceLeft = rect.left - margin
  const spaceBelow = window.innerHeight - rect.bottom - margin
  const spaceAbove = rect.top - margin

  if (spaceRight >= panelWidth + gap) {
    panelDirection.value = 'panel-right'
  } else if (spaceLeft >= panelWidth + gap) {
    panelDirection.value = 'panel-left'
  } else if (spaceBelow >= panelHeight + gap) {
    panelDirection.value = 'panel-below'
  } else if (spaceAbove >= panelHeight + gap) {
    panelDirection.value = 'panel-above'
  } else {
    panelDirection.value = 'panel-right'
  }
}

function constrainPosition() {
  const el = floatRef.value
  if (!el) return
  const w = el.offsetWidth
  const h = el.offsetHeight
  if (posX.value + w > window.innerWidth) {
    posX.value = Math.max(0, window.innerWidth - w - 10)
  }
  if (posY.value + h > window.innerHeight) {
    posY.value = Math.max(0, window.innerHeight - h - 10)
  }
  posX.value = Math.max(0, posX.value)
  posY.value = Math.max(0, posY.value)
}

function onResize() {
  isMobile.value = window.innerWidth < 768
  if (showControls.value) {
    updatePanelDirection()
  }
  constrainPosition()
}
</script>

<style scoped>
.music-player-float {
  position: fixed;
  z-index: 9999;
  touch-action: none;
}
.player-inner {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

/* ===== 唱片 ===== */
.record-wrapper {
  position: relative;
  width: 56px;
  height: 56px;
  cursor: grab;
  filter: drop-shadow(0 6px 16px rgba(0,0,0,0.35));
  transition: filter 0.3s, transform 0.2s;
  user-select: none;
  -webkit-user-select: none;
}
.record-wrapper:active {
  cursor: grabbing;
}
.record-wrapper:hover {
  filter: drop-shadow(0 8px 24px rgba(0,0,0,0.45));
  transform: scale(1.05);
}

.record-disc {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: conic-gradient(
    #111 0deg, #222 30deg, #1a1a1a 60deg,
    #222 90deg, #111 120deg, #1a1a1a 150deg,
    #222 180deg, #111 210deg, #1a1a1a 240deg,
    #222 270deg, #111 300deg, #1a1a1a 330deg,
    #111 360deg
  );
  border: 2.5px solid #666;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: box-shadow 0.3s, border-color 0.3s;
  overflow: hidden;
}
/* 唱片表面光泽 - 静态高光 */
.record-disc::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: linear-gradient(
    135deg,
    rgba(255,255,255,0.08) 0%,
    rgba(255,255,255,0.03) 30%,
    transparent 50%,
    rgba(255,255,255,0.02) 70%,
    rgba(255,255,255,0.06) 100%
  );
  z-index: 2;
  pointer-events: none;
}

/* 唱片旋转光影扫过效果 - 播放时动态光影 */
.record-disc.playing::after {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  background: conic-gradient(
    transparent 0deg,
    rgba(255,255,255,0.02) 60deg,
    rgba(255,255,255,0.06) 90deg,
    rgba(255,255,255,0.02) 120deg,
    transparent 180deg,
    transparent 360deg
  );
  z-index: 3;
  pointer-events: none;
  animation: light-sweep 2.5s linear infinite;
  mix-blend-mode: overlay;
}

@keyframes light-sweep {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* 唱片边缘发光环 - 播放时 */
.record-disc.playing {
  border-color: rgba(255,255,255,0.15);
  box-shadow:
    0 0 8px rgba(255,255,255,0.05),
    inset 0 0 8px rgba(255,255,255,0.02);
}
/* 唱片纹路 - 多圈同心圆 */
.record-disc::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    repeating-radial-gradient(
      circle at 50% 50%,
      transparent 0px,
      transparent 2px,
      rgba(255,255,255,0.015) 2px,
      rgba(255,255,255,0.015) 3px,
      transparent 3px,
      transparent 5px
    );
  z-index: 1;
  pointer-events: none;
}

/* 额外纹路环 */
.record-disc .groove-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.04);
  pointer-events: none;
  z-index: 1;
}
.record-disc .groove-ring:nth-child(1) { inset: 8px; }
.record-disc .groove-ring:nth-child(2) { inset: 14px; }
.record-disc .groove-ring:nth-child(3) { inset: 20px; }

.record-disc.playing {
  animation: spin 2.5s linear infinite;
}
.record-disc.paused {
  animation: none;
  box-shadow: 0 0 10px rgba(0,0,0,0.2);
  border-color: #666;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* 唱片中心标签 */
.record-label {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #ff6b6b, #c0392b);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 4;
  border: 1.5px solid rgba(255,255,255,0.2);
  box-shadow:
    inset 0 1px 3px rgba(255,255,255,0.25),
    0 0 6px rgba(0,0,0,0.3);
  position: relative;
}

.record-disc.playing .record-label {
  box-shadow:
    inset 0 1px 3px rgba(255,255,255,0.25),
    0 0 6px rgba(0,0,0,0.3),
    0 0 10px rgba(255, 107, 107, 0.15);
}
.label-text {
  font-size: 10px;
  line-height: 1;
  position: absolute;
  opacity: 0;
}

/* ===== 唱针 ===== */
.tonearm {
  position: absolute;
  top: -10px;
  right: -10px;
  width: 36px;
  height: 36px;
  pointer-events: none;
  transition: transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: 4px 4px;
  transform: rotate(-35deg);
  z-index: 5;
}
.tonearm.active {
  transform: rotate(5deg);
}

.tonearm-base {
  position: absolute;
  top: 0;
  left: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #c0c0c0, #666);
  border: 1px solid #888;
  box-shadow:
    0 1px 3px rgba(0,0,0,0.4),
    inset 0 1px 1px rgba(255,255,255,0.3);
}

.tonearm-arm {
  position: absolute;
  top: 3px;
  left: 6px;
  width: 26px;
  height: 2.5px;
  background: linear-gradient(to right, #999, #bbb, #888);
  border-radius: 1px;
  transform-origin: 0 50%;
  transform: rotate(18deg);
  box-shadow: 0 1px 2px rgba(0,0,0,0.2);
}

.tonearm-head {
  position: absolute;
  right: -3px;
  top: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #ddd, #777);
  border: 1px solid #999;
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}
.tonearm-head::after {
  content: '';
  position: absolute;
  bottom: -4px;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 4px;
  background: linear-gradient(to bottom, #888, #444);
  border-radius: 0 0 1px 1px;
}

/* ===== 控制面板 ===== */
.control-panel {
  position: absolute;
  background: rgba(18, 18, 28, 0.88);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px;
  padding: 12px 16px;
  width: 260px;
  box-shadow:
    0 8px 32px rgba(0,0,0,0.5),
    inset 0 1px 0 rgba(255,255,255,0.05);
  top: 50%;
  left: calc(100% + 10px);
  transform: translateY(-50%);
  z-index: 10;
}

.control-panel.panel-below {
  top: calc(100% + 8px);
  left: auto;
  right: 0;
  transform: none;
}

.control-panel.panel-above {
  bottom: calc(100% + 8px);
  top: auto;
  left: auto;
  right: 0;
  transform: none;
}

.control-panel.panel-left {
  left: auto;
  right: calc(100% + 10px);
  top: 50%;
  transform: translateY(-50%);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.song-title {
  font-size: 12px;
  color: #e8e0d0;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: 0.3px;
  max-width: 140px;
}
.time-display {
  font-size: 10px;
  color: rgba(255,255,255,0.45);
  font-family: 'SF Mono', 'Cascadia Code', monospace;
  letter-spacing: 0.5px;
}

/* ===== 进度条 ===== */
.progress-bar {
  cursor: pointer;
  padding: 8px 0;
  user-select: none;
}
.progress-track {
  position: relative;
  height: 4px;
  background: rgba(255,255,255,0.08);
  border-radius: 3px;
  overflow: visible;
  transition: height 0.15s;
}
.progress-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  border-radius: 3px;
  transition: width 0.1s linear;
}
.progress-thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  transform: translate(-50%, -50%) scale(0);
  box-shadow: 0 2px 6px rgba(0,0,0,0.4);
  opacity: 0;
  transition: opacity 0.2s, transform 0.2s, background 0.3s;
}
.progress-bar:hover .progress-thumb {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
}
.progress-bar:hover .progress-track { height: 6px; }
.progress-bar:hover .progress-fill { height: 6px; }

/* ===== 底部控制 ===== */
.panel-footer {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
}
.ctrl-btn {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.08);
  color: #e8e0d0;
  font-size: 13px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 6px;
  transition: background 0.2s, transform 0.15s, border-color 0.2s;
  line-height: 1;
}
.ctrl-btn:hover {
  background: rgba(255,255,255,0.12);
  border-color: rgba(255,255,255,0.15);
  transform: scale(1.08);
}
.ctrl-btn:active {
  transform: scale(0.95);
}

.volume-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  justify-content: flex-end;
}
.vol-icon {
  font-size: 11px;
  color: rgba(255,255,255,0.4);
}
.volume-slider {
  width: 60px;
  height: 3px;
  -webkit-appearance: none;
  appearance: none;
  background: rgba(255,255,255,0.1);
  border-radius: 3px;
  outline: none;
  cursor: pointer;
  transition: background 0.2s;
}
.volume-slider:hover {
  background: rgba(255,255,255,0.15);
}
.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e8e0d0;
  cursor: pointer;
  border: none;
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
  transition: transform 0.15s, background 0.2s;
}
.volume-slider::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}
.volume-slider::-moz-range-thumb {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e8e0d0;
  cursor: pointer;
  border: none;
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}

/* ===== 滑入动画 ===== */
.slide-up-enter-active {
  animation: slideUp 0.25s ease-out;
}
.slide-up-leave-active {
  animation: slideUp 0.2s ease-in reverse;
}
@keyframes slideUp {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* 移动端适配 */
@media (max-width: 767px) {
  .music-player-float.is-mobile .record-wrapper {
    width: 52px;
    height: 52px;
  }
  .music-player-float.is-mobile .record-disc {
    width: 52px;
    height: 52px;
    border-width: 2.5px;
  }
  .music-player-float.is-mobile .record-disc::before {
    inset: 3px;
  }
  .music-player-float.is-mobile .record-disc::after {
    inset: 9px;
  }
  .music-player-float.is-mobile .record-label {
    width: 20px;
    height: 20px;
  }
  .music-player-float.is-mobile .label-text {
    font-size: 10px;
  }
  .music-player-float.is-mobile .tonearm {
    width: 26px;
    height: 26px;
    top: -7px;
    right: -7px;
  }
  .music-player-float.is-mobile .control-panel {
    width: 220px;
    padding: 10px 12px;
  }
  .music-player-float.is-mobile .player-inner {
    align-items: flex-end;
  }
  .music-player-float.is-mobile .progress-bar {
    padding: 10px 0;
  }
  .music-player-float.is-mobile .progress-track {
    height: 6px;
  }
  .music-player-float.is-mobile .progress-fill {
    height: 6px;
  }
  .music-player-float.is-mobile .progress-thumb {
    width: 14px;
    height: 14px;
    opacity: 1;
  }
  .music-player-float.is-mobile .volume-slider {
    width: 50px;
    height: 4px;
  }
  .music-player-float.is-mobile .volume-slider::-webkit-slider-thumb {
    width: 14px;
    height: 14px;
  }
  .music-player-float.is-mobile .volume-slider::-moz-range-thumb {
    width: 14px;
    height: 14px;
  }
  .music-player-float.is-mobile .ctrl-btn {
    font-size: 16px;
    padding: 4px 6px;
  }
  .music-player-float.is-mobile .vol-icon {
    font-size: 13px;
  }
}

/* 小屏手机适配 */
@media (max-width: 480px) {
  .music-player-float.is-mobile .record-wrapper {
    width: 48px;
    height: 48px;
  }
  .music-player-float.is-mobile .record-disc {
    width: 48px;
    height: 48px;
  }
  .music-player-float.is-mobile .record-label {
    width: 18px;
    height: 18px;
  }
  .music-player-float.is-mobile .tonearm {
    width: 24px;
    height: 24px;
    top: -6px;
    right: -6px;
  }
  .music-player-float.is-mobile .control-panel {
    width: 200px;
    padding: 8px 10px;
  }
}
</style>
