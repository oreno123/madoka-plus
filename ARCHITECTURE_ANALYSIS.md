# Madoka 浏览器插件 - 架构分析文档

## 📋 目录

1. [全局架构总览](#全局架构总览)
2. [技术栈与核心能力](#技术栈与核心能力)
3. [目录结构详解](#目录结构详解)
4. [核心模块分析](#核心模块分析)
5. [模块协作流程](#模块协作流程)
6. [数据流转逻辑](#数据流转逻辑)
7. [技术亮点](#技术亮点)
8. [潜在问题与优化建议](#潜在问题与优化建议)

---

## 全局架构总览

### 项目定位

**Madoka** 是一个基于 **Manifest V3** 的 Chrome 浏览器插件，定位为"智能搜索助手"，核心能力包括：

1. **智能对话**：基于通义千问（Tongyi）API 的 AI 对话系统
2. **联网搜索**：支持 Google/Bing 搜索引擎，自动判断是否需要搜索
3. **页面理解**：使用 Jina Reader 技术提取页面核心内容
4. **浏览器自动化**：Action Space 系统，可识别并执行页面交互操作
5. **上下文引用**：支持引用标签页、书签、历史记录作为对话上下文

### 架构模式

采用 **分层架构 + 消息传递模式**：

```
┌─────────────────────────────────────────┐
│         Side Panel (React UI)          │  ← 用户界面层
├─────────────────────────────────────────┤
│      Background Service Worker          │  ← 业务逻辑层
├─────────────────────────────────────────┤
│         Content Scripts                 │  ← DOM 操作层
├─────────────────────────────────────────┤
│         Shared Types/Utils              │  ← 共享层
└─────────────────────────────────────────┘
```

---

## 技术栈与核心能力

### 核心技术栈

| 类别 | 技术选型 | 版本/说明 |
|------|---------|----------|
| **构建工具** | Vite | ^5.0.0 |
| **插件框架** | @crxjs/vite-plugin | ^2.0.0-beta.23 |
| **前端框架** | React | ^18.2.0 |
| **UI 动画** | framer-motion | ^11.0.0 |
| **样式方案** | Tailwind CSS | ^3.4.0 |
| **类型系统** | TypeScript | ^5.4.0 |
| **Markdown 处理** | marked | ^12.0.0 |
| **HTML 解析** | @mozilla/readability | ^0.5.0 |
| **HTML→Markdown** | turndown | ^7.1.2 |

### 核心能力定位

1. **智能搜索决策**：使用 AI 分析用户问题，自动判断是否需要联网搜索
2. **真实标签页搜索**：通过模拟用户行为（打开首页→输入→提交）避免被识别为爬虫
3. **流式响应**：支持 AI 回答的实时流式输出
4. **Action Space**：页面元素识别与自动化执行系统
5. **上下文感知**：支持 `@` 引用标签页、书签、历史记录

---

## 目录结构详解

### 根目录结构

```
Madoka-main/
├── src/                    # 源代码目录
│   ├── background/         # Background Service Worker
│   ├── content/           # Content Scripts
│   ├── sidepanel/         # Side Panel UI (React)
│   ├── shared/            # 共享类型与工具
│   └── manifest.json      # Manifest V3 配置
├── public/                # 静态资源
│   └── icons/            # 插件图标
├── package.json          # 依赖配置
├── vite.config.ts        # Vite 构建配置
├── tsconfig.json         # TypeScript 配置
└── tailwind.config.js    # Tailwind 配置
```

### src/ 子目录详解

#### 1. `background/` - 后台服务层

**职责**：处理所有业务逻辑、API 调用、消息路由

| 文件 | 职责 |
|------|------|
| `index.ts` | 消息路由中心，处理来自 sidepanel/content 的所有消息 |
| `api.ts` | 通义千问 API 封装，包含智能搜索决策、关键词提取、提示词优化 |
| `search.ts` | 搜索引擎集成（Google/Bing），真实标签页搜索实现 |
| `context.ts` | 浏览器上下文 API（标签页、书签、历史记录） |
| `config.ts` | 配置管理（API Key、模型、搜索引擎等） |

**核心特性**：
- 使用 `chrome.runtime.onMessage` 作为消息总线
- 支持异步消息处理（返回 `true` 保持通道打开）
- 智能搜索：AI 分析是否需要搜索，自动提取关键词

#### 2. `content/` - 内容脚本层

**职责**：在目标网页中执行 DOM 操作、页面解析、Action 执行

| 文件 | 职责 |
|------|------|
| `index.ts` | Content Script 入口，消息监听与路由 |
| `reader.ts` | 页面内容提取（基于 @mozilla/readability） |
| `parser.ts` | 搜索结果页面解析（Google/Bing） |
| `action-parser.ts` | Action Space 提取器（识别可交互元素） |
| `action-executor.ts` | Action 执行器（点击、输入、提交等） |

**核心特性**：
- 防止重复初始化（检查 `window.MadokaContentInitialized`）
- 模块懒加载机制（等待 Reader/ActionParser 加载）
- 支持 iframe 检测（跳过 iframe 环境）

#### 3. `sidepanel/` - 用户界面层

**职责**：React 组件、状态管理、用户交互

```
sidepanel/
├── App.tsx                    # 根组件，模式切换（Chat/Agent）
├── main.tsx                   # React 入口
├── index.html                 # HTML 模板
├── components/                # UI 组件
│   ├── MessageList.tsx       # 消息列表
│   ├── Composer.tsx          # 输入框（支持 @ 引用）
│   ├── ActionPlan.tsx        # Agent 模式：操作计划面板
│   ├── SettingsPanel.tsx     # 设置面板
│   ├── composer/             # 输入相关组件
│   │   ├── ContextPicker.tsx # @ 引用选择器
│   │   └── PromptTemplateManager.tsx
│   └── layout/               # 布局组件
│       ├── Sidebar.tsx      # 侧边栏（对话历史）
│       └── ModeSwitch.tsx   # Chat/Agent 模式切换
├── context/
│   └── ChatContext.tsx       # React Context（全局状态）
└── hooks/                    # 自定义 Hooks
    ├── useChat.ts           # 聊天逻辑
    ├── usePageReader.ts     # 页面读取
    ├── useSettings.ts       # 设置管理
    └── useTheme.ts          # 主题切换
```

**核心特性**：
- **双模式设计**：Chat 模式（对话）vs Agent 模式（自动化）
- **流式响应**：实时显示 AI 回答
- **上下文引用**：`@` 符号触发标签页/书签/历史记录选择
- **提示词模板**：支持保存和复用提示词模板

#### 4. `shared/` - 共享层

**职责**：类型定义、消息协议、常量、工具函数

| 文件 | 职责 |
|------|------|
| `types.ts` | 基础类型定义（Message、SearchResult、AppConfig 等） |
| `action-types.ts` | Action Space 类型系统（Action、ActionSpace、ActionResult） |
| `context-types.ts` | 上下文引用类型（TabRef、BookmarkRef、HistoryRef） |
| `messaging.ts` | Chrome 消息 API 封装 |
| `constants.ts` | 系统常量（SYSTEM_PROMPT 等） |
| `prompt-templates.ts` | 提示词模板定义 |

**设计亮点**：
- 严格的类型系统，确保跨模块类型安全
- 统一的消息协议，便于扩展

---

## 核心模块分析

### 1. Background Service Worker (`background/index.ts`)

**消息处理架构**：

```typescript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 根据 request.action 路由到不同处理器
  if (request.action === 'chat') { ... }
  if (request.action === 'smartChat') { ... }
  if (request.action === 'search') { ... }
  // ... 更多 action
  return true  // 保持通道打开，支持异步响应
})
```

**核心消息类型**：

| Action | 来源 | 功能 |
|--------|------|------|
| `chat` / `smartChat` | sidepanel | 发起对话（smartChat 支持自动搜索决策） |
| `search` | sidepanel | 手动触发搜索 |
| `readPage` | sidepanel | 读取当前页面内容 |
| `extractActionSpace` | sidepanel | 提取页面 Action Space |
| `executeAction` | sidepanel | 执行 Action |
| `getTabs` / `getBookmarks` / `getHistory` | sidepanel | 获取浏览器上下文 |
| `resolveContext` | sidepanel | 解析上下文引用内容 |
| `optimizePrompt` | sidepanel | 优化用户提示词 |

### 2. 智能搜索系统 (`background/api.ts`)

**智能搜索决策流程**：

```
用户输入
  ↓
快速检查（显式命令、简单对话）
  ↓
AI 分析（analyzeSearchNeed）
  ├─ needsSearch: true  → 提取关键词 → 执行搜索
  └─ needsSearch: false → 直接回答
```

**关键函数**：

- `analyzeSearchNeed(message)`: 使用 AI 判断是否需要搜索
- `extractSearchKeywords(message)`: AI 提取优化后的搜索关键词
- `callTongyiAPI(messages, onChunk)`: 流式调用通义千问 API
- `callTongyiAPIForOptimize(input)`: 提示词优化（CO-STAR 框架）

### 3. 真实标签页搜索 (`background/search.ts`)

**设计理念**：避免被搜索引擎识别为爬虫

**实现方案**：

```typescript
// 1. 打开搜索引擎首页（非搜索结果页）
const tab = await chrome.tabs.create({ url: homepageUrl, active: false })

// 2. 等待首页加载
await waitForTabLoad(tab.id)

// 3. 注入脚本：在搜索框输入并触发搜索
await chrome.scripting.executeScript({
  target: { tabId: tab.id },
  func: (query) => {
    const input = document.querySelector('input[name="q"]')
    input.value = query
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  },
  args: [query]
})

// 4. 等待搜索结果页加载
await waitForNavigation(tab.id, '/search')

// 5. 在页面内用 DOM API 解析搜索结果（而非正则）
const results = await chrome.scripting.executeScript({
  target: { tabId: tab.id },
  func: () => {
    // 使用 document.querySelectorAll 解析
  }
})

// 6. 关闭标签页
await chrome.tabs.remove(tab.id)
```

**优势**：
- 模拟真实用户行为，降低被识别风险
- 获得完整搜索结果（包括个性化结果）
- 支持动态内容（SPA 页面）

### 4. Action Space 系统

**概念**：将网页中的可交互元素抽象为"Action"，形成"Action Space"

**Action 类型**：

```typescript
type ActionType = 'click' | 'input' | 'select' | 'toggle' | 'navigate' | 'submit' | 'generic'
```

**Action 结构**：

```typescript
interface Action {
  actionId: string           // 唯一标识：act_v1_0
  type: ActionType
  label: string             // 人类可读标签
  selector: string          // CSS 选择器
  dangerLevel: 'safe' | 'warning' | 'danger'
  score: number             // 评分（用于排序）
  bbox: { x, y, width, height }  // 位置信息
  context?: RowContext      // 行上下文（表格/列表）
}
```

**工作流程**：

```
1. 用户进入 Agent 模式
2. 点击 "Scan Page" → extractActionSpace
3. Content Script 扫描页面 → 生成 ActionSpace
4. AI 生成 Action Plan（操作计划）
5. 用户确认 → 逐个执行 Action
6. 执行前高亮元素 → 用户确认 → 执行
```

### 5. 页面内容提取 (`content/reader.ts`)

**技术栈**：`@mozilla/readability` + `turndown`

**流程**：

```typescript
// 1. 使用 Readability 提取核心内容
const article = new Readability(document).parse()

// 2. 转换为 Markdown（使用 turndown）
const turndownService = new TurndownService()
const markdown = turndownService.turndown(article.content)

// 3. 返回结构化数据
return {
  content: article.textContent,
  markdown: markdown,
  meta: { title, url, ... }
}
```

---

## 模块协作流程

### 场景 1：用户发起智能对话

```
┌─────────────┐
│   Sidepanel │
│  (React UI) │
└──────┬──────┘
       │ 1. 用户输入问题
       │    sendMessage("什么是 React 19?")
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (handleSmartChat)  │
└──────┬──────────────┘
       │ 2. AI 分析是否需要搜索
       │    analyzeSearchNeed()
       │
       ├─→ needsSearch: true
       │   3. 提取搜索关键词
       │      extractSearchKeywords()
       │
       │   4. 执行搜索
       │      searchAndRead()
       │      ├─→ performSearchInRealTab()
       │      │   (打开真实标签页，模拟用户搜索)
       │      │
       │      └─→ fetchPageInRealTab()
       │          (获取搜索结果页面内容)
       │
       │   5. Content Script 解析
       │      (parseSearch / readHTML)
       │
       │   6. 构建消息上下文
       │      buildStructuredMessage()
       │      (包含 pageContent + searchResults)
       │
       └─→ 7. 调用通义千问 API
            callTongyiAPI(messages, onChunk)
            │
            └─→ 流式返回
                sendToUI({ action: 'streamChunk', ... })
                │
                ▼
         ┌─────────────┐
         │  Sidepanel  │
         │  实时显示   │
         └─────────────┘
```

### 场景 2：Agent 模式 - 执行页面操作

```
┌─────────────┐
│   Sidepanel │
│  (Agent 模式)│
└──────┬──────┘
       │ 1. 用户点击 "Scan Page"
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (extractActionSpace)│
└──────┬──────────────┘
       │ 2. 发送消息到 Content Script
       │    sendToContentScript(tabId, { action: 'extractActionSpace' })
       │
       ▼
┌─────────────────────┐
│  Content Script     │
│  (action-parser.ts) │
└──────┬──────────────┘
       │ 3. 扫描页面 DOM
       │    - 查找所有可交互元素
       │    - 计算评分（score）
       │    - 识别危险操作（dangerLevel）
       │    - 生成 ActionSpace
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (返回 ActionSpace) │
└──────┬──────────────┘
       │ 4. AI 生成操作计划
       │    createActionPlan()
       │
       ▼
┌─────────────┐
│  Sidepanel  │
│  (显示计划) │
└──────┬──────┘
       │ 5. 用户确认执行
       │    confirmAction(actionId)
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (executeAction)    │
└──────┬──────────────┘
       │ 6. 发送到 Content Script
       │    sendToContentScript({ action: 'executeAction', actionId })
       │
       ▼
┌─────────────────────┐
│  Content Script     │
│  (action-executor)  │
└──────┬──────────────┘
       │ 7. 高亮元素 → 执行操作
       │    - highlightAction()
       │    - 执行 click/input/submit
       │    - 检测 DOM/URL 变化
       │
       ▼
┌─────────────────────┐
│  返回执行结果       │
│  (ActionResult)     │
└─────────────────────┘
```

### 场景 3：上下文引用（@ 引用）

```
┌─────────────┐
│   Sidepanel │
│  (Composer) │
└──────┬──────┘
       │ 1. 用户输入 "@"
       │    触发 ContextPicker
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (searchAllContexts)│
└──────┬──────────────┘
       │ 2. 并行获取所有上下文
       │    - getAllTabs()
       │    - searchBookmarks()
       │    - getHistory()
       │    - getCurrentPage()
       │
       ▼
┌─────────────┐
│  Sidepanel  │
│  (显示列表) │
└──────┬──────┘
       │ 3. 用户选择引用
       │    @tab-123
       │
       ▼
┌─────────────────────┐
│  Background Worker  │
│  (resolveContext)   │
└──────┬──────────────┘
       │ 4. 解析引用内容
       │    - Tab: 注入脚本读取页面
       │    - Bookmark/History: 打开页面读取
       │
       │ 5. 构建消息时包含上下文
       │    buildStructuredMessage(question, { contextRefs })
       │
       ▼
┌─────────────────────┐
│  AI 回答（含上下文）│
└─────────────────────┘
```

---

## 数据流转逻辑

### 消息流向图

```
┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│   Sidepanel  │ ◄─────► │  Background  │ ◄─────► │   Content    │
│   (React)    │         │   Worker     │         │    Script    │
└──────────────┘         └──────────────┘         └──────────────┘
      │                          │                          │
      │                          │                          │
      └──────────────────────────┴──────────────────────────┘
                    chrome.runtime.sendMessage
                    chrome.tabs.sendMessage
```

### 状态管理

**Sidepanel 状态**（React Context）：

```typescript
interface ChatState {
  conversations: Conversation[]      // 对话列表
  activeConversationId: string
  messages: Message[]                 // 当前对话消息
  mode: 'chat' | 'agent'              // 模式
  isResponding: boolean
  pageContent: PageContent | null
  searchStatus: string | null
  agent: AgentState                   // Agent 模式状态
}
```

**Background 状态**：

- 配置：存储在 `chrome.storage.local`
- 无全局状态（Service Worker 可能被回收）

**Content Script 状态**：

- 模块加载标记：`window.MadokaContentInitialized`
- Action ID 映射：`window.MadokaActionIds`

---

## 技术亮点

### 1. 智能搜索决策

**亮点**：使用 AI 自动判断是否需要搜索，而非简单的关键词匹配

```typescript
// 传统方案：关键词匹配
if (message.includes('最新') || message.includes('今天')) {
  search()
}

// Madoka 方案：AI 分析
const analysis = await analyzeSearchNeed(message)
if (analysis.needsSearch) {
  search(analysis.searchQuery)  // 优化后的搜索词
}
```

### 2. 真实标签页搜索

**亮点**：通过模拟用户行为避免被识别为爬虫

- 打开首页而非直接访问搜索结果 URL
- 在搜索框输入并触发 Enter 键
- 在页面内用 DOM API 解析（而非正则）

### 3. Action Space 抽象

**亮点**：将页面交互抽象为结构化数据

- 统一的 Action 类型系统
- 评分机制（score）用于排序
- 危险等级（dangerLevel）用于安全提示
- 行上下文（RowContext）支持表格/列表操作

### 4. 流式响应

**亮点**：实时显示 AI 回答，提升用户体验

```typescript
await callTongyiAPI(messages, (chunk, content) => {
  sendToUI({ action: 'streamChunk', chunk, content })
})
```

### 5. 上下文引用系统

**亮点**：`@` 符号触发上下文选择，支持多源引用

- 标签页、书签、历史记录统一抽象
- 延迟解析（lazy resolution）提升性能
- 支持搜索过滤

### 6. 模块化设计

**亮点**：清晰的职责分离

- Background：业务逻辑
- Content：DOM 操作
- Sidepanel：UI 展示
- Shared：类型与工具

---

## 潜在问题与优化建议

### 1. 性能问题

**问题**：
- Content Script 模块懒加载可能导致首次操作延迟
- 搜索时并行获取多个页面内容，可能超时

**建议**：
- 预加载关键模块（Reader、ActionParser）
- 添加请求队列，限制并发数
- 使用缓存机制（相同 URL 不重复获取）

### 2. 错误处理

**问题**：
- 部分异步操作缺少错误边界
- 网络错误时用户反馈不明确

**建议**：
- 统一错误处理中间件
- 添加重试机制（指数退避）
- 用户友好的错误提示

### 3. 安全性

**问题**：
- API Key 硬编码在代码中（`DEFAULT_CONFIG`）
- Action 执行前缺少二次确认（危险操作）

**建议**：
- 移除硬编码 API Key，强制用户配置
- 危险操作（delete、submit）需要明确确认
- 添加操作日志（audit trail）

### 4. 可维护性

**问题**：
- `background/index.ts` 消息处理逻辑过长（500+ 行）
- 缺少单元测试

**建议**：
- 拆分消息处理器为独立模块
- 使用策略模式处理不同 action
- 添加单元测试（Jest/Vitest）

### 5. 用户体验

**问题**：
- 搜索时无进度提示（用户不知道在做什么）
- Action Plan 执行时缺少回滚机制

**建议**：
- 添加搜索进度条（"正在搜索... 1/5"）
- 支持操作回滚（undo）
- 添加操作预览（执行前显示预期结果）

### 6. 扩展性

**问题**：
- 搜索引擎硬编码（仅支持 Google/Bing）
- Action 类型固定，难以扩展

**建议**：
- 搜索引擎插件化（可配置选择器）
- Action 类型注册机制（支持自定义类型）
- 插件系统（第三方扩展）

---

## 总结

**Madoka** 是一个设计精良的浏览器插件项目，展现了以下优势：

✅ **架构清晰**：分层设计，职责明确  
✅ **技术先进**：AI 智能决策、真实标签页搜索  
✅ **用户体验**：流式响应、上下文引用、双模式设计  
✅ **类型安全**：完整的 TypeScript 类型系统  

**改进方向**：

🔧 **性能优化**：模块预加载、请求队列、缓存机制  
🔧 **错误处理**：统一错误处理、重试机制  
🔧 **安全性**：移除硬编码密钥、操作确认、审计日志  
🔧 **可维护性**：代码拆分、单元测试  
🔧 **扩展性**：插件化搜索引擎、自定义 Action 类型  

---

*文档生成时间：2026-01-24*  
*项目版本：2.0.0*
