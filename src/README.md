# Madoka 代码结构说明

Chrome 扩展源码目录，含 Background、Content、Sidepanel、Captcha、Shared 五部分。

---

## 目录概览

```
src/
├── background/       # Service Worker：搜索、API、消息路由、验证码入口
├── captcha/          # 验证码识别（ONNX + ddddocr）：查找、识别、填充、规则
├── content/          # Content Script：读页、解析、Action 执行、验证码注入
├── sidepanel/        # 侧边栏 React 应用：对话、设置、Agent、上下文选择
├── shared/           # 共享类型、常量、消息封装、Prompt 模板
└── manifest.json     # 扩展清单（CRXJS 使用）
```

---

## background/

Service Worker，扩展后台逻辑。

| 文件 | 职责 |
|------|------|
| `index.ts` | 入口；消息路由（chat / smartChat / readPage / searchTabs / 验证码 / Action 等） |
| `config.ts` | 配置读写（API Key、搜索偏好等） |
| `api.ts` | 通义 API 调用、流式回复、搜索需求分析、关键词抽取 |
| `search.ts` | 搜索引擎封装（Bing/Google）、结果拉取 |
| `context.ts` | 标签页 / 书签 / 历史 / 当前页等上下文解析与检索 |

---

## captcha/

验证码识别模块（基于 [ddddocr_web](https://github.com/lyc8503/ddddocr_web)）。

| 文件 | 职责 |
|------|------|
| `index.ts` | 模块入口，统一导出 |
| `webocr.ts` | ONNX 模型加载、WASM 配置、预处理与 CTC 解码 |
| `captcha-finder.ts` | 验证码图/输入框查找、选择器生成、配对解析 |
| `captcha-fill.ts` | 识别、填充、规则存储、轮询/onload 自动填、手动拾取 |
| `charset-q8.ts` | `common_q8` 模型字符集映射 |
| `onnxruntime-web.d.ts` | 简易类型声明 |

---

## content/

注入到页面的 Content Script。

| 文件 | 职责 |
|------|------|
| `index.ts` | 入口；消息监听（readPage / searchParse / Action / 验证码）；启动自动填轮询 |
| `reader.ts` | 基于 Readability 的页面正文提取 |
| `parser.ts` | 搜索结果解析（Bing/Google 等） |
| `action-parser.ts` | 页面 Action 空间解析（表格、可操作元素） |
| `action-executor.ts` | 执行具体 Action（点击、输入等） |

---

## sidepanel/

侧边栏 React 应用。

| 路径 | 职责 |
|------|------|
| `main.tsx` | React 入口 |
| `App.tsx` | 根组件；Chat / Settings / ActionPlan 视图切换 |
| `index.html` | 侧边栏 HTML |
| `index.css` | 全局样式（含 Tailwind） |
| **context/** | |
| `ChatContext.tsx` | 全局状态（对话、模式、Agent、配置、主题等） |
| **hooks/** | |
| `useChat.ts` | 对话与搜索请求 |
| `useSettings.ts` | 配置读写 |
| `usePageReader.ts` | 当前页读取 |
| `usePromptTemplates.ts` | 提示词模板管理 |
| `useTheme.ts` | 亮/暗主题 |
| **components/** | |
| `MessageList.tsx` | 消息列表 |
| `Message.tsx` | 单条消息渲染 |
| `InputArea.tsx` | 输入区 |
| `composer/` | 输入框、附加上下文、Prompt 模板选择 |
| `layout/Sidebar.tsx` | 侧边栏 |
| `layout/ModeSwitch.tsx` | Chat/Agent 模式切换 |
| `sidebar/` | 会话列表、会话项 |
| `SettingsPanel.tsx` | 设置页（API、搜索、验证码等） |
| `ActionPlan.tsx` | Action 计划展示与确认 |
| `SearchProgressBar.tsx` | 搜索进度 |
| `Welcome.tsx` | 欢迎页 |
| **styles/** | |
| `animations.ts` | 动画配置 |
| `theme.ts` | 主题变量 |

---

## shared/

跨 background / content / sidepanel 共用的类型与工具。

| 文件 | 职责 |
|------|------|
| `types.ts` | 消息、搜索、配置、对话状态等通用类型 |
| `action-types.ts` | Action 空间、Action 项、执行参数与结果等类型 |
| `context-types.ts` | 标签/书签/历史/当前页等上下文类型与工具函数 |
| `constants.ts` | 系统提示词、搜索关键词、模型选项等常量 |
| `messaging.ts` | 与 background / content 的消息收发封装 |
| `prompt-templates.ts` | 提示词模板定义与存储 |

---

## 消息流简述

- **Sidepanel → Background**：`sendToBackground`（chat、配置、验证码触发等）
- **Background → Content**：`tabs.sendMessage`（readPage、searchParse、验证码、Action 等）
- **Content → Background**：`sendResponse` 回传页面内容、解析结果、执行结果
- **Background → Sidepanel**：`onBackgroundMessage`（流式回复、搜索进度、状态更新）

验证码：Background 接收请求后转发 Content；Content 动态加载 `captcha` 模块，执行识别/填充或轮询逻辑。
