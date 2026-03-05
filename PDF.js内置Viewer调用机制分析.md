# PDF.js内置Viewer调用机制分析

## 概述

这个项目通过以下方式实现调用PDF.js内置viewer：

1. **将PDF.js作为扩展资源嵌入**
2. **检测PDF URL并注入提示按钮**
3. **重定向到内置viewer并传递PDF URL参数**

---

## 一、核心架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         用户访问PDF URL                          │
│                    (例如: https://example.com/doc.pdf)          │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              Service Worker (service_worker.js)                  │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  tabs.onUpdated 监听器                                   │    │
│  │  - 检测URL是否以.pdf结尾                                  │    │
│  │  - 匹配用户自定义规则                                     │    │
│  └─────────────────────────────────────────────────────────┘    │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              注入"用PDF-Translate查看"按钮                       │
│              (injectPDFViewerButton函数)                        │
└───────────────────────────┬─────────────────────────────────────┘
                            │ 用户点击按钮
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              重定向到内置viewer                                  │
│  chrome-extension://[extension-id]/content_scripts/pdfjs/       │
│  web/viewer.html?file=ENCODED_PDF_URL                           │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              PDF.js Viewer (viewer.html)                        │
│  - 加载pdf.mjs核心库                                            │
│  - 加载viewer.mjs UI组件                                        │
│  - 加载viewer-config.js配置                                     │
│  - 加载viewer-translate-loader.js翻译脚本                       │
│  - 解析URL参数获取PDF URL                                       │
│  - 渲染PDF并生成textLayer                                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## 二、关键实现步骤

### 步骤1: 将PDF.js作为扩展资源

**文件**: [manifest.json](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/manifest.json#L35-L62)

```json
"web_accessible_resources": [
  {
    "resources": [
      "content_scripts/pdfjs/web/*/*",
      "content_scripts/pdfjs/web/*",
      "content_scripts/pdfjs/build/*",
      "content_scripts/pdfjs/build/pdf.mjs",
      "content_scripts/pdfjs/build/pdf.worker.mjs",
      "content_scripts/pdfjs/web/viewer.html",
      "content_scripts/pdfjs/web/viewer.mjs",
      "content_scripts/pdfjs/web/viewer.css",
      "content_scripts/pdfjs/web/viewer-config.js"
    ],
    "matches": ["<all_urls>"]
  }
]
```

**关键点**:
- PDF.js的所有文件都放在扩展目录的`content_scripts/pdfjs/`下
- 通过`web_accessible_resources`声明这些资源可被访问
- 这样PDF.js就成为了扩展的一部分，不需要外部加载

---

### 步骤2: 获取内置viewer的URL

**文件**: [service_worker.js#L25](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/service_worker.js#L25)

```javascript
const viewerBaseUrl = chrome.runtime.getURL('content_scripts/pdfjs/web/viewer.html');
```

**关键点**:
- 使用`chrome.runtime.getURL()`获取扩展内部资源的可访问URL
- 返回格式: `chrome-extension://[extension-id]/content_scripts/pdfjs/web/viewer.html`

---

### 步骤3: 检测PDF URL

**文件**: [service_worker.js#L219-L276](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/service_worker.js#L219-L276)

```javascript
async function handleTabUpdate(tabId, tab) {
    if (!tab?.url) return;
    if (isExcludedUrl(tab.url)) return;
    
    const viewerBaseUrl = chrome.runtime.getURL('content_scripts/pdfjs/web/viewer.html');
    if (tab.url.startsWith(viewerBaseUrl)) return;
    
    let shouldOpenInViewer = false;
    
    // 方法1: 匹配用户自定义规则
    if (AppConfig.rules) {
        for (const rule of AppConfig.rules) {
            if (rule.status && rule.pattern) {
                const regex = getUrlRegExp(rule.pattern);
                if (regex.test(tab.url)) {
                    shouldOpenInViewer = true;
                    break;
                }
            }
        }
    }
    
    // 方法2: URL以.pdf结尾
    if (!shouldOpenInViewer && AppConfig.publicConfig.isdefaultPDFviewer) {
        if (tab.url.toLowerCase().endsWith('.pdf')) {
            shouldOpenInViewer = true;
        }
    }
    
    if (shouldOpenInViewer) {
        await injectPDFViewerButton(tabId, tab.url, viewerBaseUrl);
    }
}
```

**检测方式**:
1. **用户自定义规则匹配** - 支持通配符和正则表达式
2. **URL后缀检测** - 检测URL是否以`.pdf`结尾

---

### 步骤4: 注入"打开"按钮

**文件**: [service_worker.js#L278-L346](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/service_worker.js#L278-L346)

```javascript
async function injectPDFViewerButton(tabId, originalUrl, viewerBaseUrl) {
    await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: (url, viewerUrl) => {
            // 创建按钮
            const button = document.createElement('div');
            button.id = 'pdf-translate-viewer-button';
            button.textContent = '用PDF-Translate查看';
            button.style.position = 'fixed';
            button.style.top = '20px';
            button.style.right = '20px';
            button.style.zIndex = '2147483647';
            // ... 样式设置
            
            // 点击事件
            button.addEventListener('click', function() {
                // 重定向到内置viewer
                window.location.href = viewerUrl + '?file=' + encodeURIComponent(url);
            });
            
            document.body.appendChild(button);
        },
        args: [originalUrl, viewerBaseUrl]
    });
}
```

**关键点**:
- 使用`chrome.scripting.executeScript`动态注入脚本
- 通过`args`传递原始PDF URL和viewer URL
- 点击按钮时重定向到内置viewer

---

### 步骤5: viewer.html加载流程

**文件**: [viewer.html](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/content_scripts/pdfjs/web/viewer.html#L32-L40)

```html
<!-- 加载PDF.js核心库 -->
<script src="../build/pdf.mjs" type="module"></script>

<!-- 加载viewer样式 -->
<link rel="stylesheet" href="viewer.css" />

<!-- 加载viewer UI组件 -->
<script src="viewer.mjs" type="module"></script>

<!-- 加载自定义配置 -->
<script src="viewer-config.js" type="module"></script>

<!-- 加载翻译脚本 -->
<script src="viewer-translate-loader.js"></script>
```

**加载顺序**:
1. `pdf.mjs` - PDF.js核心库（解析PDF）
2. `viewer.css` - UI样式
3. `viewer.mjs` - UI组件（工具栏、缩略图等）
4. `viewer-config.js` - 自定义配置
5. `viewer-translate-loader.js` - 翻译脚本加载器

---

### 步骤6: 解析URL参数并加载PDF

**文件**: [viewer-config.js](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/content_scripts/pdfjs/web/viewer-config.js#L21-L64)

```javascript
function openPdfWhenReady() {
    // 解析URL参数
    const params = new URLSearchParams(window.location.search);
    const fileParam = params.get('file');
    
    if (!fileParam) return;
    
    // 解码PDF URL
    let pdfUrl;
    try {
        pdfUrl = decodeURIComponent(fileParam);
    } catch (e) {
        pdfUrl = fileParam;
    }
    
    // 等待PDFViewerApplication初始化
    if (window.PDFViewerApplication?.initialized) {
        openPdf(pdfUrl);
    } else {
        window.addEventListener('webviewerloaded', () => {
            setTimeout(() => openPdf(pdfUrl), 100);
        }, { once: true });
    }
}

function openPdf(url) {
    window.PDFViewerApplication.open({
        url: url,
        httpHeaders: { 'Accept': 'application/pdf' },
        withCredentials: false
    });
}
```

**关键点**:
- 使用`URLSearchParams`解析URL中的`file`参数
- 等待`webviewerloaded`事件确保PDF.js初始化完成
- 调用`PDFViewerApplication.open()`加载PDF

---

### 步骤7: 跨域处理

**文件**: [viewer-config.js#L5-L19](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/content_scripts/pdfjs/web/viewer-config.js#L5-L19)

```javascript
window.PDFViewerApplicationOptions = {
    // 🔑 解决跨域问题的核心配置
    disableOriginCheck: true,
    
    // 安全加固
    enableScripting: false,
    enableXfa: true,
    
    // 兼容性优化
    ignoreErrors: true,
    disableAutoFetch: false,
    disableFontFace: false,
};
```

**关键配置**:
- `disableOriginCheck: true` - 禁用源检查，允许加载跨域PDF
- `enableScripting: false` - 禁用PDF内嵌脚本，提高安全性

---

### 步骤8: 注入翻译脚本

**文件**: [viewer-translate-loader.js](file:///c:/Users/19516/Desktop/浏览器插件/PDFtranslate/content_scripts/pdfjs/web/viewer-translate-loader.js#L1-L47)

```javascript
(function() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
        // 加载CSS样式
        const cssChrome = document.createElement('link');
        cssChrome.rel = 'stylesheet';
        cssChrome.href = chrome.runtime.getURL('content_css/huaci_mini_chrome.css');
        document.head.appendChild(cssChrome);
        
        // 等待DOM加载完成
        function loadTranslateScripts() {
            // 加载jQuery
            const jqueryScript = document.createElement('script');
            jqueryScript.src = chrome.runtime.getURL('resources/js/jquery.min.js');
            document.head.appendChild(jqueryScript);
            
            // jQuery加载完成后加载翻译脚本
            jqueryScript.onload = function() {
                const translateScript = document.createElement('script');
                translateScript.src = chrome.runtime.getURL('content_scripts/translate-iciba_fixed.js');
                document.head.appendChild(translateScript);
            };
        }
        
        // 延迟加载确保PDF.js已初始化
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', loadTranslateScripts);
        } else {
            setTimeout(loadTranslateScripts, 100);
        }
    }
})();
```

**关键点**:
- 使用IIFE避免全局污染
- 通过`chrome.runtime.getURL()`获取扩展资源URL
- 延迟加载确保PDF.js已初始化

---

## 三、URL传递流程

```
原始PDF URL:
https://example.com/document.pdf

                    │
                    ▼ 编码
                    │
encodeURIComponent('https://example.com/document.pdf')
= 'https%3A%2F%2Fexample.com%2Fdocument.pdf'

                    │
                    ▼ 拼接
                    │
viewerUrl + '?file=' + encodedUrl
= 'chrome-extension://xxx/content_scripts/pdfjs/web/viewer.html?file=https%3A%2F%2Fexample.com%2Fdocument.pdf'

                    │
                    ▼ 重定向
                    │
window.location.href = viewerUrl

                    │
                    ▼ viewer.html解析
                    │
const params = new URLSearchParams(window.location.search);
const fileParam = params.get('file');
// fileParam = 'https://example.com/document.pdf' (自动解码)

                    │
                    ▼ 加载PDF
                    │
PDFViewerApplication.open({ url: 'https://example.com/document.pdf' })
```

---

## 四、关键技术点总结

| 技术点 | 实现方式 | 文件位置 |
|--------|----------|----------|
| 资源嵌入 | web_accessible_resources | manifest.json |
| URL获取 | chrome.runtime.getURL() | service_worker.js |
| PDF检测 | URL后缀 + 规则匹配 | service_worker.js |
| 按钮注入 | chrome.scripting.executeScript | service_worker.js |
| URL传递 | ?file=ENCODED_URL参数 | injectPDFViewerButton |
| 参数解析 | URLSearchParams | viewer-config.js |
| 跨域处理 | disableOriginCheck: true | viewer-config.js |
| 翻译注入 | 动态创建script标签 | viewer-translate-loader.js |

---

## 五、与原版PDF.js的区别

### 原版PDF.js使用方式
```
用户访问: https://mozilla.github.io/pdf.js/web/viewer.html?file=xxx.pdf
```
- PDF.js托管在服务器上
- 需要配置CORS
- 受同源策略限制

### 本项目使用方式
```
用户访问: https://example.com/xxx.pdf
         ↓ 检测到PDF
         ↓ 注入按钮
         ↓ 用户点击
重定向到: chrome-extension://[id]/content_scripts/pdfjs/web/viewer.html?file=xxx.pdf
```
- PDF.js嵌入在扩展中
- 通过扩展权限绕过CORS
- `disableOriginCheck: true`允许跨域加载

---

## 六、注意事项

### 1. Manifest V3限制
- 不能使用`chrome.webRequest`进行自动重定向（MV3限制）
- 改用UI提示方式（注入按钮让用户主动选择）

### 2. 扩展页面限制
- 不能向`chrome-extension://`页面注入脚本
- viewer.html必须通过`<script>`标签直接加载脚本

### 3. 安全考虑
- `disableOriginCheck: true`会降低安全性
- 建议添加`enableScripting: false`禁用PDF内嵌脚本

### 4. 文件路径
- 所有资源路径必须使用`chrome.runtime.getURL()`转换
- 相对路径在扩展环境中可能不正确
