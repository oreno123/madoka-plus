/**
 * 记忆内容分析器
 * 基于内容特征自动判定是否值得记忆
 */

export interface ContentAnalysisResult {
  score: number
  isWorthRemembering: boolean
  reasons: string[]
}

// 个人信息关键词
const PERSONAL_INFO_PATTERNS = [
  /我(\d+)岁/, /今年(\d+)岁/, /(\d+)年出生/,
  /我是(一名|个)?[\u4e00-\u9fa5]{2,6}(工程师|医生|教师|学生|程序员|开发|设计师|经理|总监)/,
  /我在[\u4e00-\u9fa5]{2,10}(公司|学校|单位|厂)/,
  /我住在|我家在|我来自/,
  /我叫|我的名字是/,
]

// 偏好关键词
const PREFERENCE_PATTERNS = [
  /我喜欢/, /我爱/, /我偏好/, /我倾向于/,
  /我不喜欢/, /我讨厌/, /我厌恶/, /我反感/,
  /我感兴趣/, /我热衷于/, /我痴迷于/,
]

// 重要事实关键词
const IMPORTANT_FACT_PATTERNS = [
  /我正在学习/, /我在学/, /我在做/, /我在研究/,
  /我的目标是/, /我想成为/, /我计划/, /我打算/,
  /我擅长/, /我的专长是/, /我的优势是/,
  /我不擅长/, /我的弱点是/, /我需要改进/,
  /我正在准备/, /我在备考/, /我在复习/,
]

// 寒暄/无意义内容模式（用于减分）
const TRIVIAL_PATTERNS = [
  /^你好[\s\S]{0,20}$/, /^在吗[\s\S]{0,10}$/, /^在不在/,
  /^谢谢[\s\S]{0,20}$/, /^好的[\s\S]{0,10}$/, /^知道了/,
  /^再见[\s\S]{0,10}$/, /^拜拜/, /^晚安/, /^早安/,
]

/**
 * 分析内容是否值得记忆
 * @param userContent 用户输入内容
 * @param assistantContent 助手回复内容
 * @returns 分析结果
 */
export function analyzeContentForMemory(
  userContent: string,
  assistantContent: string
): ContentAnalysisResult {
  const combinedContent = `${userContent} ${assistantContent}`
  let score = 0
  const reasons: string[] = []

  // 1. 检查个人信息 (+30分)
  let personalInfoCount = 0
  for (const pattern of PERSONAL_INFO_PATTERNS) {
    if (pattern.test(combinedContent)) {
      personalInfoCount++
    }
  }
  if (personalInfoCount > 0) {
    score += Math.min(30, personalInfoCount * 10)
    reasons.push('包含个人信息')
  }

  // 2. 检查偏好 (+20分)
  let preferenceCount = 0
  for (const pattern of PREFERENCE_PATTERNS) {
    if (pattern.test(combinedContent)) {
      preferenceCount++
    }
  }
  if (preferenceCount > 0) {
    score += Math.min(20, preferenceCount * 5)
    reasons.push('包含偏好信息')
  }

  // 3. 检查重要事实 (+25分)
  let importantFactCount = 0
  for (const pattern of IMPORTANT_FACT_PATTERNS) {
    if (pattern.test(combinedContent)) {
      importantFactCount++
    }
  }
  if (importantFactCount > 0) {
    score += Math.min(25, importantFactCount * 8)
    reasons.push('包含重要事实')
  }

  // 4. 内容长度评分 (+15分)
  const contentLength = combinedContent.length
  if (contentLength > 200) {
    score += 15
    reasons.push('内容详细')
  } else if (contentLength > 100) {
    score += 8
    reasons.push('内容较详细')
  }

  // 5. 问题深度评分 (+10分)
  const deepQuestionPatterns = [
    /为什么/, /怎么/, /如何/, /什么/, /怎样/,
    /区别/, /差异/, /比较/, /对比/,
    /建议/, /推荐/, /意见/,
  ]
  let deepQuestionCount = 0
  for (const pattern of deepQuestionPatterns) {
    if (pattern.test(userContent)) {
      deepQuestionCount++
    }
  }
  if (deepQuestionCount > 0) {
    score += Math.min(10, deepQuestionCount * 3)
    reasons.push('包含深度问题')
  }

  // 6. 寒暄内容减分 (-20分)
  for (const pattern of TRIVIAL_PATTERNS) {
    if (pattern.test(combinedContent)) {
      score -= 20
      reasons.push('可能是寒暄内容')
      break
    }
  }

  // 确保分数在 0-100 之间
  score = Math.max(0, Math.min(100, score))

  // 阈值：60分以上认为值得记忆
  const isWorthRemembering = score >= 60

  return {
    score,
    isWorthRemembering,
    reasons,
  }
}

/**
 * 快速检查内容是否值得记忆
 * @param userContent 用户输入内容
 * @param assistantContent 助手回复内容
 * @returns 是否值得记忆
 */
export function shouldRememberContent(
  userContent: string,
  assistantContent: string
): boolean {
  const result = analyzeContentForMemory(userContent, assistantContent)
  return result.isWorthRemembering
}
