# 修复 "The message port closed before a response was received" 错误

## 问题分析

错误 `The message port closed before a response was received` 表示消息通道在收到响应之前就被关闭了。这通常发生在：

1. **消息监听器没有返回 `true`** - 导致通道立即关闭
2. **异步操作太慢** - 在 sendResponse 被调用之前通道已超时
3. **background script 重新加载** - service worker 被终止

## 检查当前实现

### background/index.ts 中的消息处理

需要确保：
1. 返回 `true` 保持通道开放
2. 尽快调用 `sendResponse`
3. 处理所有代码路径

## 解决方案

### 方案 1: 确保正确返回 true

检查 background/index.ts：

```typescript
// DeepLX 单段翻译（避免 CORS）
if (request.action === 'translateWithDeepLX') {
  // 立即返回 true，保持消息通道开放
  ;(async () => {
    try {
      const { text, targetLang } = request as {
        text: string
        targetLang: string
      }
      const result = await translateWithDeepLX(text, targetLang)
      sendResponse({ success: true, result })
    } catch (e) {
      console.error('[Madoka] DeepLX translation failed:', e)
      sendResponse({ success: false, error: (e as Error).message })
    }
  })()
  return true  // <-- 必须在最后返回 true
}
```

### 方案 2: 使用更短的超时时间

修改 `translateWithDeepLX` 函数，使用更短的超时：

```typescript
async function translateWithDeepLX(text: string, targetLang: string): Promise<string> {
  const url = 'https://dplx.xi-xu.me/deepl'

  const controller = new AbortController()
  // 减少超时时间到 10 秒
  const timeoutId = setTimeout(() => controller.abort(), 10000)

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        source_lang: 'auto',
        target_lang: targetLang,
      }),
      signal: controller.signal,
    })
    clearTimeout(timeoutId)

    if (!res.ok) {
      throw new Error(`API error: ${res.status}`)
    }

    const json = await res.json() as {
      data?: string
      alternatives?: string[]
      code?: number
      message?: string
    }

    const translatedText = json.data?.trim() ?? ''

    if (translatedText) {
      return translatedText
    } else if (json.code !== 200) {
      throw new Error(json.message || `API error: ${json.code}`)
    } else {
      throw new Error('翻译结果为空')
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') {
      throw new Error('翻译请求超时，请检查网络连接')
    }
    throw new Error(`Translation failed: ${(e as Error).message}`)
  }
}
```

### 方案 3: 添加备用服务

如果 xi-xu.me 服务不稳定，实现多服务备用：

```typescript
async function translateWithDeepLX(text: string, targetLang: string): Promise<string> {
  const services = [
    'https://dplx.xi-xu.me/deepl',
    'https://api.deeplx.org/translate',
    'https://deeplx.mingming.dev/translate',
  ]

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
      console.warn(`[Madoka] Service ${url} failed:`, e)
      continue
    }
  }

  throw new Error('All translation services failed')
}
```

## 实现步骤

### Step 1: 检查并修复 background/index.ts

确保消息监听器正确返回 `true`。

### Step 2: 减少超时时间

将 `translateWithDeepLX` 的超时从 15 秒改为 10 秒。

### Step 3: 构建验证

运行 `npm run build` 确保无错误。

## 备选方案

如果问题仍然存在，可能需要：
1. 检查 xi-xu.me 服务是否可用
2. 使用其他 DeepLX 公共实例
3. 考虑自建 DeepLX 服务
