# PDF 查看器弹窗方案

## 需求变更

不再自动拦截 PDF 文件并重定向，改为：
1. 用户打开 PDF 文件时，在右上角显示弹窗提示
2. 弹窗提供"使用 Madoka 查看"按钮
3. 用户点击按钮后，才跳转到 PDF.js 查看器

## 实现方案

### 方案：Content Script 检测 + 弹窗提示

在 PDF 页面注入 content script，显示一个固定在右上角的弹窗。

## 实现步骤

### Step 1: 修改 pdf-handler.ts

- 移除自动重定向逻辑
- 添加弹窗创建和显示函数
- 添加"使用 Madoka 查看"按钮处理

### Step 2: 创建弹窗样式

样式要求：
- 固定在右上角
- 与 Madoka 主题一致
- 包含关闭按钮
- 美观且不干扰用户

### Step 3: 修改 manifest.json（如需要）

确保 content script 能在 PDF 页面运行。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。

## 弹窗设计

```
┌─────────────────────────────────┐
│ 🌸 Madoka PDF 查看器      [×]  │
├─────────────────────────────────┤
│ 检测到 PDF 文件                 │
│                                 │
│ [使用 Madoka 查看]              │
└─────────────────────────────────┘
```

## 代码结构

```typescript
// pdf-handler.ts

export function showPdfViewerPopup(pdfUrl: string): void {
  // 创建弹窗 DOM
  // 添加样式
  // 绑定事件
}

export function initPdfHandler(): void {
  if (isPdfUrl(window.location.href)) {
    showPdfViewerPopup(window.location.href)
  }
}
```
