# 新对话创建提示弹窗

## 需求分析

当用户点击"新对话"按钮创建新对话时，显示一个简短的提示弹窗（Toast），告知用户新对话已创建。

## 实现方案

### 方案：创建 Toast 通知组件

创建一个轻量级的 Toast 通知系统，用于显示临时提示信息。

## 实现步骤

### Step 1: 创建 Toast 组件

**文件**: `src/sidepanel/components/common/Toast.tsx`

创建 Toast 组件，功能包括：
- 显示消息内容
- 自动消失（2-3秒）
- 进入/退出动画
- 支持不同类型（success, info, warning, error）

### Step 2: 创建 Toast Context

**文件**: `src/sidepanel/context/ToastContext.tsx`

创建 Toast 上下文，提供：
- `showToast(message, type?)` 方法
- 全局 Toast 状态管理

### Step 3: 添加 Toast 样式

**文件**: `src/sidepanel/index.css`

添加 Toast 相关样式：
- `.toast-container` - Toast 容器（固定在底部）
- `.toast` - 单个 Toast 样式
- 进入/退出动画
- 不同类型的颜色

### Step 4: 集成到 App.tsx

**文件**: `src/sidepanel/App.tsx`

- 在根组件中添加 `ToastProvider`
- 添加 `ToastContainer` 组件

### Step 5: 在创建新对话时调用

**文件**: `src/sidepanel/components/composer/Composer.tsx`

修改新对话按钮的点击处理：
```tsx
onClick={() => {
  createNewConversation()
  showToast('新对话已创建', 'success')
}}
```

**文件**: `src/sidepanel/components/ConversationSelector.tsx`

同样在对话选择器中的新对话按钮添加提示。

### Step 6: 构建验证

- 运行 `npm run build` 确保无编译错误

## 代码示例

### Toast.tsx
```tsx
import { motion, AnimatePresence } from 'framer-motion'

interface ToastProps {
  message: string
  type?: 'success' | 'info' | 'warning' | 'error'
  onClose: () => void
}

export function Toast({ message, type = 'info', onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, 2500)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <motion.div
      className={`toast toast-${type}`}
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
    >
      <span className="toast-icon">{type === 'success' ? '✓' : 'ℹ'}</span>
      <span className="toast-message">{message}</span>
    </motion.div>
  )
}
```

### ToastContext.tsx
```tsx
interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; type: ToastType }>>([])

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
  }, [])

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-container">
        <AnimatePresence>
          {toasts.map(toast => (
            <Toast key={toast.id} {...toast} onClose={() => removeToast(toast.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within ToastProvider')
  return context
}
```
