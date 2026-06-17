/**
 * 修仙者等级系统
 * 
 * 境界划分（共36级 + 凡人）：
 *   练气(1-3) → 筑基(4-6) → 金丹(7-9) → 元婴(10-12) → 化神(13-15)
 *   → 炼虚(16-18) → 合体(19-21) → 大乘(22-24) → 渡劫(25-27)
 *   → 真仙(28-30) → 金仙(31-33) → 大罗金仙(34-36)
 * 
 * 每个境界分三期：前期(1)、中期(2)、后期(3)
 * 
 * 升级规则：
 *   每道题 = 0.01 经验值
 *   每层（小级）需要 100 道题 = 1.0 经验值
 *   练气前期(1级) → 练气中期(2级)：100题
 *   练气中期(2级) → 练气后期(3级)：100题
 *   练气后期(3级) → 筑基前期(4级)：100题
 *   以此类推...
 */

// 境界名称（共12个境界）
const REALMS = [
  { name: '练气', emoji: '💨' },
  { name: '筑基', emoji: '⛰️' },
  { name: '金丹', emoji: '🟡' },
  { name: '元婴', emoji: '💫' },
  { name: '化神', emoji: '🕊️' },
  { name: '炼虚', emoji: '🌀' },
  { name: '合体', emoji: '♾️' },
  { name: '大乘', emoji: '☸️' },
  { name: '渡劫', emoji: '🌩️' },
  { name: '真仙', emoji: '✨' },
  { name: '金仙', emoji: '👼' },
  { name: '大罗金仙', emoji: '🐉' }
]

// 阶段名称
const STAGES = ['前期', '中期', '后期']

// 每层（小级）所需答题数量
const QUESTIONS_PER_LEVEL = 100

/**
 * 根据答题数量计算等级
 * @param {number} questionsAnswered - 累计答题数量
 * @returns {{ level: number, title: string, emoji: string, stage: string, questionsForNext: number, progress: number, questionsAnswered: number, totalQuestions: number }}
 */
function calculateCultivation(questionsAnswered) {
  const total = questionsAnswered || 0

  // 计算当前等级（每100题升1级）
  // level 0 = 凡人（0题）
  // level 1 = 练气前期（1-100题）
  // level 2 = 练气中期（101-200题）
  // ...
  const level = Math.min(36, Math.floor(total / QUESTIONS_PER_LEVEL))

  // 获取当前等级的详细信息
  const info = getLevelInfo(level)

  // 计算在当前等级内的进度
  // 当前等级起始题数
  const currentLevelStart = level * QUESTIONS_PER_LEVEL
  // 当前等级已答题数（在本等级内的）
  const answeredInLevel = total - currentLevelStart
  // 进度百分比
  const progress = level >= 36 ? 100 : Math.min(100, Math.round((answeredInLevel / QUESTIONS_PER_LEVEL) * 100))

  // 当前等级已获得的经验值（0.00 ~ 1.00）
  const exp = level >= 36 ? 1.0 : Math.min(1.0, answeredInLevel / QUESTIONS_PER_LEVEL)

  return {
    level,
    title: info.title,
    emoji: info.emoji,
    stage: info.stage,
    questionsAnswered: total,
    questionsForNext: QUESTIONS_PER_LEVEL,
    answeredInLevel,
    exp,
    progress
  }
}

/**
 * 获取等级对应的称号信息
 */
function getLevelInfo(level) {
  if (level <= 0) {
    return { title: '凡人', emoji: '🧑', stage: '' }
  }

  const realmIndex = Math.floor((level - 1) / 3)
  const stageIndex = (level - 1) % 3

  if (realmIndex >= REALMS.length) {
    // 超过36级，显示最高等级
    return { title: '大罗金仙', emoji: '🔱', stage: '后期' }
  }

  const realm = REALMS[realmIndex]
  const stage = STAGES[stageIndex]

  return {
    title: `${realm.name}${stage}`,
    emoji: realm.emoji,
    stage
  }
}

/**
 * 获取所有等级的完整列表（用于前端展示）
 */
function getAllLevels() {
  const levels = []
  // 凡人（0级）
  levels.push({
    level: 0,
    title: '凡人',
    emoji: '🧑',
    stage: '',
    requiredQuestions: 0
  })
  // 1-36级
  for (let i = 1; i <= 36; i++) {
    const info = getLevelInfo(i)
    levels.push({
      level: i,
      title: info.title,
      emoji: info.emoji,
      stage: info.stage,
      requiredQuestions: i * QUESTIONS_PER_LEVEL
    })
  }
  return levels
}

module.exports = {
  calculateCultivation,
  getLevelInfo,
  getAllLevels,
  REALMS,
  STAGES,
  QUESTIONS_PER_LEVEL
}
