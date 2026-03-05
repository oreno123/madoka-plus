# 修复 "The message port closed before a response was received" - 方案二

## 问题分析

错误仍然存在，说明问题不在于 API 超时，而在于消息通道本身。可能原因：

1. **background script 未正确保持通道开放**
2. **service worker 被终止** - Chrome 会在 5 秒后终止不活动的 service worker
3. **消息监听器没有正确处理异步操作**

## 根本原因

Chrome Extension 的 Service Worker 生命周期问题：
- Service Worker 在 5 秒不活动后会被终止
- 如果翻译请求超过 5 秒，Service Worker 被终止，消息通道关闭

## 解决方案

### 方案：使用长连接 (Port)

使用 `chrome.runtime.connect` 建立长连接，避免 Service Worker 被终止。

### 实现步骤

#### Step 1: 修改 background/index.ts 使用 Port

```typescript
// 在文件顶部添加 port 监听
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'deeplx-translate') {
    port.onMessage.addListener(async (msg) => {
      if (msg.action === 'translate') {
        try {
          const result = await translateWithDeepLX(msg.text, msg.targetLang)
          port.postMessage({ success: true, result })
        } catch (e) {
          port.postMessage({ success: false, error: (e as Error).message })
        }
      }
    })
  }
})
```

#### Step 2: 修改 api.ts 使用 Port

```typescript
export async function translateTextSegment(
  text: string,
  targetLanguage: string = '中文'
): Promise<string> {
  const langMap: Record<string, string> = {
    '中文': 'ZH', '英语': 'EN', '英文': 'EN',
    '日语': 'JA', '韩语': 'KO', '法语': 'FR',
    '德语': 'DE', '西班牙语': 'ES', '俄语': 'RU',
  }

  const targetLang = langMap[targetLanguage] || 'ZH'

  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connect({ name: 'deeplx-translate' })
    
    port.postMessage({
      action: 'translate',
      text,
      targetLang,
    })

    port.onMessage.addListener((response) => {
      if (response.success) {
        resolve(response.result)
      } else {
        reject(new Error(response.error || 'Translation failed'))
      }
      port.disconnect()
    })

    port.onDisconnect.addListener(() => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      }
    })
  })
}
```

#### Step 3: 备选方案 - 直接内联调用

如果 Port 也失败，可以直接在 api.ts 中调用（不通过 background）：

```typescript
export async function translateTextSegment(
  text: string,
  targetLanguage: string = '中文'
): Promise<string> {
  const langMap: Record<string, string> = {
    '中文': 'ZH', '英语': 'EN', '英文': 'EN',
    '日语': 'JA', '韩语': 'KO', '法语': 'FR',
    '德语': 'DE', '西班牙语': 'ES', '俄语': 'RU',
  }

  const targetLang = langMap[targetLanguage] || 'ZH'

  // 直接调用，不通过 background
  const services = [
    'https://dplx.xi-xu.me/deepl',
    'https://api.deeplx.org/translate',
    'https://deeplx.mingming.dev/translate',
  ]

  let lastError: Error | undefined

  for (const url of services) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          source_lang: 'auto',
          target_lang: targetLang,
        }),
      })

      if (res.ok) {
        const json = await res.json()
        if (json.data) return json.data
      }
    } catch (e) {
      lastError = e as Error
      console.warn(`[Madoka] Service ${url} failed:`, (e as Error).message)
    }
  }

  throw lastError || new Error('All translation services failed')
}
```

**注意**: 直接调用可能受 CORS 限制，但可以尝试。

## 推荐方案

**方案 3（直接调用）** 最简单，先尝试这个。如果 CORS 限制，再使用方案 1（Port）。
