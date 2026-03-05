# 修复 PDF 查看器问题 V2

## 问题分析

### 1. 文本位置仍然不准
可能原因：
- PDF.js 5.x 的 TextLayer API 可能有变化
- viewport 缩放比例问题
- 文本层和 canvas 层没有正确对齐

### 2. 翻译功能不显示
可能原因：
- content script 未正确注入 PDF 查看器页面
- 划词翻译事件监听未生效
- PDF 查看器页面不在 content_scripts 的 matches 中

## 解决方案

### 方案 1: 降级 PDF.js 到稳定版本

PDF.js 5.x 可能太新，尝试降级到 4.x 稳定版本。

### 方案 2: 使用 pdf.js 的 viewer 组件

使用 PDF.js 自带的 viewer.html 而不是自定义渲染。

### 方案 3: 修复 content script 注入

确保 content script 能正确注入到 chrome-extension:// 协议的页面。

## 实现步骤

### Step 1: 降级 PDF.js

```bash
npm uninstall pdfjs-dist
npm install pdfjs-dist@4.9.155
```

### Step 2: 检查 content script 配置

确保 manifest.json 中 content_scripts 配置正确：
```json
"content_scripts": [{
  "matches": ["<all_urls>", "chrome-extension://*/*"],
  "js": ["src/content/index.ts"],
  "run_at": "document_end"
}]
```

### Step 3: 添加调试信息

在 viewer.js 和 content/index.ts 中添加更多调试日志。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。
