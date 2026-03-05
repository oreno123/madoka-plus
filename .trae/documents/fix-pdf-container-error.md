# 修复 PDF "Invalid container and/or viewer option" 错误

## 问题分析

PDFViewer 初始化时报告 `container` 选项无效。可能原因：

1. **容器元素不存在** - `document.getElementById('pdf-viewer')` 返回 null
2. **容器元素尺寸为 0** - 元素存在但没有宽高
3. **容器元素类型错误** - 不是有效的 DOM 元素

## 解决方案

### 方案 1: 检查容器元素

确保容器元素存在且有正确的尺寸。

### 方案 2: 延迟初始化

等待 DOM 完全加载后再初始化 PDFViewer。

### 方案 3: 使用更简单的方式

使用 `PDFSinglePageViewer` 替代 `PDFViewer`，它只需要 container。

## 实现步骤

### Step 1: 检查 viewer.html 结构

确保 `#pdf-viewer` 元素存在且有尺寸。

### Step 2: 修改 viewer.js

添加容器检查和延迟初始化：

```javascript
const container = document.getElementById('pdf-viewer');

// 检查容器
if (!container) {
  showError('PDF 容器未找到');
  return;
}

// 确保容器有尺寸
if (container.clientWidth === 0 || container.clientHeight === 0) {
  // 设置默认尺寸
  container.style.width = '100%';
  container.style.height = '100vh';
}
```

### Step 3: 构建验证

运行 `npm run build` 确保无错误。
