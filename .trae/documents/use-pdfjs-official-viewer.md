# 使用 PDF.js 官方 Viewer

## 方案

使用 PDF.js 自带的完整 viewer，而不是自定义渲染。

## 实现步骤

### Step 1: 复制 PDF.js 官方 viewer 文件

PDF.js 的 node_modules 中包含完整的 viewer：
- `node_modules/pdfjs-dist/web/viewer.html`
- `node_modules/pdfjs-dist/web/viewer.js`
- `node_modules/pdfjs-dist/web/viewer.css`

### Step 2: 修改 viewer 配置

修改官方 viewer 的配置，使其能在扩展中工作：
- 设置正确的 worker 路径
- 配置 PDF 文件来源
- 添加 Madoka 划词翻译支持

### Step 3: 修改 pdf-handler.ts

重定向到官方 viewer 而不是自定义 viewer。

### Step 4: 构建验证

运行 `npm run build` 确保无错误。

## 优点

- 官方 viewer 经过充分测试
- 文本层渲染正确
- 功能完整（缩放、搜索、大纲等）

## 缺点

- 界面需要自定义样式以匹配 Madoka 主题
- 体积较大
