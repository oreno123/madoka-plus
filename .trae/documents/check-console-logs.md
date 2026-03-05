# 查看控制台日志指南

## 需要查看的控制台

### 1. PDF 查看器页面的控制台（最重要）

**步骤**：
1. 打开一个 PDF 文件，点击弹窗中的"使用 Madoka 查看"
2. 进入 PDF 查看器页面后，按 `F12` 或 `Ctrl+Shift+J` 打开开发者工具
3. 切换到 **Console** 标签
4. 查看是否有 `[Madoka PDF]` 开头的日志

**期望看到的日志**：
```
[Madoka PDF] viewer-config.js 开始加载
[Madoka PDF] PDFViewerApplicationOptions 已配置
[Madoka PDF] 设置延迟启动...
[Madoka PDF] 延迟结束，开始执行
[Madoka PDF] openPdfWhenReady 被调用
[Madoka PDF] URL 参数 file: xxx.pdf
[Madoka PDF] 准备加载 PDF: https://...
```

### 2. 原始 PDF 页面的控制台

**步骤**：
1. 在显示"使用 Madoka 查看"弹窗的页面
2. 按 `F12` 打开开发者工具
3. 切换到 **Console** 标签
4. 查看是否有 `[Madoka PDF]` 开头的日志

### 3. Service Worker 控制台

**步骤**：
1. 点击扩展图标 → 管理扩展程序
2. 找到 Madoka 扩展，点击"背景页"或"Service Worker"
3. 查看 Console 标签

## 常见问题

### 没有看到任何日志
- 检查扩展是否正确加载
- 刷新页面后重试
- 确认 viewer-config.js 文件存在

### 只看到部分日志
- 告诉我你看到的最新的日志是什么
- 这样我可以判断问题出在哪里

## 截图建议

如果方便的话，请截图 PDF 查看器页面的控制台日志，这样我可以更准确地判断问题。
