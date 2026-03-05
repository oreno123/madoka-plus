# 修复 PDF 加载错误

## 问题分析

从日志可以看到：
1. ✅ 弹窗正常显示
2. ✅ 用户点击后跳转到 viewer.html
3. ❌ 但 viewer.html 显示 "无法访问您的文件" (ERR_FILE_NOT_FOUND)

这说明 viewer-config.js 没有正确执行，或者 PDF URL 没有正确传递。

## 可能原因

1. **viewer-config.js 没有被加载** - 检查文件路径
2. **CSP 阻止了 viewer-config.js 执行** - 检查是否有 CSP 错误
3. **PDF URL 参数丢失** - 检查跳转后的 URL

## 检查步骤

### 1. 检查 viewer.html 中的脚本引用

打开 `public/pdfjs/web/viewer.html`，确认：
```html
<script src="viewer.mjs" type="module"></script>
<script src="viewer-config.js"></script>
```

### 2. 检查跳转后的 URL

点击"使用 Madoka 查看"后，查看浏览器地址栏，应该类似：
```
chrome-extension://[extension-id]/public/pdfjs/web/viewer.html?file=https%3A%2F%2Fweb.stanford.edu%2Fclass%2Fcs142%2Flectures%2FIntro.pdf
```

### 3. 检查 viewer-config.js 是否存在

在 dist 目录中检查：
- `dist/public/pdfjs/web/viewer-config.js`

### 4. 检查 CSP 错误

在 PDF 查看器页面按 F12，查看 Console 是否有 CSP 相关的红色错误。

## 解决方案

### 方案 1: 确保 viewer-config.js 正确引用

修改 viewer.html，确保路径正确：
```html
<script src="./viewer-config.js"></script>
```

### 方案 2: 检查文件是否被打包

确认 vite.config.ts 中 public 目录配置正确。

### 方案 3: 使用绝对路径

使用 chrome.runtime.getURL 获取 viewer-config.js 的完整路径。
