# PDF 划词翻译实现计划

## 现状分析

### 已有功能
1. **普通网页划词翻译** - 已在 `src/content/index.ts` 中实现
2. **PDF 查看器检测** - `pdf-handler.ts` 可以检测是否在 PDF 查看器页面
3. **翻译弹窗** - `translation-popup.ts` 提供了完整的翻译弹窗 UI

### PDF.js 文本层结构
```
.viewerContainer
  .page[data-page-number="1"]
    .canvasWrapper
      canvas
    .textLayer
      span (文本片段)
      span
      ...
```

PDF.js 的文本层使用绝对定位的 `<span>` 元素来显示文本，这些 span 元素与 PDF 中的文本位置对应。

## 实现方案

### 方案 1: 复用现有的划词翻译逻辑（推荐）

现有的 `setupSelectionTranslate()` 函数已经通过 `window.getSelection()` 获取选中文本，这个 API 在 PDF.js 的文本层中同样有效。

**需要做的修改：**

1. **确保 content script 在 PDF 查看器页面注入**
   - 检查 `manifest.json` 中的 `content_scripts` 配置
   - 确保匹配 PDF 查看器 URL 模式

2. **处理 PDF 查看器的特殊事件**
   - PDF.js 使用自定义的文本选择机制
   - 需要监听 `mouseup` 事件并正确处理选区

3. **优化弹窗位置计算**
   - PDF 查看器中的坐标可能需要特殊处理
   - 考虑页面缩放和滚动的影响

### 具体实现步骤

#### Step 1: 修改 `pdf-handler.ts`
添加 PDF 划词翻译初始化逻辑：

```typescript
function initPdfSelectionTranslation(): void {
  // 复用 index.ts 中的划词翻译逻辑
  // 但需要特殊处理 PDF.js 的文本层
  
  document.addEventListener('mouseup', (e: MouseEvent) => {
    // 检查是否在 textLayer 中点击
    const target = e.target as Element
    if (!target?.closest?.('.textLayer')) {
      return
    }
    
    // 获取选中文本
    const selection = window.getSelection()
    const text = selection?.toString()?.trim()
    
    if (text) {
      // 调用翻译弹窗
      showTranslationPopup(text, selection)
    }
  })
}
```

#### Step 2: 优化弹窗位置计算
PDF 查看器中需要考虑：
- 页面缩放比例
- 滚动位置
- 多页 PDF 的页码定位

#### Step 3: 处理 PDF.js 的特殊情况
- PDF.js 的文本层是动态生成的
- 需要确保在文本层渲染完成后才启用划词翻译
- 监听 PDF.js 的事件（如 `textlayerrendered`）

## 技术要点

### 1. 文本选择检测
PDF.js 的文本层使用标准的 DOM 文本节点，因此 `window.getSelection()` 可以正常工作。

### 2. 坐标计算
弹窗位置需要根据选区的 `getBoundingClientRect()` 计算，并考虑：
- 视口滚动
- PDF 查看器的缩放

### 3. 事件处理
需要注意：
- PDF.js 有自己的选择处理逻辑
- 避免与 PDF.js 的内置功能冲突

## 文件修改计划

| 文件 | 修改内容 |
|------|----------|
| `src/content/pdf-handler.ts` | 添加 `initPdfSelectionTranslation()` 函数 |
| `src/content/index.ts` | 确保在 PDF 页面也启用划词翻译 |
| `src/content/translation-popup.ts` | 可能需要调整弹窗位置计算 |

## 验证清单

- [ ] 在 PDF 查看器中可以选中文本
- [ ] 选中文本后显示翻译弹窗
- [ ] 弹窗位置正确（不超出视口）
- [ ] 翻译功能正常工作
- [ ] 不影响 PDF.js 的原有功能
