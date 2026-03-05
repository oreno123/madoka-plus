# 分析翻译返回 URL 的问题

## 问题

调用翻译 API 后，返回了 `https://linux.do/t/topic/111737` 这个 URL，而不是翻译结果。

## 可能原因

1. **API 返回了错误页面** - DeepLX 服务可能返回了重定向或错误页面
2. **服务不可用** - 该 DeepLX 实例可能已下线或变更
3. **响应格式变化** - API 响应格式可能已改变

## 分析

`linux.do` 是一个技术论坛，这个 URL 可能是：
- DeepLX 服务的说明页面
- 错误/限制提示页面
- 服务已迁移的公告

## 解决方案

### Step 1: 移除不可用的服务

从服务列表中移除返回异常 URL 的服务：

```typescript
const services = [
  // 移除 'https://dplx.xi-xu.me/deepl' - 返回异常
  'https://api.deeplx.org/translate',
  'https://deeplx.mingming.dev/translate',
]
```

### Step 2: 添加响应验证

检查响应是否为有效的翻译结果：

```typescript
const json = await res.json()

// 验证响应格式
if (typeof json === 'string' && json.includes('http')) {
  throw new Error('Invalid response: received URL instead of translation')
}

if (!json.data && !json.translated_text) {
  throw new Error('Invalid response format')
}
```

### Step 3: 使用其他翻译服务

考虑使用其他免费翻译 API：
- Google Translate API（非官方）
- LibreTranslate
- MyMemory API

## 推荐操作

1. 移除 `https://dplx.xi-xu.me/deepl` 服务
2. 保留其他两个服务
3. 添加响应格式验证
