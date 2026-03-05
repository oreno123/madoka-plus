# 修复 CSP 内联脚本错误

## 问题分析

Chrome Extension 的 CSP (Content Security Policy) 禁止执行内联脚本。PDF.js 查看器中的 `<script type="module">` 内联代码被阻止执行。

## 解决方案

### 方案 1: 将内联脚本移到外部文件（推荐）

创建单独的 JS 文件，通过 `src` 属性引入。

### 方案 2: 使用 Chrome Extension API 动态注入

通过 content script 动态创建 script 标签。

### 方案 3: 修改 CSP 配置（不推荐）

修改 manifest.json 放宽 CSP 限制，但这会降低安全性。

## 实现步骤

### Step 1: 创建外部 JS 文件

创建 `public/pdfjs/viewer.js` 文件，将 viewer.html 中的 JavaScript 代码移到这里。

### Step 2: 修改 viewer.html

将内联脚本改为外部引用：
```html
<script type="module" src="viewer.js"></script>
```

### Step 3: 调整路径

确保 viewer.js 中的模块导入路径正确。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。
