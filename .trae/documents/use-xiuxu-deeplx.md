# 使用 xi-xu.me DeepLX 服务

## 服务信息

- **URL**: `https://dplx.xi-xu.me/deepl`
- **特点**: 
  - 完全免费，无 API Key
  - 无订阅费
  - 无使用限制
  - 基于 DeepLX 改造升级

## 推荐配置

根据用户提供的沉浸式翻译配置：
- **每秒最大请求数**: 80
- **每个请求的最大文本长度**: 5000

## 实现步骤

### Step 1: 修改 api.ts 中的 DeepLX URL

将 `translateTextSegment` 函数中的 URL 从 `https://api.deeplx.org/translate` 改为 `https://dplx.xi-xu.me/deepl`

```typescript
const url = 'https://dplx.xi-xu.me/deepl'
```

### Step 2: 调整字符限制（可选）

当前 PDF 翻译使用 400 字符/段，可以增加到 1000-2000 字符/段以更好地利用该服务的能力。

修改 `PdfTranslator.tsx`:
```typescript
const segments = splitPagesIntoSegments(extractionResult.pages, 1000)
```

### Step 3: 构建验证

运行 `npm run build` 确保无错误。

## API 格式

该服务应该兼容标准 DeepLX API 格式：
```json
POST /deepl
{
  "text": "要翻译的文本",
  "source_lang": "auto",
  "target_lang": "ZH"
}
```

响应格式：
```json
{
  "data": "翻译结果"
}
```
