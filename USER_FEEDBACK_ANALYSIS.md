# Madoka 插件 - 用户反馈诊断与优化方案

## 📋 目录

1. [问题验证与诊断](#问题验证与诊断)
2. [优化建议与技术方案](#优化建议与技术方案)
3. [机制说明](#机制说明)
4. [优先级排序](#优先级排序)
5. [迭代路线图](#迭代路线图)

---

## 问题验证与诊断

### 1. 界面显示问题：输出内容时页面被挤压，排版不美观

**✅ 问题存在**

**代码验证**：
- `src/sidepanel/components/Message.tsx:80`：消息气泡使用 `max-w-[85%]`
- `src/sidepanel/components/MessageList.tsx:26`：容器使用 `overflow-y-auto`，但缺少 `word-break` 处理
- `src/sidepanel/index.css:411-414`：`.markdown-content` 缺少长文本换行处理

**根本原因**：
1. **长文本不换行**：Markdown 内容中的长 URL、代码块、表格可能导致横向溢出
2. **固定最大宽度**：`max-w-[85%]` 在小屏幕上可能导致内容过窄
3. **缺少响应式处理**：没有针对不同屏幕尺寸的适配

**影响范围**：
- 所有 AI 回答消息
- 包含长 URL 的搜索结果
- 代码块和表格内容

---

### 2. 交互体验问题：搜索时弹出多个标签页，很快又自动关闭

**✅ 问题存在**

**代码验证**：
- `src/background/search.ts:135-138`：创建后台标签页 `chrome.tabs.create({ active: false })`
- `src/background/search.ts:315`：搜索完成后立即关闭 `chrome.tabs.remove(tab.id!)`
- `src/background/search.ts:658-691`：并行获取多个页面内容，每个都会创建临时标签页

**根本原因**：
1. **后台标签页创建**：每个搜索结果都会创建一个后台标签页获取内容
2. **无用户感知**：标签页在后台创建和关闭，用户看不到过程
3. **并行执行**：5 个结果同时创建 5 个标签页，可能造成浏览器卡顿

**影响范围**：
- 所有搜索操作
- 用户可能误以为浏览器卡死
- 无法了解搜索进度

---

### 3. 机制疑问：筛选搜索结果页面的具体机制和规则

**✅ 需要说明**

**当前实现逻辑**（`src/background/search.ts:616-710`）：

```typescript
// 1. 执行搜索（真实标签页方案）
const searchData = await performSearchInRealTab(query, engine)

// 2. DOM 解析搜索结果（优先）
let results = searchData.searchResults.map(...)

// 3. 如果 DOM 解析失败，使用正则表达式备用方案
if (results.length === 0) {
  results = regexParseSearch(searchData.html, engine)
}

// 4. 还原 Bing Tracking Links
results = normalizeSearchResultLinks(results, engine)

// 5. 限制结果数量（关键）
results = results.slice(0, maxResults)  // 默认 5 个

// 6. 并行获取每个结果的内容
const contentPromises = results.map(async (result) => {
  const html = await fetchPageInRealTab(result.link)  // 每个都创建临时标签页
  // ... 解析内容
})
```

**筛选规则**：
1. **数量限制**：固定取前 `maxResults` 个结果（默认 5 个，可配置）
2. **无质量筛选**：不根据相关性评分、来源可信度等筛选
3. **固定顺序**：使用搜索引擎返回的原始顺序
4. **无去重机制**：可能包含重复或相似结果

**潜在缺陷**：
- ❌ 固定数量，不根据查询类型调整
- ❌ 无结果质量评估
- ❌ 无去重逻辑
- ❌ 无失败重试机制

---

### 4. 体验优化需求：添加进度条，让搜索进度可视化

**✅ 问题存在**

**代码验证**：
- `src/sidepanel/context/ChatContext.tsx:899`：只有文本状态 `SET_SEARCH_STATUS`
- `src/sidepanel/components/Composer.tsx:280-293`：显示 `searchStatus` 文本，无进度条
- `src/background/search.ts`：无进度上报机制

**根本原因**：
1. **无进度追踪**：搜索过程不报告进度百分比
2. **无阶段划分**：不区分"搜索中"、"解析中"、"获取内容中"等阶段
3. **无可视化组件**：UI 中缺少进度条组件

---

### 5. 交互体验问题：一旦开始输出就无法停止

**✅ 问题存在**

**代码验证**：
- `src/sidepanel/components/composer/Composer.tsx:324`：输入框在 `isResponding` 时被禁用
- `src/sidepanel/components/composer/Composer.tsx:485`：发送按钮在 `isResponding` 时禁用
- `src/background/index.ts:474-481`：流式响应无取消机制
- `src/background/api.ts:108-167`：`callTongyiAPI` 使用 `fetch`，无 AbortController

**根本原因**：
1. **无取消机制**：流式请求无法中断
2. **UI 无停止按钮**：用户无法主动停止
3. **状态锁定**：`isResponding` 期间完全禁用输入

---

### 6. 机制疑问：Chat 模式下的搜索策略是否是固定搜索 5 个页面

**✅ 问题存在**

**代码验证**：
- `src/shared/types.ts:50`：`DEFAULT_CONFIG.maxResults: 5`
- `src/background/search.ts:625-626`：使用配置的 `maxResults`，默认 5
- `src/background/search.ts:656`：`results.slice(0, maxResults)` 固定截取
- `src/background/search.ts:701`：如果所有结果获取失败，返回空数组

**当前策略**：
1. **固定数量**：默认搜索 5 个结果（可在设置中修改）
2. **无动态调整**：不根据查询复杂度、结果质量调整数量
3. **失败处理**：如果某个结果获取失败，使用 `snippet` 作为降级，但不会重试或增加数量

**潜在问题**：
- ❌ 简单查询也搜索 5 个，浪费资源
- ❌ 复杂查询可能 5 个不够
- ❌ 无结果时直接返回空，不尝试其他策略

---

## 优化建议与技术方案

### 1. 修复界面排版问题

**优先级**：🔴 高

**技术方案**：

#### 1.1 修复消息气泡样式

**文件**：`src/sidepanel/components/Message.tsx`

```typescript
// 修改前
<div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm">

// 修改后
<div className="max-w-[min(85%,800px)] rounded-2xl px-4 py-2.5 text-sm break-words overflow-wrap-anywhere">
```

#### 1.2 增强 Markdown 内容样式

**文件**：`src/sidepanel/index.css`

```css
/* 在 .markdown-content 中添加 */
.markdown-content {
  line-height: 1.6;
  color: inherit;
  word-break: break-word;        /* 新增 */
  overflow-wrap: anywhere;       /* 新增 */
  hyphens: auto;                 /* 新增 */
}

/* 代码块处理 */
.markdown-content pre {
  background: var(--code-bg);
  padding: 1em;
  border-radius: 8px;
  overflow-x: auto;              /* 已有，确保保留 */
  margin-bottom: 0.75em;
  max-width: 100%;               /* 新增 */
}

/* 表格处理 */
.markdown-content table {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  display: block;                /* 新增 */
}

/* 链接处理 */
.markdown-content a {
  color: var(--accent-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
  word-break: break-all;         /* 新增：长 URL 换行 */
}
```

#### 1.3 响应式优化

**文件**：`src/sidepanel/components/MessageList.tsx`

```typescript
// 修改容器样式
<div
  ref={containerRef}
  className="h-full overflow-y-auto px-4 py-4 hide-scrollbar show-scrollbar-on-hover"
  style={{ 
    // 确保内容不溢出
    minWidth: 0,
    maxWidth: '100%'
  }}
>
```

**预期效果**：
- ✅ 长文本自动换行
- ✅ 代码块和表格可横向滚动
- ✅ 长 URL 正确换行
- ✅ 响应式适配不同屏幕

---

### 2. 优化搜索标签页体验

**优先级**：🟡 中

**技术方案**：

#### 2.1 添加搜索进度通知

**文件**：`src/background/search.ts`

```typescript
// 添加进度回调类型
interface SearchProgress {
  stage: 'searching' | 'parsing' | 'fetching' | 'reading'
  current: number
  total: number
  message: string
}

// 修改 searchAndRead 函数签名
export async function searchAndRead(
  query: string,
  options: {
    tabId?: number
    engine?: SearchEngine
    maxResults?: number
    onProgress?: (progress: SearchProgress) => void  // 新增
  } = {}
): Promise<{ query: string; engine: SearchEngine; results: SearchResult[] }> {
  // ... 现有代码

  // 1. 执行搜索
  if (onProgress) {
    onProgress({ stage: 'searching', current: 0, total: 1, message: '正在搜索...' })
  }
  const searchData = await performSearchInRealTab(query, engine)

  // 2. 解析结果
  if (onProgress) {
    onProgress({ stage: 'parsing', current: 0, total: 1, message: '解析搜索结果...' })
  }
  // ... 解析逻辑

  // 3. 获取内容（带进度）
  const contentPromises = results.map(async (result, index) => {
    if (onProgress) {
      onProgress({ 
        stage: 'fetching', 
        current: index + 1, 
        total: results.length, 
        message: `正在获取内容 (${index + 1}/${results.length}): ${result.title.slice(0, 30)}...` 
      })
    }
    // ... 获取内容
  })
}
```

#### 2.2 在 UI 中显示进度

**文件**：`src/sidepanel/components/Composer.tsx`

```typescript
// 添加进度条组件
function SearchProgressBar({ progress }: { progress: SearchProgress }) {
  const percentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0
  
  return (
    <div className="composer-search-progress">
      <div className="composer-progress-bar">
        <div 
          className="composer-progress-fill" 
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="composer-progress-text">
        {progress.message} ({progress.current}/{progress.total})
      </div>
    </div>
  )
}

// 在 Composer 中使用
{searchProgress && <SearchProgressBar progress={searchProgress} />}
```

#### 2.3 优化标签页创建策略

**文件**：`src/background/search.ts`

```typescript
// 方案 A：串行获取（避免同时创建多个标签页）
async function fetchResultsSequentially(
  results: SearchResult[],
  onProgress?: (progress: SearchProgress) => void
): Promise<SearchResult[]> {
  const fetchedResults: SearchResult[] = []
  
  for (let i = 0; i < results.length; i++) {
    const result = results[i]
    
    if (onProgress) {
      onProgress({
        stage: 'fetching',
        current: i + 1,
        total: results.length,
        message: `正在获取: ${result.title.slice(0, 30)}...`
      })
    }
    
    try {
      const html = await fetchPageInRealTab(result.link)
      // ... 解析内容
      fetchedResults.push({ ...result, fullContent: content })
    } catch (e) {
      console.warn(`获取失败: ${result.link}`, e)
      fetchedResults.push({ ...result, fullContent: result.snippet })
    }
  }
  
  return fetchedResults
}

// 方案 B：限制并发数（推荐）
async function fetchResultsWithConcurrency(
  results: SearchResult[],
  concurrency: number = 2,  // 最多同时 2 个标签页
  onProgress?: (progress: SearchProgress) => void
): Promise<SearchResult[]> {
  const fetchedResults: SearchResult[] = []
  const queue = [...results]
  
  const workers = Array(concurrency).fill(null).map(async () => {
    while (queue.length > 0) {
      const result = queue.shift()!
      const index = results.indexOf(result)
      
      if (onProgress) {
        onProgress({
          stage: 'fetching',
          current: index + 1,
          total: results.length,
          message: `正在获取: ${result.title.slice(0, 30)}...`
        })
      }
      
      try {
        const html = await fetchPageInRealTab(result.link)
        // ... 解析
        fetchedResults[index] = { ...result, fullContent: content }
      } catch (e) {
        fetchedResults[index] = { ...result, fullContent: result.snippet }
      }
    }
  })
  
  await Promise.all(workers)
  return fetchedResults
}
```

**预期效果**：
- ✅ 用户可看到搜索进度
- ✅ 减少同时创建的标签页数量
- ✅ 更好的用户体验

---

### 3. 改进搜索结果筛选机制

**优先级**：🟡 中

**技术方案**：

#### 3.1 动态调整结果数量

**文件**：`src/background/search.ts`

```typescript
// 根据查询类型动态调整数量
function determineMaxResults(query: string, defaultMax: number): number {
  // 简单查询（短句、单关键词）：3 个
  if (query.split(/\s+/).length <= 2) {
    return 3
  }
  
  // 复杂查询（长句、多关键词）：7 个
  if (query.split(/\s+/).length > 8) {
    return 7
  }
  
  // 默认：5 个
  return defaultMax
}

// 在 searchAndRead 中使用
const dynamicMaxResults = determineMaxResults(query, maxResults)
results = results.slice(0, dynamicMaxResults)
```

#### 3.2 添加结果质量评分

**文件**：`src/background/search.ts`

```typescript
interface ScoredResult extends SearchResult {
  score: number
  reasons: string[]
}

function scoreSearchResult(result: SearchResult, query: string): ScoredResult {
  let score = 0
  const reasons: string[] = []
  const queryLower = query.toLowerCase()
  const titleLower = result.title.toLowerCase()
  const snippetLower = result.snippet.toLowerCase()
  
  // 标题匹配度（40 分）
  const titleMatch = calculateMatchScore(queryLower, titleLower)
  score += titleMatch * 40
  if (titleMatch > 0.8) reasons.push('标题高度相关')
  
  // 摘要匹配度（30 分）
  const snippetMatch = calculateMatchScore(queryLower, snippetLower)
  score += snippetMatch * 30
  if (snippetMatch > 0.7) reasons.push('摘要相关')
  
  // 来源可信度（20 分）
  const domainScore = getDomainCredibilityScore(result.link)
  score += domainScore * 20
  if (domainScore > 0.8) reasons.push('来源可信')
  
  // 结果位置（10 分，越靠前越高）
  const positionScore = Math.max(0, 1 - (result.position - 1) * 0.1)
  score += positionScore * 10
  
  return { ...result, score, reasons }
}

function calculateMatchScore(query: string, text: string): number {
  const queryWords = query.split(/\s+/).filter(w => w.length > 2)
  const matchedWords = queryWords.filter(word => text.includes(word))
  return matchedWords.length / queryWords.length
}

// 使用评分排序
const scoredResults = results.map(r => scoreSearchResult(r, query))
  .sort((a, b) => b.score - a.score)
  .slice(0, maxResults)
```

#### 3.3 添加去重机制

**文件**：`src/background/search.ts`

```typescript
function deduplicateResults(results: SearchResult[]): SearchResult[] {
  const seen = new Set<string>()
  const deduplicated: SearchResult[] = []
  
  for (const result of results) {
    // 提取域名作为去重键
    try {
      const url = new URL(result.link)
      const domain = url.hostname.replace(/^www\./, '')
      
      // 如果域名已存在，跳过（保留第一个）
      if (seen.has(domain)) {
        continue
      }
      
      seen.add(domain)
      deduplicated.push(result)
    } catch {
      // URL 解析失败，使用完整 URL
      if (!seen.has(result.link)) {
        seen.add(result.link)
        deduplicated.push(result)
      }
    }
  }
  
  return deduplicated
}

// 在 searchAndRead 中使用
results = deduplicateResults(results)
```

**预期效果**：
- ✅ 根据查询复杂度动态调整数量
- ✅ 优先显示高质量结果
- ✅ 避免重复来源

---

### 4. 添加搜索进度条

**优先级**：🟡 中

**技术方案**：

#### 4.1 扩展消息类型

**文件**：`src/shared/types.ts`

```typescript
export interface SearchProgressMessage {
  action: 'searchProgress'
  stage: 'searching' | 'parsing' | 'fetching' | 'reading'
  current: number
  total: number
  message: string
  percentage: number
}
```

#### 4.2 在 Background 中发送进度

**文件**：`src/background/index.ts`

```typescript
// 修改 handleSmartChatRequest
if (request.action === 'smartChat') {
  handleSmartChatRequest(request, sender, (progress) => {
    // 发送进度更新
    sendToUI({
      action: 'searchProgress',
      ...progress,
      percentage: progress.total > 0 
        ? Math.round((progress.current / progress.total) * 100) 
        : 0
    })
  })
  return true
}
```

#### 4.3 创建进度条组件

**文件**：`src/sidepanel/components/SearchProgressBar.tsx`（新建）

```typescript
import { motion } from 'framer-motion'
import type { SearchProgressMessage } from '../../shared/types'

interface SearchProgressBarProps {
  progress: SearchProgressMessage
}

export function SearchProgressBar({ progress }: SearchProgressBarProps) {
  const stageLabels = {
    searching: '🔍 搜索中',
    parsing: '📊 解析中',
    fetching: '📥 获取内容',
    reading: '📖 读取中'
  }
  
  return (
    <motion.div
      className="search-progress-container"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <div className="search-progress-header">
        <span className="search-progress-stage">
          {stageLabels[progress.stage]}
        </span>
        <span className="search-progress-text">
          {progress.message}
        </span>
        <span className="search-progress-percentage">
          {progress.percentage}%
        </span>
      </div>
      
      <div className="search-progress-bar-wrapper">
        <motion.div
          className="search-progress-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${progress.percentage}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </div>
      
      {progress.total > 0 && (
        <div className="search-progress-count">
          {progress.current} / {progress.total}
        </div>
      )}
    </motion.div>
  )
}
```

#### 4.4 添加样式

**文件**：`src/sidepanel/index.css`

```css
.search-progress-container {
  padding: 12px 16px;
  margin-bottom: 8px;
  background: var(--bg-tertiary);
  border-radius: 8px;
  border: 1px solid var(--border-primary);
}

.search-progress-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
}

.search-progress-stage {
  font-weight: 600;
  color: var(--accent-primary);
}

.search-progress-text {
  flex: 1;
  color: var(--text-secondary);
}

.search-progress-percentage {
  font-weight: 600;
  color: var(--text-primary);
}

.search-progress-bar-wrapper {
  width: 100%;
  height: 6px;
  background: var(--bg-secondary);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 4px;
}

.search-progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent-primary), var(--accent-secondary));
  border-radius: 3px;
  transition: width 0.3s ease;
}

.search-progress-count {
  font-size: 11px;
  color: var(--text-muted);
  text-align: right;
}
```

**预期效果**：
- ✅ 可视化搜索进度
- ✅ 显示当前阶段和百分比
- ✅ 提升用户体验

---

### 5. 添加停止输出功能

**优先级**：🔴 高

**技术方案**：

#### 5.1 添加 AbortController 支持

**文件**：`src/background/api.ts`

```typescript
// 存储当前的 AbortController
const activeRequests = new Map<string, AbortController>()

export async function callTongyiAPI(
  messages: ChatMessage[],
  onChunk?: (chunk: string, content: string) => void,
  requestId?: string  // 新增：请求 ID
): Promise<string> {
  const config = await getConfig()
  
  // 创建 AbortController
  const abortController = new AbortController()
  if (requestId) {
    activeRequests.set(requestId, abortController)
  }
  
  try {
    const response = await fetch(config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        stream: true,
      }),
      signal: abortController.signal,  // 新增
    })
    
    // ... 现有流式处理逻辑
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      console.log('[Madoka BG] Request aborted')
      throw new Error('Request cancelled by user')
    }
    throw e
  } finally {
    if (requestId) {
      activeRequests.delete(requestId)
    }
  }
}

// 新增：取消请求函数
export function cancelTongyiAPI(requestId: string): boolean {
  const controller = activeRequests.get(requestId)
  if (controller) {
    controller.abort()
    activeRequests.delete(requestId)
    return true
  }
  return false
}
```

#### 5.2 在 Background 中处理取消消息

**文件**：`src/background/index.ts`

```typescript
// 存储当前请求 ID
let currentRequestId: string | null = null

if (request.action === 'smartChat') {
  currentRequestId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  handleSmartChatRequest(request, sender, currentRequestId)
  return true
}

// 新增：取消请求
if (request.action === 'cancelRequest') {
  if (currentRequestId) {
    cancelTongyiAPI(currentRequestId)
    currentRequestId = null
    sendToUI({ action: 'requestCancelled' })
  }
  return true
}
```

#### 5.3 在 UI 中添加停止按钮

**文件**：`src/sidepanel/components/composer/Composer.tsx`

```typescript
// 添加停止按钮
{isResponding && (
  <button
    className="composer-stop-btn"
    onClick={handleStop}
    type="button"
    title="停止生成"
  >
    <StopIcon />
  </button>
)}

// 处理停止
const handleStop = useCallback(() => {
  chrome.runtime.sendMessage({ action: 'cancelRequest' })
  // 更新状态
  dispatch({ type: 'SET_STATUS', payload: 'idle' })
  dispatch({ type: 'SET_SEARCH_STATUS', payload: null })
}, [dispatch])
```

#### 5.4 添加停止按钮样式

**文件**：`src/sidepanel/index.css`

```css
.composer-stop-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-danger);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: opacity 0.15s, transform 0.15s;
}

.composer-stop-btn:hover {
  opacity: 0.9;
  transform: scale(1.02);
}

.composer-stop-btn:active {
  transform: scale(0.98);
}
```

**预期效果**：
- ✅ 用户可以随时停止输出
- ✅ 请求被正确取消
- ✅ UI 状态正确更新

---

### 6. 优化搜索策略

**优先级**：🟡 中

**技术方案**：

#### 6.1 智能结果数量调整

**文件**：`src/background/search.ts`

```typescript
// 根据查询类型和结果质量动态调整
async function determineOptimalResultCount(
  query: string,
  initialResults: SearchResult[],
  defaultMax: number
): Promise<number> {
  // 如果初始结果少于默认值，直接返回
  if (initialResults.length < defaultMax) {
    return initialResults.length
  }
  
  // 分析查询复杂度
  const queryComplexity = analyzeQueryComplexity(query)
  
  // 简单查询：3 个
  if (queryComplexity === 'simple') {
    return 3
  }
  
  // 中等查询：5 个（默认）
  if (queryComplexity === 'medium') {
    return defaultMax
  }
  
  // 复杂查询：7-10 个
  if (queryComplexity === 'complex') {
    return Math.min(10, initialResults.length)
  }
  
  return defaultMax
}

function analyzeQueryComplexity(query: string): 'simple' | 'medium' | 'complex' {
  const wordCount = query.split(/\s+/).length
  const hasQuestionWords = /^(what|how|why|when|where|who|which)/i.test(query)
  const hasMultipleTopics = query.split(/[,\s]+(and|or|vs|versus)/i).length > 1
  
  if (wordCount <= 3 && !hasQuestionWords) {
    return 'simple'
  }
  
  if (wordCount > 10 || hasMultipleTopics) {
    return 'complex'
  }
  
  return 'medium'
}
```

#### 6.2 添加失败重试机制

**文件**：`src/background/search.ts`

```typescript
async function fetchPageWithRetry(
  url: string,
  maxRetries: number = 2
): Promise<string> {
  let lastError: Error | null = null
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fetchPageInRealTab(url)
    } catch (e) {
      lastError = e as Error
      if (attempt < maxRetries) {
        // 指数退避
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
      }
    }
  }
  
  throw lastError || new Error('Failed to fetch page')
}

// 在 searchAndRead 中使用
const contentPromises = results.map(async (result, index) => {
  try {
    const html = await fetchPageWithRetry(result.link)
    // ... 解析
  } catch (e) {
    // 使用 snippet 作为降级
    return { ...result, fullContent: result.snippet }
  }
})
```

#### 6.3 改进无结果处理

**文件**：`src/background/search.ts`

```typescript
// 如果所有结果获取失败，尝试备用策略
if (finalResults.length === 0 || finalResults.every(r => !r.fullContent)) {
  console.warn('[Madoka BG] 所有结果获取失败，尝试备用策略')
  
  // 策略 1：使用 snippet 作为内容
  const fallbackResults = results.map(r => ({
    ...r,
    fullContent: r.snippet || '无法获取完整内容'
  }))
  
  // 策略 2：如果 snippet 也空，返回错误信息
  if (fallbackResults.every(r => !r.fullContent || r.fullContent === '无法获取完整内容')) {
    throw new Error('搜索成功，但无法获取任何内容。请检查网络连接或稍后重试。')
  }
  
  return {
    query,
    engine,
    results: fallbackResults,
  }
}
```

**预期效果**：
- ✅ 根据查询复杂度调整结果数量
- ✅ 失败时自动重试
- ✅ 更好的降级策略

---

## 机制说明

### 当前搜索结果筛选机制

**详细流程**：

1. **搜索执行**（`performSearchInRealTab`）
   - 打开搜索引擎首页
   - 在搜索框输入查询词
   - 触发搜索，等待结果页加载
   - 在页面内用 DOM API 解析结果

2. **结果解析**（`searchAndRead`）
   - 优先使用 DOM 解析（`searchData.searchResults`）
   - 如果 DOM 解析失败，使用正则表达式备用方案
   - 还原 Bing Tracking Links 为真实 URL

3. **数量限制**（`results.slice(0, maxResults)`）
   - 固定截取前 `maxResults` 个结果（默认 5）
   - 不进行质量评估或去重

4. **内容获取**（并行）
   - 为每个结果创建临时后台标签页
   - 获取页面 HTML
   - 使用 Content Script 解析内容（Readability）
   - 如果解析失败，使用简单文本提取

5. **超时处理**
   - 每个结果获取超时 15 秒
   - 超时后使用 `snippet` 作为降级

**潜在缺陷**：

1. ❌ **固定数量**：不根据查询类型调整
2. ❌ **无质量筛选**：不评估结果相关性
3. ❌ **无去重**：可能包含重复来源
4. ❌ **无重试**：失败后直接降级
5. ❌ **并行过多**：同时创建多个标签页

---

### Chat 模式搜索策略

**当前实现**：

1. **固定数量**：默认搜索 5 个结果（`DEFAULT_CONFIG.maxResults: 5`）
2. **无动态调整**：所有查询都使用相同数量
3. **失败处理**：如果获取失败，使用 `snippet`，但不重试

**改进方向**：

1. ✅ **动态调整**：根据查询复杂度调整数量
2. ✅ **质量优先**：优先获取高质量结果
3. ✅ **智能重试**：失败时自动重试
4. ✅ **降级策略**：多级降级（完整内容 → snippet → 错误提示）

---

## 优先级排序

### 🔴 高优先级（立即修复）

1. **修复界面排版问题**
   - **影响**：直接影响用户体验，所有用户都会遇到
   - **工作量**：2-3 小时
   - **风险**：低

2. **添加停止输出功能**
   - **影响**：用户无法中断长时间输出，体验差
   - **工作量**：4-6 小时
   - **风险**：中（需要处理请求取消和状态同步）

### 🟡 中优先级（近期优化）

3. **添加搜索进度条**
   - **影响**：提升搜索体验，让用户了解进度
   - **工作量**：3-4 小时
   - **风险**：低

4. **优化搜索标签页体验**
   - **影响**：减少浏览器卡顿，提升性能
   - **工作量**：4-5 小时
   - **风险**：中（需要测试并发控制）

5. **改进搜索结果筛选机制**
   - **影响**：提升搜索质量，减少无效结果
   - **工作量**：6-8 小时
   - **风险**：中（需要测试评分算法）

6. **优化搜索策略**
   - **影响**：更智能的结果数量调整
   - **工作量**：5-6 小时
   - **风险**：低

### 🟢 低优先级（长期优化）

7. **添加结果质量评分系统**
   - **影响**：进一步提升搜索质量
   - **工作量**：8-10 小时
   - **风险**：中（需要调优评分算法）

8. **添加搜索结果缓存**
   - **影响**：提升重复查询性能
   - **工作量**：4-6 小时
   - **风险**：低

---

## 迭代路线图

### 第一阶段：紧急修复（1-2 周）

**目标**：修复严重影响用户体验的问题

**交付物**：
1. ✅ 修复界面排版问题（消息气泡、Markdown 内容）
2. ✅ 添加停止输出功能（AbortController + UI 按钮）

**验收标准**：
- 长文本正确换行，无横向溢出
- 用户可以随时停止 AI 输出
- 停止后状态正确更新

---

### 第二阶段：体验优化（2-3 周）

**目标**：提升搜索和交互体验

**交付物**：
1. ✅ 添加搜索进度条（可视化进度）
2. ✅ 优化搜索标签页体验（限制并发、进度通知）
3. ✅ 改进搜索结果筛选（动态数量、去重）

**验收标准**：
- 搜索过程有清晰的进度显示
- 同时创建的标签页不超过 2 个
- 搜索结果无重复，数量合理

---

### 第三阶段：智能优化（3-4 周）

**目标**：提升搜索质量和智能化

**交付物**：
1. ✅ 优化搜索策略（动态调整、失败重试）
2. ✅ 添加结果质量评分（可选）
3. ✅ 添加搜索结果缓存（可选）

**验收标准**：
- 简单查询搜索 3 个结果，复杂查询搜索 7-10 个
- 失败时自动重试，提升成功率
- 搜索质量明显提升

---

### 第四阶段：测试与优化（1 周）

**目标**：全面测试和性能优化

**交付物**：
1. ✅ 单元测试覆盖核心功能
2. ✅ 性能测试和优化
3. ✅ 用户反馈收集和迭代

**验收标准**：
- 所有功能通过测试
- 性能指标达标
- 用户满意度提升

---

## 总结

本次优化涵盖了用户反馈的所有问题，按照优先级和迭代路线逐步实施。重点关注：

1. **用户体验**：修复排版、添加进度条、支持停止
2. **性能优化**：限制并发、优化标签页使用
3. **智能化**：动态调整、质量评分、失败重试

预计总工作量：**30-40 小时**，分 4 个阶段，**6-8 周**完成。

---

*文档生成时间：2026-01-24*  
*版本：v1.0*
