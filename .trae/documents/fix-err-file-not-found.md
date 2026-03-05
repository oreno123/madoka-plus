# 修复 ERR_FILE_NOT_FOUND 错误

## 问题分析

PDF.js viewer 显示 "无法访问您的文件"，错误码 `ERR_FILE_NOT_FOUND`。这说明：

1. **viewer-config.js 没有正确加载 PDF**
2. **PDF URL 没有正确传递给 PDFViewerApplication**
3. **可能是 viewer.mjs 加载顺序问题**

## 可能原因

根据 PDF.js内置viewer调用机制分析.md，正确的加载顺序应该是：
1. 加载 `pdf.mjs` (核心库)
2. 加载 `viewer.mjs` (UI组件)
3. 加载 `viewer-config.js` (配置和加载PDF)

但 `viewer-config.js` 需要等待 `PDFViewerApplication` 初始化完成才能调用 `open()`。

## 解决方案

### 方案 1: 检查 viewer-config.js 加载时机

确保 `viewer-config.js` 在 `viewer.mjs` 之后加载，并且正确等待初始化。

### 方案 2: 使用 setTimeout 延迟加载

在 `viewer-config.js` 中添加延迟，确保 `PDFViewerApplication` 已初始化。

### 方案 3: 检查 PDF URL 是否正确传递

添加调试信息，确认 URL 参数正确解析。

## 实现步骤

### Step 1: 修改 viewer-config.js

添加更多调试信息和延迟：
```javascript
// 等待更长时间确保初始化完成
setTimeout(() => {
  openPdfWhenReady();
}, 500);
```

### Step 2: 检查 viewer.html 加载顺序

确保加载顺序正确：
```html
<script src="../build/pdf.mjs" type="module"></script>
<script src="viewer.mjs" type="module"></script>
<script src="viewer-config.js"></script>
```

### Step 3: 添加调试日志

在关键位置添加 console.log 查看执行流程。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。
