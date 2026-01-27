/**
 * 验证码识别、填充、规则存储与提示 UI
 * 使用 chrome.storage.local 存规则，不依赖 GM_* / jQuery
 */

import { getWebOCR } from './webocr'
import type { CaptchaPair } from './captcha-finder'
import { findCaptchaPairs, resolveSelectors, buildPairFromElements } from './captcha-finder'

const STORAGE_KEY = 'madoka_captcha_rules'
const STORAGE_SETTINGS = 'madoka_captcha_settings'

export interface CaptchaRule {
  host: string
  path?: string
  title?: string
  img: string
  input: string
}

export interface CaptchaSettings {
  autoFill: boolean
  showHint: boolean
  /** 验证码一出现即填、刷新后自动重填 */
  autoFillOnAppear: boolean
}

const DEFAULT_SETTINGS: CaptchaSettings = {
  autoFill: true,
  showHint: true,
  autoFillOnAppear: true,
}

let tipEl: HTMLElement | null = null

function ensureTip(): HTMLElement {
  if (tipEl) return tipEl
  const div = document.createElement('div')
  div.id = 'madoka-captcha-tip'
  Object.assign(div.style, {
    position: 'fixed',
    top: '-5em',
    left: '0',
    right: '0',
    height: '2em',
    margin: '0',
    padding: '3px 0 0',
    fontSize: '1.2em',
    textAlign: 'center',
    zIndex: '2147483647',
    backgroundColor: 'rgba(211,211,211,0.86)',
    color: '#000',
    display: 'none',
    transition: 'top 0.3s ease',
  })
  document.body.prepend(div)
  tipEl = div
  return div
}

export function showHint(msg: string, durationMs = 3000): void {
  chrome.storage.local.get(STORAGE_SETTINGS, (o) => {
    const s = (o[STORAGE_SETTINGS] as CaptchaSettings) ?? DEFAULT_SETTINGS
    if (!s.showHint) return
    const tip = ensureTip()
    tip.textContent = msg
    tip.style.display = 'block'
    tip.style.top = '-5em'
    requestAnimationFrame(() => {
      tip.style.top = '0'
    })
    setTimeout(() => {
      tip.style.top = '-5em'
      setTimeout(() => {
        tip.style.display = 'none'
      }, 400)
    }, durationMs)
  })
}

async function getRules(): Promise<Record<string, CaptchaRule[]>> {
  return new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEY, (o) => {
      resolve((o[STORAGE_KEY] as Record<string, CaptchaRule[]>) || {})
    })
  })
}

async function saveRules(rules: Record<string, CaptchaRule[]>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: rules }, resolve)
  })
}

async function getSettings(): Promise<CaptchaSettings> {
  return new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_SETTINGS, (o) => {
      const saved = (o[STORAGE_SETTINGS] as CaptchaSettings) || {}
      resolve({ ...DEFAULT_SETTINGS, ...saved })
    })
  })
}

function imgToDataUrl(el: Element): string | null {
  if (el instanceof HTMLImageElement) {
    let src = el.src || ''
    if (src.startsWith('data:')) {
      return src.replace(/\n/g, '').replace(/%0D%0A/g, '')
    }
  }
  if (el instanceof HTMLCanvasElement) {
    try {
      return el.toDataURL('image/png')
    } catch {
      return null
    }
  }
  if (el instanceof HTMLInputElement && el.type === 'image') {
    // 难以直接取图，通常有对应 img
    return null
  }
  try {
    const c = document.createElement('canvas')
    const ctx = c.getContext('2d')!
    const rect = (el as HTMLElement).getBoundingClientRect()
    c.width = rect.width
    c.height = rect.height
    if (el instanceof HTMLImageElement) {
      ctx.drawImage(el, 0, 0)
    } else if (el instanceof HTMLCanvasElement) {
      ctx.drawImage(el, 0, 0)
    } else {
      return null
    }
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}

async function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = dataUrl
  })
}

function fireInputEvents(input: HTMLInputElement, value: string): void {
  input.value = value
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  ;['change', 'blur', 'focus', 'keydown', 'keyup'].forEach((name) => {
    input.dispatchEvent(new Event(name, { bubbles: true }))
  })
  const keys = Object.keys(input) as (keyof HTMLInputElement)[]
  const reactKey = keys.find((k) =>
    typeof (input as unknown as Record<string, unknown>)[k] === 'object' &&
    Object.keys((input as unknown as Record<string, unknown>)[k] as object || {}).some((f) =>
      String(f).toLowerCase().endsWith('change')
    )
  )
  if (reactKey) {
    try {
      const container = (input as unknown as Record<string, unknown>)[reactKey] as { onChange?: (e: Event) => void }
      if (typeof container?.onChange === 'function') {
        container.onChange(new Event('change', { bubbles: true }))
      }
    } catch {
      /* ignore */
    }
  }
}

/**
 * 对单个 img 元素进行识别，返回识别结果
 */
export async function identifyElement(imgEl: Element): Promise<string> {
  const dataUrl = imgToDataUrl(imgEl)
  if (!dataUrl || dataUrl.length < 300) {
    throw new Error('无法获取验证码图片')
  }
  const img = await loadImageFromDataUrl(dataUrl)
  const ocr = getWebOCR()
  return ocr.classify(img)
}

/**
 * 识别并填入指定 pair
 */
export async function identifyAndFill(pair: CaptchaPair): Promise<{ ok: boolean; text?: string; error?: string }> {
  const { img, input } = resolveSelectors(pair)
  if (!img || !input) {
    return { ok: false, error: '找不到验证码或输入框' }
  }
  try {
    const text = await identifyElement(img)
    if (!text) return { ok: false, error: '识别结果为空' }
    fireInputEvents(input, text)
    return { ok: true, text }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/**
 * 根据当前页面规则或自动查找，执行识别并填充
 */
export async function runAutoFill(): Promise<{
  success: boolean
  filled: number
  errors: string[]
}> {
  const host = window.location.host
  const rules = await getRules()
  const hostRules = rules[host] || []
  const pairs: CaptchaPair[] = []
  if (hostRules.length) {
    hostRules.forEach((r) => pairs.push({ imgSelector: r.img, inputSelector: r.input }))
  } else {
    const found = findCaptchaPairs()
    found.forEach((p) => pairs.push(p))
  }
  const errors: string[] = []
  let filled = 0
  for (const p of pairs) {
    const res = await identifyAndFill(p)
    if (res.ok) {
      filled++
      showHint(`验证码已填写: ${res.text}`, 2000)
    } else {
      errors.push(res.error || '未知错误')
    }
  }
  if (filled === 0 && errors.length) {
    showHint(`识别失败: ${errors[0]}`, 4000)
  }
  return { success: filled > 0, filled, errors }
}

const LOOP_INTERVAL_MS = 500
const CANVAS_REFILL_THROTTLE_MS = 3000

let loopTimer: ReturnType<typeof setInterval> | null = null
let loopRunning = false
const imgsWithOnload = new WeakSet<Element>()
const lastFillTimeByPair = new Map<string, number>()
const filledCanvasPairs = new Set<string>()

async function fillOneQuiet(pair: CaptchaPair, showToast = true): Promise<boolean> {
  const res = await identifyAndFill(pair)
  if (res.ok && showToast) {
    showHint(`验证码已自动填写: ${res.text}`, 1500)
  }
  return res.ok
}

function pairKey(pair: CaptchaPair): string {
  return `${pair.imgSelector}|${pair.inputSelector}`
}

async function runLoopTick(): Promise<void> {
  if (loopRunning) return
  loopRunning = true
  try {
    const settings = await getSettings()
    if (!settings.autoFillOnAppear) {
      stopAutoFillLoop()
      return
    }

    const host = window.location.host
    const rules = await getRules()
    const hostRules = rules[host] || []
    const pairs: CaptchaPair[] = []

    if (hostRules.length) {
      hostRules.forEach((r) => pairs.push({ imgSelector: r.img, inputSelector: r.input }))
    } else {
      findCaptchaPairs().forEach((p) => pairs.push(p))
    }

    for (const pair of pairs) {
      const { img, input } = resolveSelectors(pair)
      if (!img || !input) continue

      if (img instanceof HTMLImageElement) {
        if (imgsWithOnload.has(img)) continue
        imgsWithOnload.add(img)
        img.addEventListener('load', () => {
          void fillOneQuiet(pair, true)
        })
        if (img.complete) {
          void fillOneQuiet(pair, true)
        }
        continue
      }

      if (img instanceof HTMLCanvasElement) {
        const key = pairKey(pair)
        const now = Date.now()
        const last = lastFillTimeByPair.get(key) ?? 0
        const isFirst = !filledCanvasPairs.has(key)
        if (isFirst) {
          filledCanvasPairs.add(key)
          lastFillTimeByPair.set(key, now)
          await fillOneQuiet(pair, true)
        } else if (now - last >= CANVAS_REFILL_THROTTLE_MS) {
          lastFillTimeByPair.set(key, now)
          const ok = await fillOneQuiet(pair, true)
          if (!ok) lastFillTimeByPair.delete(key)
        }
      }
    }
  } finally {
    loopRunning = false
  }
}

export function startAutoFillLoop(): void {
  stopAutoFillLoop()
  getSettings().then((s) => {
    if (!s.autoFillOnAppear) return
    loopTimer = setInterval(runLoopTick, LOOP_INTERVAL_MS)
    void runLoopTick()
  })
}

export function stopAutoFillLoop(): void {
  if (loopTimer) {
    clearInterval(loopTimer)
    loopTimer = null
  }
}

/**
 * 手动添加规则：先点验证码图片，再点输入框，然后识别并填入、保存规则
 */
export function startPickUp(): void {
  showHint('请点击验证码图片')
  let imgEl: Element | null = null
  const handler = (e: MouseEvent) => {
    const t = (e.target as Element)?.closest?.('img, canvas, input[type="image"]')
    if (!t) return
    e.preventDefault()
    e.stopPropagation()
    document.removeEventListener('click', handler, true)
    imgEl = t
    showHint('请点击验证码输入框')
    const handler2 = (e2: MouseEvent) => {
      const inp = (e2.target as Element)?.closest?.('input')
      const ok = inp && ['text', 'number', ''].includes(inp.type)
      if (!ok) return
      e2.preventDefault()
      e2.stopPropagation()
      document.removeEventListener('click', handler2, true)
      if (imgEl) void addRuleAndFill(imgEl, inp)
    }
    document.addEventListener('click', handler2, true)
  }
  document.addEventListener('click', handler, true)
}

/**
 * 保存单条规则并填入（由手动添加规则流程调用）
 */
export async function addRuleAndFill(imgEl: Element, inputEl: HTMLInputElement): Promise<boolean> {
  const pair = buildPairFromElements(imgEl, inputEl)
  if (!pair) {
    showHint(
      '无法生成稳定选择器：可为验证码/输入框的父级 form 或容器添加 id，或使用 name/placeholder',
      5000
    )
    return false
  }
  const host = window.location.host
  const rules = await getRules()
  const list = rules[host] || []
  const exists = list.some((r) => r.img === pair.imgSelector && r.input === pair.inputSelector)
  if (!exists) {
    list.push({
      host,
      path: window.location.pathname,
      title: document.title,
      img: pair.imgSelector,
      input: pair.inputSelector,
    })
    rules[host] = list
    await saveRules(rules)
  }
  const res = await identifyAndFill(pair)
  if (res.ok) showHint('规则已添加并已填写验证码', 2000)
  return res.ok
}

export {
  findCaptchaPairs,
  getSettings,
  DEFAULT_SETTINGS,
}
export type { CaptchaPair }
