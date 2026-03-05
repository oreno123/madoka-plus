# 修复 PDF 文件未找到错误

## 问题分析

官方 viewer 显示 "该文件可能已被移至别处、修改或删除"，说明 PDF URL 没有正确传递给官方 viewer。

## 可能原因

1. **URL 参数未传递** - `file` 参数没有正确传递到 web/viewer.html
2. **CORS 限制** - 官方 viewer 无法访问外部 PDF URL
3. **路径问题** - viewer-wrapper.html 到 web/viewer.html 的路径不正确

## 解决方案

### 方案 1: 检查 URL 参数传递

在 viewer-wrapper.js 中确保正确构建 URL。

### 方案 2: 修改官方 viewer 读取 URL 参数

修改 web/viewer.mjs 或添加配置脚本。

### 方案 3: 使用 postMessage 传递 PDF 数据

通过 iframe 的 postMessage 传递 PDF 内容。

## 实现步骤

### Step 1: 检查 viewer-wrapper.js

确保 URL 构建正确：
```javascript
const viewerUrl = new URL('web/viewer.html', window.location.href);
viewerUrl.searchParams.set('file', pdfUrl);
```

### Step 2: 检查 web/viewer.html

确保官方 viewer 能读取 URL 参数。

### Step 3: 添加调试信息

在 viewer-wrapper.js 中添加 console.log 查看实际 URL。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。
