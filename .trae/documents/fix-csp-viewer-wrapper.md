# 修复 viewer-wrapper.html CSP 错误

## 问题分析

viewer-wrapper.html 中的内联脚本被 CSP 阻止：
```
Executing inline script violates the following Content Security Policy directive 'script-src 'self'
```

## 解决方案

将内联脚本移到外部 JS 文件。

## 实现步骤

### Step 1: 创建 viewer-wrapper.js

将 viewer-wrapper.html 中的 JavaScript 代码移到外部文件。

### Step 2: 修改 viewer-wrapper.html

移除内联脚本，改为引用外部文件：
```html
<script src="viewer-wrapper.js"></script>
```

### Step 3: 构建验证

运行 `npm run build` 确保无错误。
