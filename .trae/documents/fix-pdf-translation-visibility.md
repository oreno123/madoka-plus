# 修复 PDF 划词翻译不可见问题

## 问题分析

### 根本原因
Content script 没有注入到 PDF 查看器页面。

### 具体原因
1. `manifest.json` 中的 `content_scripts` 配置为 `matches: ["<all_urls>"]`
2. `<all_urls>` **不包含** `chrome-extension://` 协议的 URL
3. PDF 查看器是通过 `chrome.runtime.getURL('public/pdfjs/web/viewer.html')` 加载的
4. 扩展内部页面的 URL 格式为：`chrome-extension://<extension-id>/public/pdfjs/web/viewer.html`

### 代码检查

**`src/content/index.ts` 第 18-20 行：**
```typescript
// 防止在 iframe 中运行
if (window.top !== window.self) {
  console.log('[Madoka Content] 跳过 iframe')
}
```
这个检查本身没有问题，因为 PDF 查看器不是 iframe。

**`src/manifest.json` 第 37-42 行：**
```json
"content_scripts": [
  {
    "matches": ["<all_urls>"],
    "js": ["src/content/index.ts"],
    "run_at": "document_end"
  }
]
```
这个配置无法匹配扩展内部页面。

## 解决方案

### 方案 1: 添加扩展内部页面匹配（推荐）

修改 `manifest.json`，添加对扩展内部页面的支持：

```json
"content_scripts": [
  {
    "matches": ["<all_urls>"],
    "js": ["src/content/index.ts"],
    "run_at": "document_end"
  },
  {
    "matches": ["chrome-extension://*/public/pdfjs/web/viewer.html*"],
    "js": ["src/content/index.ts"],
    "run_at": "document_end"
  }
]
```

**注意**: Manifest V3 中 `chrome-extension://*` 匹配模式可能需要特殊处理。

### 方案 2: 使用 `match_origin_as_fallback`（如果支持）

某些情况下可以使用 `match_origin_as_fallback` 选项，但这主要用于 Service Worker。

### 方案 3: 在 viewer.html 中直接注入脚本

在 `public/pdfjs/web/viewer.html` 中直接添加 content script 的引用：

```html
<script src="../../../src/content/index.ts" type="module"></script>
```

但这需要构建系统的支持。

### 方案 4: 使用 `scripting` API 动态注入

在 background script 中检测 PDF 查看器页面，然后使用 `chrome.scripting.executeScript` 动态注入脚本。

## 推荐方案

**方案 1** 是最简单直接的解决方案，修改 `manifest.json` 添加扩展内部页面的匹配。

## 修复步骤

1. 修改 `src/manifest.json`，添加扩展内部页面的 content script 配置
2. 重新构建扩展
3. 在 Chrome 扩展管理页面重新加载扩展
4. 测试 PDF 划词翻译功能

## 验证清单

- [ ] Content script 成功注入 PDF 查看器页面
- [ ] 控制台显示 "[Madoka Content] 已加载" 日志
- [ ] 选中文本后显示翻译弹窗
- [ ] 翻译功能正常工作
