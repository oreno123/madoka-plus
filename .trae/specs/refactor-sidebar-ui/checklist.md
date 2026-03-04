# Checklist

## 组件实现
- [ ] ConversationSelector 组件已创建并实现日期分组功能
- [ ] ConversationSelector 支持当前对话高亮
- [ ] ConversationSelector 支持删除对话
- [ ] ConversationSelector 显示空状态提示

## Context 修改
- [ ] ChatContext 中 sidebarOpen 状态已移除
- [ ] toggleSidebar 方法已移除
- [ ] 相关类型定义已更新

## Composer 修改
- [ ] Composer 底部工具栏左侧有新对话按钮
- [ ] 新对话按钮旁有对话选择器按钮
- [ ] ConversationSelector 下拉组件正确集成
- [ ] 设置页面入口按钮已添加

## App.tsx 重构
- [ ] Sidebar 组件引用已移除
- [ ] sidebarOpen 相关条件渲染已移除
- [ ] header 组件已简化
- [ ] 设置页面和记忆页面正常显示

## 代码清理
- [ ] Sidebar.tsx 已删除或简化
- [ ] sidebar 目录下无用组件已删除
- [ ] CSS 中侧边栏相关样式已清理

## 功能验证
- [ ] 构建成功无编译错误
- [ ] 新对话创建功能正常
- [ ] 对话切换功能正常
- [ ] 设置页面入口和返回功能正常
