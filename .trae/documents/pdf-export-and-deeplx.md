# PDF 翻译优化 - 导出功能和 DeepLX 支持

## 需求分析

1. **导出功能**: 已有基础导出功能，需要增强
2. **减少字符限制**: 当前 2000 字符/段，需要减少以适应 API 限制
3. **DeepLX 支持**: 添加 DeepLX 翻译服务选项

## 当前实现

### 导出功能
- **位置**: `PdfTranslator.tsx:96-108`
- **格式**: Markdown
- **功能**: 已支持下载翻译后的文件

### 字符限制
- **位置**: `pdf-utils.ts:74` 和 `PdfTranslator.tsx:53`
- **当前值**: 2000 字符/段
- **问题**: MyMemory 免费版每天 5000 字符，DeepLX 可能有不同限制

### 翻译 API
- **当前**: MyMemory API (免费，5000 字符/天)
- **问题**: 限制太严格

## 解决方案

### 1. 优化导出功能

增强导出选项：
- 支持 TXT 和 Markdown 格式选择
- 添加导出原文+译文对照选项
- 添加复制到剪贴板功能

### 2. 减少字符限制

将分段大小从 2000 减少到 800-1000 字符：
- 减少单个请求的大小
- 更好地处理 MyMemory 限制
- 提高翻译成功率

### 3. 添加 DeepLX 支持

DeepLX 是一个免费的 DeepL 翻译代理服务：
- **GitHub**: https://github.com/OwO-Network/DeepLX
- **优点**: 翻译质量高，无需 API Key
- **限制**: 需要自建服务或使用公共实例

#### DeepLX API 格式
```
POST /translate
{
  "text": "Hello world",
  "source_lang": "EN",
  "target_lang": "ZH"
}
```

## 实现步骤

### Step 1: 减少字符限制

修改 `pdf-utils.ts` 和 `PdfTranslator.tsx`:
```typescript
// 从 2000 改为 800
const segments = splitPagesIntoSegments(extractionResult.pages, 800)
```

### Step 2: 添加 DeepLX 翻译函数

在 `api.ts` 中添加：
```typescript
export async function translateWithDeepLX(
  text: string,
  targetLanguage: string = 'ZH'
): Promise<string> {
  const url = 'https://api.deeplx.org/translate' // 或使用自建服务
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      source_lang: 'auto',
      target_lang: targetLanguage,
    }),
  })
  
  const json = await response.json()
  return json.data || json.result || ''
}
```

### Step 3: 添加翻译服务选择

在 UI 中添加选择器，让用户选择：
- MyMemory (免费，限制严格)
- DeepLX (免费，质量高，需要服务地址)

### Step 4: 增强导出功能

添加导出选项：
```typescript
// 导出格式选择
- 仅译文 (Markdown)
- 仅译文 (TXT)
- 原文+译文对照 (Markdown)

// 复制功能
- 复制译文到剪贴板
```

### Step 5: 构建验证

运行 `npm run build` 确保无错误。

## 备选方案

如果 DeepLX 不稳定，可以考虑：
1. **LibreTranslate**: 开源翻译 API
2. **Argos Translate**: 离线翻译
3. **Google Translate 免费 API**: 非官方端点

## 推荐实现顺序

1. **立即**: 减少字符限制到 800（解决当前问题）
2. **短期**: 增强导出功能
3. **中期**: 添加 DeepLX 支持
