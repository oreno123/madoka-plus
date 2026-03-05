# 修复 PDF 文本位置偏移问题

## 问题分析

当前使用的 PDF.js 版本是 **5.5.207**（最新版本）。

文本位置偏移问题通常由以下原因导致：
1. **文本层定位计算错误** - transform 矩阵计算不正确
2. **缩放比例问题** - canvas 和文本层缩放不一致
3. **字体大小计算错误** - fontHeight/fontWidth 计算不准确
4. **坐标系差异** - PDF 坐标系与 CSS 坐标系转换问题

## 解决方案

### 方案 1: 使用 PDF.js 官方文本层渲染方式

PDF.js 5.x 提供了 `TextLayer` 类，可以正确渲染文本层。

### 方案 2: 修复坐标计算

检查并修复 viewer.js 中的坐标计算逻辑。

## 实现步骤

### Step 1: 检查当前渲染逻辑

查看 viewer.js 中的 `renderTextLayer` 函数，找出坐标计算问题。

### Step 2: 使用正确的文本层渲染方式

参考 PDF.js 官方示例，使用正确的文本层渲染方式：

```typescript
// 使用 PDF.js 的 renderTextLayer 方法
const textLayer = new pdfjsLib.TextLayer({
  textContentSource: page.streamTextContent(),
  container: textLayerDiv,
  viewport: viewport,
});
await textLayer.render();
```

### Step 3: 构建验证

运行 `npm run build` 确保无错误。
