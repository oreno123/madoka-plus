# PDF Viewer 错误分析报告

## 错误概述

根据控制台输出的错误信息，发现了以下关键问题：

### 错误 1: AltTextManager 初始化错误
```
Uncaught (in promise) TypeError: Cannot read properties of null (reading 'addEventListener')
    at new AltTextManager (alt_text_manager.js:80:12)
    at Object._initializeViewerComponents (app.js:476:11)
```

**问题定位：**
- 文件: `public/pdfjs/web/viewer.mjs` 第 3871 行
- 代码: `dialog.addEventListener("close", this.#close.bind(this));`
- 原因: `dialog` 参数为 `null`，说明 `appConfig.altTextDialog` 未找到对应 DOM 元素

**根本原因：**
在 `viewer.html` 中，`altTextDialog` 元素存在（第 867 行 `<dialog class="dialog altText" id="altTextDialog">`），但在 `viewer-config.js` 尝试打开 PDF 时，PDF.js 的初始化流程尚未完成，导致 `appConfig` 中的元素引用为 `null`。

### 错误 2: _hideViewBookmark 错误
```
Uncaught (in promise) TypeError: Cannot read properties of null (reading 'classList')
    at Object._hideViewBookmark (app.js:1110:41)
    at Object.close (app.js:1125:10)
    at Object.open (app.js:1199:18)
    at viewer-config.js:39:37
```

**问题定位：**
- 文件: `public/pdfjs/web/viewer.mjs` 第 18101-18108 行
- 代码:
```javascript
_hideViewBookmark() {
  const { secondaryToolbar } = this.appConfig;
  secondaryToolbar?.viewBookmarkButton.classList.add("hidden");  // 第 18105 行
  if (secondaryToolbar?.presentationModeButton.classList.contains("hidden")) {
    document.getElementById("viewBookmarkSeparator")?.classList.add("hidden");
  }
}
```

**根本原因：**
1. `viewer-config.js` 第 39 行调用了 `app.open(options)`
2. `open()` 方法第 18159 行调用了 `await this.close()`
3. `close()` 方法第 18112 行调用了 `this._hideViewBookmark()`
4. 但此时 `this.appConfig.secondaryToolbar` 可能为 `null` 或未完全初始化

### 错误 3: setDocument 错误
```
Uncaught (in promise) TypeError: Cannot read properties of null (reading 'setDocument')
    at Object.load (app.js:1458:15)
    at loadingTask.promise.then.key (app.js:1243:14)
```

**问题定位：**
- 文件: `public/pdfjs/web/viewer.mjs` 第 18309 行
- 代码: `pdfViewer.setDocument(pdfDocument);`
- 原因: `this.pdfViewer` 为 `null`

**根本原因：**
`load()` 方法在 `pdfViewer` 初始化完成之前就被调用了。

### 错误 4: firstPagePromise 初始化错误
```
Uncaught (in promise) ReferenceError: Cannot access 'firstPagePromise' before initialization
    at app.js:1424:7
```

**问题定位：**
- 文件: `public/pdfjs/web/viewer.mjs` 第 18295 行
- 代码:
```javascript
firstPagePromise.then(() => {
  this.eventBus.dispatch("documentloaded", {
    source: this
  });
});
```

**根本原因：**
`firstPagePromise` 在第 18312-18315 行才被解构赋值：
```javascript
const {
  firstPagePromise,
  onePageRendered,
  pagesPromise
} = pdfViewer;
```

但在第 18295 行就尝试使用它，此时变量还未初始化。

### 错误 5: 缺失本地化翻译
```
[fluent] Missing translations in zh-cn: pdfjs-open-madoka-button, pdfjs-open-madoka-button-label, pdfjs-first-page, pdfjs-last-page...
```

**问题定位：**
- `viewer.html` 第 562-564 行添加了 Madoka 自定义按钮：
```html
<button id="switchViewAnnotation" class="toolbarButton" type="button" title="Switch to Annotation View" tabindex="0" data-l10n-id="pdfjs-open-madoka-button">
  <span data-l10n-id="pdfjs-open-madoka-button-label">Madoka</span>
</button>
```
- 但这些翻译键在 `locale/locale.json` 中不存在

## 核心问题总结

**时序问题（根本原因）：**

`viewer-config.js` 在 DOM 加载完成后立即尝试打开 PDF（第 111-116 行）：
```javascript
if (fileParam) {
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    openPdf();
  } else {
    document.addEventListener('DOMContentLoaded', openPdf, { once: true });
  }
}
```

但 PDF.js 的初始化流程是：
1. `viewer.mjs` 作为模块加载（`<script type="module">`）
2. 模块加载是异步的，需要等待 `PDFViewerApplication.initialize()` 完成
3. `initialize()` 内部调用 `_initializeViewerComponents()` 初始化所有组件
4. 只有在 `initialized` 标志为 `true` 后才能安全调用 `open()`

**当前代码的问题：**
- `viewer-config.js` 只等待 DOM 加载，没有正确等待 PDF.js 完全初始化
- `waitForPDFViewerApplication()` 函数虽然检查了 `initialized` 标志，但可能在某些情况下判断不准确
- 在 PDF.js 初始化过程中调用 `open()` 会导致各种 `null` 引用错误

## 问题位置汇总

| 问题 | 文件 | 位置 | 类型 |
|------|------|------|------|
| AltTextManager null dialog | viewer.mjs | 第 3871 行 | 初始化时序 |
| _hideViewBookmark null | viewer.mjs | 第 18105 行 | 配置未就绪 |
| setDocument null | viewer.mjs | 第 18309 行 | 组件未初始化 |
| firstPagePromise 未初始化 | viewer.mjs | 第 18295 行 | 变量提升问题 |
| 缺失翻译 | locale/locale.json | - | 本地化 |
| 过早调用 open | viewer-config.js | 第 100 行 | 时序控制 |
