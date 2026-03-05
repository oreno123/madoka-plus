# 修复 PDF Worker 加载失败

## 问题分析

PDF.js 需要加载一个 worker 脚本来解析 PDF 文件。当前代码中配置了 worker 路径：
```typescript
pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('assets/pdf.worker.min.js')
```

但 manifest.json 中没有配置 `web_accessible_resources` 来允许访问 node_modules 中的 pdf.worker.min.mjs 文件，导致加载失败。

## 解决方案

### 方案：使用内联 worker（推荐）

不依赖外部 worker 文件，而是使用 pdf.js 的内联 worker 模式。这样更简单，不需要修改 manifest.json 或复制文件。

## 实现步骤

### Step 1: 修改 pdf-utils.ts

将 worker 配置改为使用内联模式：

```typescript
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker
```

或者更简单的方式 - 禁用 worker，使用主线程解析（适合小文件）：

```typescript
import * as pdfjsLib from 'pdfjs-dist'

// Disable worker for simplicity (suitable for small PDFs)
pdfjsLib.GlobalWorkerOptions.workerSrc = ''
```

### Step 2: 构建验证

运行 `npm run build` 确保无错误。

## 备选方案

如果需要使用 worker 文件，可以：

1. 在 vite.config.ts 中配置 copy 插件，将 pdf.worker.min.mjs 复制到 public/assets/
2. 在 manifest.json 的 web_accessible_resources 中添加该文件路径

但内联模式更简单可靠，对于 PDF 翻译场景（一次性解析）性能足够。
