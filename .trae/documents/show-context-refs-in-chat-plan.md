# 在对话中显示被引用的页面 - 方案文档

## 问题
用户在使用 `@` 引用文件后，无法在对话中直观地看到哪些页面被引用了，缺乏引用确认的视觉反馈。

## 核心目标
让用户明确知道：**页面确实被引用了**，并且知道**引用了哪些页面**。

---

## 方案对比

### 方案 1: 在用户消息下方显示引用标签（推荐）

**设计思路**：
类似于 ChatGPT/Claude 的引用显示方式，在用户发送的消息下方，以标签形式展示被引用的页面。

**实现方式**：
- 修改 `Message` 组件，在用户消息（`role === 'user'`）中增加引用展示区域
- 从 `message` 对象中获取引用的页面信息（需要在发送时保存）
- 使用类似 `AttachedContextBar` 的 Chip 样式，但更小更简洁

**视觉效果**：
```
┌─────────────────────────────────────┐
│ 用户输入的消息内容                     │
├─────────────────────────────────────┤
│ 📎 GitHub | 📎 百度                  │  ← 引用标签行
└─────────────────────────────────────┘
```

**优点**：
- 直观，用户一眼就能看到引用了什么
- 与消息绑定，历史记录中也能看到
- 实现简单，复用现有组件

**缺点**：
- 需要修改 Message 类型，增加 contextRefs 字段

---

### 方案 2: 在消息气泡内添加引用图标和提示

**设计思路**：
在用户消息气泡的角落添加一个小图标，hover 时显示引用的页面列表。

**实现方式**：
- 在 `Message` 组件的用户消息气泡右上角添加引用图标
- 使用 tooltip 或 popover 显示详细引用信息

**视觉效果**：
```
┌─────────────────────────────────────┐
│ 用户输入的消息内容                  📎│  ← 右上角引用图标
└─────────────────────────────────────┘
         ↑ hover 显示：
         ┌─────────────────────────┐
         │ 引用的页面：              │
         │ • GitHub                │
         │ • 百度                  │
         └─────────────────────────┘
```

**优点**：
- 不占用额外空间
- 界面简洁

**缺点**：
- 需要交互才能看到引用内容
- 不够直观

---

### 方案 3: 发送前确认弹窗

**设计思路**：
在用户点击发送后，弹出一个确认框，显示即将引用的页面列表，让用户确认后再发送。

**实现方式**：
- 在 `handleSend` 中检查是否有引用
- 如果有，弹出确认对话框
- 用户确认后才调用 `sendMessages`

**视觉效果**：
```
┌─────────────────────────────────────┐
│ 确认引用                             │
├─────────────────────────────────────┤
│ 你将引用以下页面：                    │
│ • GitHub - https://github.com/...   │
│ • 百度 - https://www.baidu.com/...  │
│                                     │
│ [取消]              [确认发送]       │
└─────────────────────────────────────┘
```

**优点**：
- 给用户明确的确认机会
- 可以防止误引用

**缺点**：
- 增加操作步骤，影响流畅性
- 不适合快速对话场景

---

### 方案 4: 在输入框上方显示引用预览

**设计思路**：
在 Composer 的输入框上方，以横幅形式显示当前已附加的引用。

**实现方式**：
- 复用现有的 `AttachedContextBar` 组件
- 保持可见直到发送完成

**视觉效果**：
```
┌─────────────────────────────────────┐
│ 📎 GitHub    📎 百度    📎 知乎      │  ← AttachedContextBar
├─────────────────────────────────────┤
│ 用户输入的消息内容...                 │
│                                     │
└─────────────────────────────────────┘
```

**优点**：
- 复用现有组件，无需修改 Message
- 发送前一直可见

**缺点**：
- 发送后就不显示了，历史记录看不到
- 用户可能忘记自己引用了什么

---

## 推荐方案：方案 1 + 方案 4 结合

### 具体实施

1. **发送前**：使用现有的 `AttachedContextBar` 显示引用（已有）
2. **发送后**：在 `Message` 组件中显示引用标签

### 需要修改的文件

1. **types.ts** - 在 Message 类型中添加 contextRefs 字段
2. **Composer.tsx** - 发送消息时传递 contextRefs
3. **useChat.ts** - 保存 contextRefs 到消息
4. **Message.tsx** - 显示引用标签

### 数据流

```
Composer (attachedContext.refs)
    ↓
sendMessages(messages, images, contextRefs)
    ↓
addMessage({ role: "user", content, images, contextRefs })
    ↓
Message 组件显示 contextRefs
```

---

## 实施步骤

### 步骤 1: 修改 Message 类型

**文件**: `src/shared/types.ts`

```typescript
export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  searchResults?: SearchResult[];
  githubItems?: GitHubRepoItem[];
  isStreaming?: boolean;
  images?: string[];
  // 新增：引用的上下文
  contextRefs?: ContextRefInfo[];
}

// 新增：上下文引用信息（简化版）
export interface ContextRefInfo {
  id: string;
  title: string;
  url: string;
  type: string;
  favicon?: string;
}
```

### 步骤 2: 修改 Composer.tsx 传递 contextRefs

**文件**: `src/sidepanel/components/composer/Composer.tsx`

在 `handleSend` 中构建 contextRefs 并传递给 `sendMessages`：

```typescript
const handleSend = useCallback(async () => {
  // ... 现有代码

  // 构建上下文引用信息
  const contextRefs = attachedContext.refs.map(ref => ({
    id: ref.id,
    title: ref.title,
    url: ref.url,
    type: ref.type,
    favicon: ref.favicon,
  }));

  sendMessages(messages, attachedImages, contextRefs);

  // ... 其余代码
}, [...]);
```

### 步骤 3: 修改 useChat.ts 保存 contextRefs

**文件**: `src/sidepanel/hooks/useChat.ts`

修改 `sendMessages` 函数签名和 `addMessage` 调用：

```typescript
const sendMessages = useCallback(
  async (messages: MessageItem[], images?: string[], contextRefs?: ContextRefInfo[]) => {
    // ... 现有代码

    // 添加用户消息到对话历史（包含 contextRefs）
    addMessage({ role: "user", content: userContent, images, contextRefs });

    // ... 其余代码
  },
  [...]
);
```

### 步骤 4: 修改 Message.tsx 显示引用标签

**文件**: `src/sidepanel/components/Message.tsx`

在用户消息渲染部分添加引用标签：

```typescript
// 在 renderContent 之后，消息气泡之前添加引用标签
{isUser && message.contextRefs && message.contextRefs.length > 0 && (
  <div className="flex flex-wrap gap-1.5 mb-2 justify-end">
    {message.contextRefs.map((ref) => (
      <a
        key={ref.id}
        href={ref.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-2 py-0.5 bg-[var(--bg-tertiary)] 
                   border border-[var(--border-primary)] rounded-full text-xs
                   text-[var(--text-muted)] hover:text-[var(--text-primary)]
                   hover:border-[var(--accent-primary)] transition-colors"
        title={ref.title}
      >
        {ref.favicon ? (
          <img src={ref.favicon} alt="" className="w-3 h-3" />
        ) : (
          <span>📎</span>
        )}
        <span className="max-w-[100px] truncate">{ref.title}</span>
      </a>
    ))}
  </div>
)}
```

---

## 最终效果

```
┌─────────────────────────────────────┐
│                                     │
│   用户输入的消息内容                 │
│                                     │
├─────────────────────────────────────┤
│ 📎 GitHub  📎 百度  📎 知乎         │  ← 引用标签（可点击跳转）
└─────────────────────────────────────┘
```

---

## 测试要点

1. 用户消息下方正确显示引用标签
2. 引用标签显示页面标题和 favicon
3. 点击引用标签可跳转到对应页面
4. 多个引用时正确显示多个标签
5. 无引用时不显示标签区域
6. 历史记录中的消息也能显示引用标签
