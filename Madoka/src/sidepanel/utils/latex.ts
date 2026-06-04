import katex from 'katex'
import 'katex/dist/katex.min.css'

/**
 * 判断文本是否看起来像 LaTeX 数学公式
 * @param text - 要验证的文本
 * @returns 是否像数学公式
 */
function looksLikeLatexFormula(text: string): boolean {
  // 1. 包含 LaTeX 命令（如 \int, \frac, \alpha）
  if (/\\[a-zA-Z]+/.test(text)) return true
  
  // 2. 包含数学运算符或特殊字符
  if (/[\^_{}]/.test(text)) return true
  
  // 3. 包含常见数学符号
  if (/[+\-=*/<>≤≥≠∈∀∃∂∫∑∏]/.test(text)) return true
  
  // 4. 纯中文或中文+标点 → 不是公式
  if (/^[\u4e00-\u9fff\s，。；：！？、\u2705-\u2708\uff01-\uff1a\uff08\uff09]+$/.test(text)) return false
  
  // 5. 包含英文字母和数字的组合 → 可能是公式
  if (/[a-zA-Z]\d|[a-zA-Z]{2,}/.test(text)) return true
  
  // 6. 单个英文字母也可能是变量
  if (/^[a-zA-Z]$/.test(text)) return true
  
  // 默认不渲染
  return false
}

/**
 * 将 LaTeX 数学公式转换为 HTML
 * @param content - 包含 LaTeX 公式的 HTML 内容
 * @returns 渲染后的 HTML
 */
export function renderLatex(content: string): string {
  // 1. 先提取所有代码块，避免代码块中的 $ 被误渲染
  const codeBlocks: string[] = []
  content = content.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g, (match) => {
    codeBlocks.push(match)
    return `%%CODE_BLOCK_${codeBlocks.length - 1}%%`
  })

  // 2. 处理行内公式: $...$
  content = content.replace(/\$([^\$\n]+?)\$/g, (match, formula) => {
    const trimmed = formula.trim()
    
    // 验证是否为合法数学公式
    if (!looksLikeLatexFormula(trimmed)) {
      return match  // 不是公式，返回原文
    }
    
    try {
      return katex.renderToString(trimmed, {
        throwOnError: false,
        displayMode: false,
      })
    } catch (e) {
      console.warn('[KaTeX] 行内公式渲染失败:', e)
      return match
    }
  })

  // 3. 处理块级公式: $$...$$
  content = content.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
    const trimmed = formula.trim()
    
    // 验证是否为合法数学公式
    if (!looksLikeLatexFormula(trimmed)) {
      return match  // 不是公式，返回原文
    }
    
    try {
      return katex.renderToString(trimmed, {
        throwOnError: false,
        displayMode: true,
      })
    } catch (e) {
      console.warn('[KaTeX] 块级公式渲染失败:', e)
      return match
    }
  })

  // 4. 还原代码块
  content = content.replace(/%%CODE_BLOCK_(\d+)%%/g, (_, index) => codeBlocks[parseInt(index)])

  return content
}

/**
 * 检测 LaTeX 公式是否完整（所有公式都已闭合）
 * @param text - 要检测的文本
 * @returns 是否完整
 */
export function isLatexComplete(text: string): boolean {
  // 提取代码块
  text = text.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g, '')
  
  const inlineMatches = text.match(/\$/g) || []
  const blockMatches = text.match(/\$\$/g) || []
  
  // 计算单独的 $ 数量（排除 $$）
  const singleDollarCount = inlineMatches.length - blockMatches.length * 2
  
  return singleDollarCount % 2 === 0
}
