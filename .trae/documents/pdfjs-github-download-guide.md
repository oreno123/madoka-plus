# 从 GitHub 下载 PDF.js 官方 Viewer

## 推荐方案

PDF.js 官方仓库: https://github.com/mozilla/pdf.js

## 方案一: 下载预构建版本 (推荐)

### 步骤

1. **访问 releases 页面**
   - 打开: https://github.com/mozilla/pdf.js/releases

2. **下载最新稳定版本**
   - 找到最新版本 (如 v4.9.155)
   - 下载 `pdfjs-4.9.155-dist.zip`

3. **解压到项目目录**
   ```
   Madoka/
   └── public/
       └── pdfjs/
           ├── build/
           │   ├── pdf.mjs
           │   ├── pdf.worker.mjs
           │   └── ...
           ├── web/
           │   ├── viewer.html  ← 关键文件
           │   ├── viewer.js
           │   ├── viewer.css
           │   └── images/
           └── cmaps/
   ```

4. **修改 viewer.html**
   - 配置 worker 路径
   - 添加 Madoka 主题样式

## 方案二: 克隆仓库并构建

### 步骤

1. **克隆仓库**
   ```bash
   git clone https://github.com/mozilla/pdf.js.git
   cd pdf.js
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **构建 viewer**
   ```bash
   gulp generic
   ```

4. **复制构建文件**
   - 从 `build/generic/` 复制到项目

## 方案三: 使用 CDN (最简单)

直接使用 CDN 链接，无需下载：
```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.9.155/pdf.min.mjs" type="module"></script>
```

## 推荐操作

**推荐方案一**，下载预构建版本最简单可靠。

需要我帮你:
1. 提供修改后的 viewer.html 配置?
2. 编写自动下载脚本?
3. 其他帮助?
