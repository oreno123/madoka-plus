/**
 * 验证码元素查找：自动匹配 img + input 对，生成稳定选择器
 * 简化自 ddddocr_web captcha.user.js 的 AutoRules / Aimed
 */

export interface CaptchaPair {
  imgSelector: string
  inputSelector: string
}

/** 转义 CSS 属性选择器中的引号 */
function escapeAttr(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

/** 取有意义的 class（过滤动态、hash、过长） */
function meaningfulClasses(el: Element): string[] {
  const c = (el as HTMLElement).className
  if (typeof c !== 'string' || !c.trim()) return []
  return c.trim().split(/\s+/).filter((k) => {
    if (k.length > 40 || /^[a-f0-9-]{20,}$/i.test(k)) return false
    if (/^css-[a-z0-9]+$/i.test(k) || k.startsWith('_')) return false
    return true
  })
}

/** 获取 data-v-* 等稳定 data 属性 */
function getDataAttrSelector(el: Element): string | null {
  const a = el.attributes
  if (!a) return null
  for (let i = 0; i < a.length; i++) {
    const n = a[i].name
    const v = a[i].value
    if ((n.startsWith('data-v-') || n === 'data-testid' || n === 'data-id') && v && v.length < 100) {
      const sel = `${el.tagName.toLowerCase()}[${n}="${escapeAttr(v)}"]`
      if (document.querySelectorAll(sel).length === 1) return sel
    }
  }
  return null
}

export function uniqSelector(el: Element): string | null {
  const tag = el.tagName.toLowerCase()

  const id = (el as HTMLImageElement).id
  if (id && id.length > 0 && id.length < 80 && !id.includes('exifviewer-img-')) {
    const sel = `${tag}#${CSS.escape(id)}`
    if (document.querySelectorAll(sel).length === 1) return sel
  }

  const dataSel = getDataAttrSelector(el)
  if (dataSel) return dataSel

  const ph = (el as HTMLInputElement).placeholder
  if (ph && ph.length < 80) {
    const sel = `${tag}[placeholder="${escapeAttr(ph)}"]`
    if (document.querySelectorAll(sel).length === 1) return sel
  }

  const alt = (el as HTMLImageElement).alt
  if (alt && alt.length < 80) {
    const sel = `${tag}[alt="${escapeAttr(alt)}"]`
    if (document.querySelectorAll(sel).length === 1) return sel
  }

  const name = (el as HTMLInputElement).name
  if (name && name.length < 80) {
    const sel = `${tag}[name="${escapeAttr(name)}"]`
    if (document.querySelectorAll(sel).length === 1) return sel
  }

  const src = (el as HTMLImageElement).src
  if (src && !src.startsWith('data:')) {
    try {
      const u = new URL(src)
      const prefix = u.origin + u.pathname
      if (prefix.length < 250) {
        const sel = `${tag}[src^="${escapeAttr(prefix)}"]`
        if (document.querySelectorAll(sel).length === 1) return sel
      }
    } catch { /* ignore */ }
  }

  const classes = meaningfulClasses(el)
  if (classes.length) {
    const cn = classes.slice(0, 3).map((c) => '.' + CSS.escape(c)).join('')
    const sel = tag + cn
    if (document.querySelectorAll(sel).length === 1) return sel
  }

  const path = cssPath(el)
  if (path && document.querySelectorAll(path).length === 1) return path

  return fallbackSelector(el)
}

function cssPath(el: Element): string {
  const path: string[] = []
  let cur: Element | null = el
  while (cur && cur.nodeType === Node.ELEMENT_NODE) {
    let sel = cur.tagName.toLowerCase()
    if (cur.id && !String(cur.id).includes('exifviewer-img-') && cur.id.length < 80) {
      sel += `#${CSS.escape(cur.id)}`
      path.unshift(sel)
      break
    }
    const classes = meaningfulClasses(cur)
    if (classes.length) {
      const cn = classes.slice(0, 2).map((c) => '.' + CSS.escape(c)).join('')
      sel += cn
    }
    let nth = 1
    let sib: Element | null = cur.previousElementSibling
    while (sib) {
      if (sib.tagName.toLowerCase() === cur.tagName.toLowerCase()) nth++
      sib = sib.previousElementSibling
    }
    if (nth > 1) sel += `:nth-of-type(${nth})`
    path.unshift(sel)
    cur = cur.parentElement
    if (path.length > 12) break
  }
  return path.join(' > ')
}

/** 从某祖先到 el 的 nth-child 路径 */
function pathFromAncestor(ancestor: Element, el: Element): string | null {
  const steps: string[] = []
  let cur: Element | null = el
  while (cur && cur !== ancestor) {
    const parent: Element | null = cur.parentElement
    if (!parent) return null
    let nth = 1
    let sib: Element | null = cur.previousElementSibling
    while (sib) {
      nth++
      sib = sib.previousElementSibling
    }
    steps.unshift(`${cur.tagName.toLowerCase()}:nth-child(${nth})`)
    cur = parent
    if (steps.length > 10) return null
  }
  if (!steps.length) return null
  return steps.join(' > ')
}

/** 最后回退：优先从带 id 的 form/容器往下，否则从 body */
function fallbackSelector(el: Element): string | null {
  let root: Element = document.body
  let cur: Element | null = el.parentElement
  while (cur && cur !== document.body) {
    const id = (cur as HTMLElement).id
    if (id && id.length < 80 && !/^exifviewer-/.test(id)) {
      try {
        const sel = `#${CSS.escape(id)}`
        if (document.querySelectorAll(sel).length === 1) {
          root = cur
        }
      } catch { /* ignore */ }
      break
    }
    cur = cur.parentElement
  }

  const sub = pathFromAncestor(root, el)
  if (!sub) return null
  const prefix =
    root === document.body
      ? 'body'
      : `${root.tagName.toLowerCase()}#${CSS.escape((root as HTMLElement).id)}`
  const path = `${prefix} > ${sub}`
  try {
    if (document.querySelectorAll(path).length === 1) return path
  } catch { /* invalid */ }

  const steps: string[] = []
  cur = el
  while (cur && cur !== document.body) {
    const parent: Element | null = cur.parentElement
    if (!parent) break
    let nth = 1
    let sib: Element | null = cur.previousElementSibling
    while (sib) {
      nth++
      sib = sib.previousElementSibling
    }
    steps.unshift(`${cur.tagName.toLowerCase()}:nth-child(${nth})`)
    cur = parent
    if (steps.length > 15) break
  }
  if (!steps.length) return null
  const full = 'body > ' + steps.join(' > ')
  try {
    if (document.querySelectorAll(full).length === 1) return full
  } catch { /* invalid */ }
  return null
}

const CAPTCHA_INPUTS = 'input[type="text"], input[type="number"], input:not([type])'

function nearestInput(img: Element): HTMLInputElement | null {
  const parent = img.parentElement
  if (!parent) return null
  const inputs = parent.querySelectorAll(CAPTCHA_INPUTS)
  if (inputs.length === 1) return inputs[0] as HTMLInputElement
  const prev = img.previousElementSibling
  if (prev) {
    const inPrev = prev.querySelectorAll(CAPTCHA_INPUTS)
    if (inPrev.length === 1) return inPrev[0] as HTMLInputElement
  }
  const next = img.nextElementSibling
  if (next) {
    const inNext = next.querySelectorAll(CAPTCHA_INPUTS)
    if (inNext.length === 1) return inNext[0] as HTMLInputElement
  }
  return null
}

/**
 * 自动查找页面上的验证码 img + 输入框对
 */
export function findCaptchaPairs(): CaptchaPair[] {
  const pairs: CaptchaPair[] = []
  const imgs = document.querySelectorAll('img, canvas, input[type="image"]')
  const seen = new Set<Element>()
  imgs.forEach((el) => {
    const isImg = el instanceof HTMLImageElement || (el instanceof HTMLInputElement && el.type === 'image')
    const isCanvas = el instanceof HTMLCanvasElement
    if (!isImg && !isCanvas) return
    if (!isVisible(el)) return
    const input = nearestInput(el)
    if (!input || seen.has(input)) return
    const imgSel = uniqSelector(el)
    const inputSel = uniqSelector(input)
    if (imgSel && inputSel) {
      seen.add(input)
      pairs.push({ imgSelector: imgSel, inputSelector: inputSel })
    }
  })
  return pairs
}

function isVisible(el: Element): boolean {
  const st = window.getComputedStyle(el)
  return st.display !== 'none' && st.visibility !== 'hidden' && (el as HTMLElement).offsetParent !== null
}

export function resolveSelectors(pair: CaptchaPair): { img: Element | null; input: HTMLInputElement | null } {
  return {
    img: document.querySelector(pair.imgSelector),
    input: document.querySelector(pair.inputSelector) as HTMLInputElement | null,
  }
}

export function buildPairFromElements(img: Element, input: HTMLInputElement): CaptchaPair | null {
  const imgSel = uniqSelector(img)
  const inputSel = uniqSelector(input)
  if (!imgSel || !inputSel) return null
  return { imgSelector: imgSel, inputSelector: inputSel }
}
