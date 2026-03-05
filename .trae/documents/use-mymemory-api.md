# 使用 MyMemory API 进行 PDF 翻译

## 当前实现分析

### 划词翻译（已有）
- **API**: MyMemory Translated API (免费)
- **端点**: `https://api.mymemory.translated.net/get`
- **限制**: 每天 5000 字符（免费版）
- **代码位置**: `src/background/index.ts:119-161`

### PDF 翻译（当前）
- **API**: 通义千问 API (需要 API Key)
- **端点**: 用户配置的 `config.apiEndpoint`
- **代码位置**: `src/background/api.ts:576-616`

## 问题

PDF 翻译目前依赖通义千问 API，需要用户配置 API Key。而划词翻译已经使用了免费的 MyMemory API。

## 解决方案

将 PDF 翻译改为使用 MyMemory API，这样用户无需配置 API Key 即可翻译 PDF。

## 实现步骤

### Step 1: 修改 api.ts 中的翻译函数

将 `translateTextSegment` 和 `translateSegments` 改为使用 MyMemory API：

```typescript
export async function translateTextSegment(
  text: string,
  targetLanguage: string = '中文'
): Promise<string> {
  // 检测源语言和目标语言
  const langpair = detectLanguagePair(text, targetLanguage)
  
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langpair}`
  
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10000)
  
  try {
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)
    
    const json = await res.json() as {
      responseData?: { translatedText?: string }
      responseStatus?: number
    }
    
    return json.responseData?.translatedText?.trim() || ''
  } catch (e) {
    throw new Error(`Translation failed: ${(e as Error).message}`)
  }
}
```

### Step 2: 添加语言检测函数

```typescript
function detectLanguagePair(text: string, targetLanguage: string): string {
  // 简单检测：如果文本包含中文字符，源语言为中文，否则为英文
  const hasChinese = /[\u4e00-\u9fa5]/.test(text)
  const sourceLang = hasChinese ? 'zh' : 'en'
  
  // 目标语言映射
  const targetLangMap: Record<string, string> = {
    '中文': 'zh',
    '英语': 'en',
    '英文': 'en',
    '日语': 'ja',
    '韩语': 'ko',
    '法语': 'fr',
    '德语': 'de',
    '西班牙语': 'es',
    '俄语': 'ru',
  }
  
  const targetLang = targetLangMap[targetLanguage] || 'zh'
  
  return `${sourceLang}|${targetLang}`
}
```



### Step 3: 构建验证

运行 `npm run build` 确保无错误。

## 优点

1. **免费**: 无需 API Key，降低使用门槛
2. **简单**: 直接使用已有的 MyMemory 实现
3. **快速**: 专门的翻译 API，响应快

## 限制

1. **字符限制**: 每天 5000 字符（免费版）
2. **语言支持**: 支持主要语言，但不如 LLM 灵活
3. **质量**: 机器翻译，质量可能不如 LLM

