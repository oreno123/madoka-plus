# 修复 PDF 问题 - 替代方案

## 问题分析

PDF.js 5.x 的 PDFViewer 类在 Chrome Extension 环境中持续报错 `Invalid container and/or viewer option`。可能原因：

1. PDF.js 5.x 的 PDFViewer 需要特定的 DOM 结构
2. Chrome Extension 的 CSP 或上下文限制
3. 容器元素的某些属性不符合要求

## 替代方案

### 方案 1: 使用 iframe 嵌入官方 viewer

使用 PDF.js 自带的完整 viewer.html，通过 iframe 嵌入。

### 方案 2: 使用简单的单页渲染

不使用 PDFViewer 类，直接使用 `page.render()` 渲染每一页。

### 方案 3: 使用 PDF.js 4.x 版本

降级到 4.x 版本，API 更稳定。

## 推荐方案: 使用简单单页渲染

这是最可靠的方式，完全控制渲染过程。

### 实现步骤

#### Step 1: 重写 viewer.js

使用简单的 page.render() 方式：

```javascript
// 加载 PDF
const pdf = await pdfjsLib.getDocument({ url: pdfUrl }).promise;

// 遍历每一页
for (let i = 1; i <= pdf.numPages; i++) {
  const page = await pdf.getPage(i);
  const viewport = page.getViewport({ scale: 1.5 });
  
  // 创建 canvas
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  
  // 渲染页面
  await page.render({ canvasContext: context, viewport }).promise;
  
  // 添加到容器
  container.appendChild(canvas);
}
```

#### Step 2: 简化 viewer.html

移除复杂的样式，使用简单布局。

#### Step 3: 构建验证

运行 `npm run build` 确保无错误。
