<template>
  <span class="cultivation-level" :class="[levelClass, sizeClass]" :title="tooltip">
    <span class="cl-badge">
      <span class="cl-emoji">{{ emoji }}</span>
      <span class="cl-ink">{{ icon }}</span>
    </span>
    <span class="cl-title">{{ title }}</span>
    <span v-if="showBar && level > 0" class="cl-exp-bar">
      <span class="cl-exp-fill" :style="{ width: progress + '%' }"></span>
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  cultivation: {
    type: Object,
    default: () => ({ level: 0, title: '凡人', emoji: '🧑', progress: 0, questionsAnswered: 0 })
  },
  size: {
    type: String,
    default: 'small'
  },
  showBar: {
    type: Boolean,
    default: false
  }
})

const title = computed(() => props.cultivation?.title || '凡人')
const level = computed(() => props.cultivation?.level || 0)
const progress = computed(() => props.cultivation?.progress || 0)
const questionsAnswered = computed(() => props.cultivation?.questionsAnswered || 0)
const emoji = computed(() => props.cultivation?.emoji || '🧑')

const tooltip = computed(() => {
  const lv = level.value
  const answered = questionsAnswered.value
  if (lv <= 0) return `凡人 · 已刷 ${answered} 题 · 刷100题突破练气`
  const answeredInLevel = props.cultivation?.answeredInLevel || 0
  return `${title.value} · Lv.${lv} · 已刷 ${answered} 题 · 还需 ${100 - answeredInLevel} 题升级`
})

const sizeClass = computed(() => `cl-size-${props.size}`)

const icon = computed(() => {
  const lv = level.value
  if (lv <= 0) return '凡'
  if (lv <= 3) return '气'
  if (lv <= 6) return '基'
  if (lv <= 9) return '丹'
  if (lv <= 12) return '婴'
  if (lv <= 15) return '神'
  if (lv <= 18) return '虚'
  if (lv <= 21) return '合'
  if (lv <= 24) return '乘'
  if (lv <= 27) return '劫'
  if (lv <= 30) return '仙'
  if (lv <= 33) return '金'
  return '尊'
})

const levelClass = computed(() => {
  const lv = level.value
  if (lv <= 0) return 'cl-mortal'
  if (lv <= 3) return 'cl-lianqi'
  if (lv <= 6) return 'cl-zhuji'
  if (lv <= 9) return 'cl-jindan'
  if (lv <= 12) return 'cl-yuanying'
  if (lv <= 15) return 'cl-huaschen'
  if (lv <= 18) return 'cl-lianxu'
  if (lv <= 21) return 'cl-heti'
  if (lv <= 24) return 'cl-dacheng'
  if (lv <= 27) return 'cl-dujie'
  if (lv <= 30) return 'cl-zhenxian'
  if (lv <= 33) return 'cl-jinxian'
  return 'cl-daluo'
})
</script>

<style scoped>
.cultivation-level {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
  border-radius: 4px;
  padding: 1px 6px 1px 2px;
  font-weight: 500;
  cursor: default;
  transition: all 0.25s ease;
  line-height: 1.4;
  position: relative;
  overflow: hidden;
}

/* 水墨晕染背景 - 每个境界不同颜色 */
.cultivation-level::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.35;
  border-radius: 4px;
}

.cultivation-level:hover {
  transform: translateY(-1px);
}

/* 水墨印章 - 图标 */
.cl-badge {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 22px;
  border-radius: 3px;
  flex-shrink: 0;
  position: relative;
  z-index: 1;
  gap: 0;
}

/* 印章中的 emoji 标识 */
.cl-emoji {
  font-size: 10px;
  line-height: 1;
  margin-top: -1px;
}

/* 印章中的文字 - 毛笔字体感 */
.cl-ink {
  font-size: 9px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: 0;
  opacity: 0.9;
  text-shadow: 0 0 2px currentColor;
  margin-top: -1px;
}

.cl-title {
  line-height: 1;
  position: relative;
  z-index: 1;
}

/* 尺寸 */
.cl-size-small { padding: 1px 5px 1px 2px; }
.cl-size-small .cl-badge { width: 16px; height: 20px; }
.cl-size-small .cl-emoji { font-size: 9px; }
.cl-size-small .cl-ink { font-size: 8px; }
.cl-size-small .cl-title { font-size: 11px; }

.cl-size-medium { padding: 2px 8px 2px 3px; }
.cl-size-medium .cl-badge { width: 20px; height: 24px; }
.cl-size-medium .cl-emoji { font-size: 11px; }
.cl-size-medium .cl-ink { font-size: 10px; }
.cl-size-medium .cl-title { font-size: 13px; }

.cl-size-large { padding: 3px 10px 3px 4px; }
.cl-size-large .cl-badge { width: 24px; height: 28px; }
.cl-size-large .cl-emoji { font-size: 13px; }
.cl-size-large .cl-ink { font-size: 12px; }
.cl-size-large .cl-title { font-size: 14px; }

/* 经验条 - 水墨风格 */
.cl-exp-bar {
  display: inline-block;
  width: 50px;
  height: 4px;
  background: rgba(0,0,0,0.06);
  border-radius: 2px;
  overflow: hidden;
  margin-left: 2px;
  vertical-align: middle;
  position: relative;
  z-index: 1;
}
.cl-exp-fill {
  display: block;
  height: 100%;
  border-radius: 2px;
  opacity: 0.65;
  transition: width 0.4s ease;
}

/* ===== 各境界 - 水墨粉墨配色 ===== */

/* 凡人 - 淡墨 */
.cl-mortal {
  background: #f7f5f3;
  color: #999;
}
.cl-mortal::before { background: #e8e4e0; }
.cl-mortal .cl-badge { background: #e0dcd8; }
.cl-mortal .cl-ink { color: #bbb; }
.cl-mortal .cl-exp-fill { background: #ccc; }

/* 练气 - 粉墨初绽 */
.cl-lianqi {
  background: #fdf2f8;
  color: #d63384;
}
.cl-lianqi::before { background: #fce4ec; }
.cl-lianqi .cl-badge { background: #f8bbd0; }
.cl-lianqi .cl-ink { color: #c2185b; }
.cl-lianqi .cl-exp-fill { background: #e84393; }

/* 筑基 - 墨粉交融 */
.cl-zhuji {
  background: #faf0f5;
  color: #b84a7a;
}
.cl-zhuji::before { background: #f0dce8; }
.cl-zhuji .cl-badge { background: #e0b8d0; }
.cl-zhuji .cl-ink { color: #a03a6a; }
.cl-zhuji .cl-exp-fill { background: #c85a9a; }

/* 金丹 - 墨赤金 */
.cl-jindan {
  background: #faf3e8;
  color: #b85a2a;
}
.cl-jindan::before { background: #f0e0c8; }
.cl-jindan .cl-badge { background: #e0c8a0; }
.cl-jindan .cl-ink { color: #a04a1a; }
.cl-jindan .cl-exp-fill { background: #d08040; }

/* 元婴 - 墨紫 */
.cl-yuanying {
  background: #f3eef5;
  color: #6a359c;
}
.cl-yuanying::before { background: #ddd0e8; }
.cl-yuanying .cl-badge { background: #c8b0d8; }
.cl-yuanying .cl-ink { color: #5a288a; }
.cl-yuanying .cl-exp-fill { background: #8e5abe; }

/* 化神 - 墨青 */
.cl-huaschen {
  background: #eaf0f5;
  color: #2a5a7a;
}
.cl-huaschen::before { background: #c8d8e8; }
.cl-huaschen .cl-badge { background: #a0bcd8; }
.cl-huaschen .cl-ink { color: #1a4a6a; }
.cl-huaschen .cl-exp-fill { background: #4a7aaa; }

/* 炼虚 - 墨暮 */
.cl-lianxu {
  background: #eeeaf5;
  color: #4a2a7a;
}
.cl-lianxu::before { background: #d4c8e4; }
.cl-lianxu .cl-badge { background: #b8a8d0; }
.cl-lianxu .cl-ink { color: #3a1e68; }
.cl-lianxu .cl-exp-fill { background: #6a4a9e; }

/* 合体 - 墨浪 */
.cl-heti {
  background: #e8f2f2;
  color: #1a5a5a;
}
.cl-heti::before { background: #c0dcdc; }
.cl-heti .cl-badge { background: #98c4c4; }
.cl-heti .cl-ink { color: #0e4a4a; }
.cl-heti .cl-exp-fill { background: #3a8a8a; }

/* 大乘 - 墨霞 */
.cl-dacheng {
  background: #f7ede8;
  color: #8a3a1a;
}
.cl-dacheng::before { background: #e8d0c0; }
.cl-dacheng .cl-badge { background: #d4b098; }
.cl-dacheng .cl-ink { color: #782e0e; }
.cl-dacheng .cl-exp-fill { background: #b05a3a; }

/* 渡劫 - 墨雷 */
.cl-dujie {
  background: #f7e8ea;
  color: #9a2a4a;
}
.cl-dujie::before { background: #e8c8d0; }
.cl-dujie .cl-badge { background: #d4a0b0; }
.cl-dujie .cl-ink { color: #881e3a; }
.cl-dujie .cl-exp-fill { background: #b84a6a; }

/* 真仙 - 墨月 */
.cl-zhenxian {
  background: #eef0f2;
  color: #3a4a5a;
}
.cl-zhenxian::before { background: #d0d8e0; }
.cl-zhenxian .cl-badge { background: #b0bcc8; }
.cl-zhenxian .cl-ink { color: #2a3a4a; }
.cl-zhenxian .cl-exp-fill { background: #5a6a7a; }

/* 金仙 - 墨金 */
.cl-jinxian {
  background: #f8f0e0;
  color: #8a5a0e;
}
.cl-jinxian::before { background: #ecdcb0; }
.cl-jinxian .cl-badge { background: #dcc080; }
.cl-jinxian .cl-ink { color: #7a4a08; }
.cl-jinxian .cl-exp-fill { background: #c89a2a; }

/* 大罗金仙 - 墨宸 */
.cl-daluo {
  background: #f0eaf5;
  color: #5a1a8a;
}
.cl-daluo::before { background: #dcc8ec; }
.cl-daluo .cl-badge { background: #c0a0d8; }
.cl-daluo .cl-ink { color: #4a0e78; }
.cl-daluo .cl-exp-fill { background: #7a3aba; }
</style>
