# 修复 PDF 查看器问题

## 问题分析

### 1. 背景奇怪
可能原因：
- viewer.html 背景样式问题
- PDF 渲染层与背景层重叠
- 缺少适当的背景色或背景图

### 2. 划词翻译失效
可能原因：
- content script 未正确注入 PDF 查看器页面
- PDF.js 文本层与选择事件不兼容
- manifest.json 配置问题

## 解决方案

### 方案 1: 修复背景样式

修改 viewer.html 和 viewer.js：
- 添加适当的背景色
- 确保 PDF 页面层叠正确
- 添加加载状态样式

### 方案 2: 修复划词翻译

检查并修复：
- manifest.json 中的 content_scripts matches
- PDF 查看器页面的 content script 注入
- 文本选择事件监听

## 实现步骤

### Step 1: 修复 viewer.html 背景

添加更清晰的背景样式：
```css
body {
  background: #1a1a2e; /* 深色背景 */
  min-height: 100vh;
}

#pdf-viewer {
  background: white;
  box-shadow: 0 4px 20px rgba(0,0,0,0.3);
}
```

### Step 2: 检查 manifest.json

确保 content script 能注入到 PDF 查看器页面：
```json
"content_scripts": [{
  "matches": ["<all_urls>"],
  "js": ["content.js"],
  "run_at": "document_end"
}]
```

### Step 3: 调试划词翻译

在 pdf-handler.ts 中添加调试日志：
```typescript
console.log('[Madoka PDF] 划词翻译初始化状态:', {
  isPdfViewer: isPdfViewerPage(),
  selectionEnabled: translationEnabled
})
```

### Step 4: 构建验证

运行 `npm run build` 确保无错误。
