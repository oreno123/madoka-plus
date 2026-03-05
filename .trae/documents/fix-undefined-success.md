# 修复 "Cannot read properties of undefined (reading 'success')" 错误

## 问题分析

错误 `Cannot read properties of undefined (reading 'success')` 表示 `chrome.runtime.sendMessage` 返回了 `undefined`，而不是预期的响应对象。

可能原因：
1. **消息未正确处理**: background script 没有正确返回响应
2. **异步处理错误**: `sendResponse` 没有正确调用
3. **消息监听器问题**: 消息监听器没有返回 `true` 来保持通道开放

## 检查点

### 1. 消息监听器是否返回 true
在 `background/index.ts` 中：
```typescript
if (request.action === 'translateWithDeepLX') {
  ;(async () => {
    // ...
  })()
  return true  // <-- 必须有这个
}
```

### 2. sendResponse 是否被调用
确保在成功和失败情况下都调用了 `sendResponse`：
```typescript
sendResponse({ success: true, result })
// 或
sendResponse({ success: false, error: ... })
```

### 3. api.ts 中的响应处理
确保正确处理异步响应：
```typescript
const response = await chrome.runtime.sendMessage({...})
if (!response || !response.success) {  // <-- 检查 response 是否存在
  throw new Error(response?.error || 'Translation failed')
}
```

## 解决方案

### Step 1: 检查 background/index.ts 消息处理

确保消息监听器正确返回 `true`：

```typescript
// DeepLX 单段翻译（避免 CORS）
if (request.action === 'translateWithDeepLX') {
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
  return true  // 必须返回 true 以保持消息通道开放
}
```

### Step 2: 修改 api.ts 添加空值检查

```typescript
export async function translateTextSegment(
  text: string,
  targetLanguage: string = '中文'
): Promise<string> {
  // ... language mapping ...

  // Send message to background script to avoid CORS
  const response = await chrome.runtime.sendMessage({
    action: 'translateWithDeepLX',
    text,
    targetLang,
  }) as { success: boolean; result?: string; error?: string } | undefined

  // 添加空值检查
  if (!response) {
    throw new Error('No response from background script')
  }

  if (!response.success) {
    throw new Error(response.error || 'Translation failed')
  }

  return response.result || ''
}
```

### Step 3: 构建验证

运行 `npm run build` 确保无错误。

## 备选方案

如果问题仍然存在，可以尝试使用 Promise 包装的方式：

```typescript
// api.ts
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
    chrome.runtime.sendMessage(
      {
        action: 'translateWithDeepLX',
        text,
        targetLang,
      },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
          return
        }
        if (!response || !response.success) {
          reject(new Error(response?.error || 'Translation failed'))
          return
        }
        resolve(response.result || '')
      }
    )
  })
}
```
