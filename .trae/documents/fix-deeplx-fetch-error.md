# 修复 DeepLX API 请求失败问题

## 问题分析

所有翻译请求都返回 "Failed to fetch" 错误，可能原因：

1. **CORS 限制**: 浏览器扩展中 fetch 第三方 API 可能受 CORS 限制
2. **网络问题**: 服务可能无法访问或暂时不可用
3. **请求格式**: API 端点或请求格式可能不正确

## 解决方案

### 方案 1: 通过 Background 脚本发送请求（推荐）

在浏览器扩展中，content script 或 sidepanel 直接 fetch 外部 API 可能受 CORS 限制。应该通过 background service worker 发送请求。

**实现步骤**:
1. 修改 background/index.ts 添加翻译消息处理
2. 修改 api.ts 中的 translateTextSegment 通过 chrome.runtime.sendMessage 调用

### 方案 2: 检查 API 端点

验证 API 端点是否正确：
- 当前: `https://dplx.xi-xu.me/deepl`
- 可能需要: `https://dplx.xi-xu.me/translate` 或其他路径

### 方案 3: 添加错误重试和备用服务

实现多服务备用：
1. 先尝试 xi-xu.me DeepLX
2. 失败则尝试 api.deeplx.org
3. 再失败则尝试 MyMemory

## 推荐实现

### Step 1: 修改 background/index.ts 添加翻译处理

```typescript
// 在 message listener 中添加
if (request.action === 'translateWithDeepLX') {
  ;(async () => {
    try {
      const { text, targetLang } = request
      const result = await translateWithDeepLX(text, targetLang)
      sendResponse({ success: true, result })
    } catch (e) {
      sendResponse({ success: false, error: (e as Error).message })
    }
  })()
  return true
}
```

### Step 2: 修改 api.ts 通过 background 发送请求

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
  
  // Send message to background script to avoid CORS
  const response = await chrome.runtime.sendMessage({
    action: 'translateWithDeepLX',
    text,
    targetLang,
  })
  
  if (!response.success) {
    throw new Error(response.error || 'Translation failed')
  }
  
  return response.result
}
```

### Step 3: 在 background/index.ts 实现 translateWithDeepLX

```typescript
async function translateWithDeepLX(text: string, targetLang: string): Promise<string> {
  const url = 'https://dplx.xi-xu.me/deepl'
  
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      source_lang: 'auto',
      target_lang: targetLang,
    }),
  })
  
  if (!res.ok) {
    throw new Error(`API error: ${res.status}`)
  }
  
  const json = await res.json()
  return json.data || ''
}
```

### Step 4: 构建验证

运行 `npm run build` 确保无错误。

## 备选方案

如果 xi-xu.me 服务不稳定，可以快速切换回其他服务：
- `https://api.deeplx.org/translate` - 另一个公共 DeepLX
- `https://deeplx.mingming.dev/translate` - 又一个公共实例
