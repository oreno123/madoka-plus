# Madoka - 智能搜索助手 v2.0

联网搜索增强 LLM 对话插件，基于 Jina Reader 与通义千问

## 功能特性

- **智能对话**: 联网搜索 + 通义千问，自动判断是否需要搜索并整合答案
- **划词翻译**: 选中文本后自动翻译（MyMemory API），支持固定弹窗(使用alt+t控制开启)
- **链接总结**: 右键链接选择「总结此链接」，在侧边栏查看 AI 总结与关键要点
- **Agent 模式**: 分析页面可交互元素，生成并执行操作计划
- **@ 引用**: 引用标签页、书签、历史记录、当前页面作为上下文
- **多轮对话**: 支持追问与独立问题重写（Condense Question）

## 技术栈

- **前端框架**: React 18 + TypeScript
- **构建工具**: Vite + CRXJS
- **样式方案**: TailwindCSS
- **动画库**: Framer Motion
- **状态管理**: React Context + useReducer

## 配置

首次使用需在侧边栏设置中配置 **通义 API Key**。划词翻译使用 MyMemory 免费 API，无需配置。

## 开发

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建生产版本
npm run build
```

## 加载扩展

1. 运行 `npm run build`
2. 打开 Chrome，进入 `chrome://extensions/`
3. 启用「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择 `dist` 目录

## 项目结构

```
src/
├── background/          # Service Worker
│   ├── index.ts        # 入口、消息路由、链接总结/翻译 API
│   ├── config.ts       # 配置管理
│   ├── search.ts       # 搜索逻辑
│   ├── api.ts          # 通义 API
│   └── context.ts      # 标签页/书签/历史
├── content/            # Content Script
│   ├── index.ts        # 入口、消息处理
│   ├── reader.ts       # 页面读取
│   ├── parser.ts       # 搜索解析
│   ├── translation-popup.ts   # 划词翻译弹窗
│   ├── link-summary-popup.ts  # 链接总结弹窗
│   ├── action-parser.ts      # Action Space 解析
│   └── action-executor.ts    # Action 执行
├── sidepanel/          # Side Panel (React)
│   ├── components/     # UI 组件
│   │   ├── LinkSummaryPanel.tsx  # 链接总结面板
│   │   ├── ActionPlan.tsx        # Agent 操作计划
│   │   └── composer/             # 输入区、@ 引用
│   ├── context/        # ChatContext 状态管理
│   └── styles/        # 主题与动画
├── shared/             # 共享模块
│   ├── types.ts        # 类型定义
│   ├── constants.ts    # 常量
│   └── messaging.ts   # Chrome API 封装
└── manifest.json       # 扩展清单
```

## 设计特点

- **沉浸式体验**: AI 回答时自动隐藏非必要 UI
- **极简配色**: 纯黑白灰，让内容成为焦点
- **流体动画**: Spring 物理动画，自然流畅
- **微交互**: 呼吸动画、悬浮反馈、状态指示

---

*基于 Jina Reader 与通义千问*
