/**
 * WebOCR - 基于 ONNX Runtime Web + ddddocr 模型的验证码识别
 * 来源：ddddocr_web demo.html / captcha.user.js，适配 Chrome 扩展
 */

import * as ort from 'onnxruntime-web'
import { CHARSET_Q8 } from './charset-q8'

const MODEL_URL_REMOTE =
  'https://raw.githubusercontent.com/lyc8503/ddddocr_web/refs/heads/master/common_q8.onnx'

export interface OrtTensor {
  data: Float32Array
  dims: number[]
}

export class WebOCR {
  private session: ort.InferenceSession | null = null
  private isLoading = false

  private async findWasmFile(): Promise<string | null> {
    if (typeof chrome === 'undefined' || !chrome.runtime) return null
    
    // 方法1: 从 Vite manifest 读取（如果可访问）
    try {
      const manifestUrl = chrome.runtime.getURL('.vite/manifest.json')
      const res = await fetch(manifestUrl)
      if (res.ok) {
        const manifest = await res.json()
        for (const key in manifest) {
          if (key.includes('ort-wasm') && key.endsWith('.wasm')) {
            const file = manifest[key]?.file
            if (file) {
              const url = chrome.runtime.getURL(file)
              const test = await fetch(url, { method: 'HEAD' })
              if (test.ok) return url
            }
          }
        }
      }
    } catch {
      // manifest 可能不可访问，继续尝试其他方法
    }
    
    // 方法2: 尝试已知的文件名模式（从最近的构建输出）
    // 注意：这个方法依赖于构建后的文件名，如果 hash 变化会失败
    const knownHashes = ['BGTZ4Y7F'] // 可以从构建输出中更新
    for (const hash of knownHashes) {
      try {
        const url = chrome.runtime.getURL(`assets/ort-wasm-simd-threaded.jsep-${hash}.wasm`)
        const test = await fetch(url, { method: 'HEAD' })
        if (test.ok) return url
      } catch {
        // continue
      }
    }
    
    return null
  }

  async loadModel(): Promise<void> {
    if (this.session || this.isLoading) return
    this.isLoading = true
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime) {
        throw new Error('Chrome extension API 不可用')
      }

      // 优先使用扩展内的资源
      const localWasm = await this.findWasmFile()
      const localMjs = chrome.runtime.getURL('public/ort-wasm-simd-threaded.jsep.mjs')
      
      // 验证 .mjs 文件是否存在
      let useLocalMjs = false
      try {
        const mjsTest = await fetch(localMjs, { method: 'HEAD' })
        useLocalMjs = mjsTest.ok
      } catch {
        // ignore
      }

      if (localWasm && useLocalMjs) {
        // 使用扩展内的 WASM 和 .mjs 文件
        const wasmRes = await fetch(localWasm)
        if (wasmRes.ok) {
          const wasmBinary = await wasmRes.arrayBuffer()
          ort.env.wasm.wasmBinary = wasmBinary
          ort.env.wasm.wasmPaths = {
            mjs: localMjs,
          }
        } else {
          throw new Error('无法加载扩展内的 WASM 文件')
        }
      } else if (useLocalMjs) {
        // 只使用扩展内的 .mjs，WASM 从 CDN 加载
        ort.env.wasm.wasmPaths = {
          mjs: localMjs,
          wasm: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.jsep.wasm',
        }
      } else {
        // 回退：全部从 CDN 加载
        ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
      }

      // 优先使用扩展内的 common_q8.onnx，不存在则从 GitHub 拉取
      let modelUrl = MODEL_URL_REMOTE
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        const localModel = chrome.runtime.getURL('public/common_q8.onnx')
        try {
          const r = await fetch(localModel, { method: 'HEAD' })
          if (r.ok) modelUrl = localModel
        } catch {
          /* 使用远程 */
        }
      }

      this.session = await ort.InferenceSession.create(modelUrl, {
        executionProviders: ['wasm'],
      })
    } catch (e) {
      console.error('[Madoka Captcha] ONNX 模型加载失败:', e)
      throw e
    } finally {
      this.isLoading = false
    }
  }

  private preprocess(img: HTMLImageElement): OrtTensor {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const targetHeight = 64
    const ow = img.naturalWidth
    const oh = img.naturalHeight
    const targetWidth = Math.floor(ow * (targetHeight / oh))
    canvas.width = targetWidth
    canvas.height = targetHeight
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)
    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight)
    const data = imageData.data
    const inputData = new Float32Array(targetWidth * targetHeight)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const gray = 0.299 * r + 0.587 * g + 0.114 * b
      inputData[i / 4] = gray / 255
    }
    return new ort.Tensor('float32', inputData, [1, 1, targetHeight, targetWidth])
  }

  private decode(output: OrtTensor, beamWidth = 3): string {
    const outputData = output.data as Float32Array
    const sequenceLength = output.dims[0]
    const numClasses = output.dims[2]!
    type Path = { text: string; score: number; prev: number }
    let paths: Path[] = [{ text: '', score: 0, prev: -1 }]
    for (let t = 0; t < sequenceLength; t++) {
      const nextPaths: Path[] = []
      const base = t * numClasses
      for (const path of paths) {
        const probs = Array.from({ length: numClasses }, (_, j) => ({
          prob: outputData[base + j],
          index: j,
        }))
          .sort((a, b) => b.prob - a.prob)
          .slice(0, beamWidth)
        for (const { prob, index } of probs) {
          const char = CHARSET_Q8[index] ?? ''
          const logProb = Math.log(prob + 1e-12)
          let newText = path.text
          if (index !== 0 && index !== path.prev) newText += char
          nextPaths.push({
            text: newText,
            score: path.score + logProb,
            prev: index,
          })
        }
      }
      paths = nextPaths
        .sort((a, b) => b.score - a.score)
        .slice(0, beamWidth)
    }
    return paths[0]?.text ?? ''
  }

  async classify(img: HTMLImageElement): Promise<string> {
    if (!this.session && !this.isLoading) await this.loadModel()
    let attempts = 0
    while (!this.session && attempts < 20) {
      await new Promise((r) => setTimeout(r, 500))
      attempts++
    }
    if (!this.session) {
      console.warn('[Madoka Captcha] 模型加载超时')
      return ''
    }
    const input = this.preprocess(img)
    const feeds = { input1: input }
    const results = await this.session.run(feeds)
    const output = Object.values(results)[0] as OrtTensor
    return this.decode(output)
  }
}

let webocrInstance: WebOCR | null = null

export function getWebOCR(): WebOCR {
  if (!webocrInstance) webocrInstance = new WebOCR()
  return webocrInstance
}
