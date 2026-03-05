# PDF 翻译优化计划

## 任务

1. **减少字符限制**: 从 2000 改为 400 字符/段
2. **增强导出功能**: 
   - 支持 TXT 和 Markdown 格式选择
   - 添加原文+译文对照导出
   - 添加复制到剪贴板功能

## 实现步骤

### Step 1: 修改字符限制

**文件**: `src/sidepanel/components/PdfTranslator.tsx`

修改分段大小：
```typescript
// 从 2000 改为 400
const segments = splitPagesIntoSegments(extractionResult.pages, 400)
```

### Step 2: 增强导出功能

**文件**: `src/sidepanel/components/PdfTranslator.tsx`

添加导出选项：
1. 格式选择（Markdown / TXT）
2. 内容选择（仅译文 / 原文+译文对照）
3. 复制到剪贴板按钮

**文件**: `src/sidepanel/index.css`

添加导出选项的样式

### Step 3: 构建验证

运行 `npm run build` 确保无错误。
