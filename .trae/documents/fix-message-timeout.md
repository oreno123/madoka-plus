# 修复 Message Timeout 问题

## 问题分析

PDF 翻译时出现 "Message timeout" 错误，原因是：

1. **默认超时时间太短**: `sendToBackground` 函数默认超时时间为 10 秒
2. **PDF 翻译耗时较长**: 提取文本 + 分段 + 逐段翻译，整个过程可能超过 10 秒

## 解决方案

### 方案 1: 增加超时时间（推荐）

修改 `PdfTranslator.tsx` 中的调用，增加超时时间到 60 秒或更长：

```typescript
const response = await sendToBackground<{
  success: boolean
  results?: { index: number; original: string; translated: string }[]
  error?: string
}>({
  action: 'translatePdfSegments',
  segments: segments.map(s => ({ index: s.index, text: s.text })),
  targetLanguage: '中文',
}, 60000) // 60 秒超时
```

### 方案 2: 使用长连接（Port）

参考 `sendGitHubSearch` 的实现，使用 `chrome.runtime.connect` 建立长连接，避免超时问题。

### 方案 3: 流式处理

将翻译过程改为流式，每翻译完一段就发送一次进度更新，而不是等全部完成。

## 实现步骤

### Step 1: 修改 PdfTranslator.tsx

增加超时时间参数：

```typescript
const response = await sendToBackground<...>({...}, 60000)
```

### Step 2: 构建验证

运行 `npm run build` 确保无错误。

## 推荐方案

**方案 1** 最简单，只需要修改一处代码。PDF 翻译通常不会太久，60 秒足够处理大多数文档。
