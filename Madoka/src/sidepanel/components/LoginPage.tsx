import { useState } from 'react'
import { saveApiKey } from '../../shared/apiKeyStorage'
import {
  saveBackendApiKey,
  saveBackendToken,
  saveBackendUsername,
  saveBackendUrl,
} from '../../shared/apiKeyStorage'
import {
  registerUser,
  loginUser,
  getApiKeys,
  generateApiKey,
} from '../../background/backendClient'

/** 与注册/登录共用，避免多处硬编码 */
const DEFAULT_BACKEND_URL = 'http://121.43.69.144:3003'

/** 列表接口若返回掩码（含 *），无法用于 Bearer，需走 generate */
function isUsableBackendApiKey(raw: string | undefined): boolean {
  if (raw == null || typeof raw !== 'string') return false
  const s = raw.trim()
  if (!s || s.includes('*')) return false
  return s.startsWith('mk-')
}

export function LoginPage() {
  const [apiKey, setApiKey] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [loginMode, setLoginMode] = useState<'direct' | 'backend'>('direct')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  
  const [isRegisterMode, setIsRegisterMode] = useState(false)
  const [registerUsername, setRegisterUsername] = useState('')
  const [registerPassword, setRegisterPassword] = useState('')
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('')
  const [registerError, setRegisterError] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  
  const handleRegister = async () => {
    setRegisterError('')
    setIsRegistering(true)

    const trimmedUsername = registerUsername.trim()
    const trimmedPassword = registerPassword.trim()
    const trimmedConfirmPassword = registerConfirmPassword.trim()

    if (!trimmedUsername || !trimmedPassword || !trimmedConfirmPassword) {
      setRegisterError('用户名和密码不能为空')
      setIsRegistering(false)
      return
    }

    if (trimmedPassword.length < 6) {
      setRegisterError('密码长度至少为 6 位')
      setIsRegistering(false)
      return
    }

    if (trimmedPassword !== trimmedConfirmPassword) {
      setRegisterError('两次输入的密码不一致')
      setIsRegistering(false)
      return
    }

    try {
      const result = await registerUser(
        DEFAULT_BACKEND_URL,
        trimmedUsername,
        trimmedPassword
      )

      if (result.success) {
        setRegisterError('')
        setIsRegistering(false)
        setIsRegisterMode(false)
        setRegisterUsername('')
        setRegisterPassword('')
        setRegisterConfirmPassword('')
        alert('注册成功！请登录您的账户')
      } else {
        setRegisterError(result.message || '注册失败')
        setIsRegistering(false)
      }
    } catch (e) {
      console.error('[LoginPage] 注册失败:', e)
      setRegisterError('注册失败，请重试')
      setIsRegistering(false)
    }
  }

  const handleSave = async () => {
    setError('')
    setIsSaving(true)

    try {
      if (loginMode === 'direct') {
        const trimmedKey = apiKey.trim()

        if (!trimmedKey) {
          setError('请输入 API Key')
          setIsSaving(false)
          return
        }

        await saveApiKey(trimmedKey)
        window.location.reload()
      } else {
        const trimmedUsername = username.trim()
        const trimmedPassword = password.trim()

        if (!trimmedUsername || !trimmedPassword) {
          setError('用户名和密码不能为空')
          setIsSaving(false)
          return
        }

        const result = await loginUser(
          DEFAULT_BACKEND_URL,
          trimmedUsername,
          trimmedPassword
        )

        if (result.success && result.token) {
          await saveBackendToken(result.token)
          await saveBackendUsername(trimmedUsername)
          await saveBackendUrl(DEFAULT_BACKEND_URL)

          const keysRes = await getApiKeys(DEFAULT_BACKEND_URL, result.token)
          const activeKeys =
            keysRes.success && keysRes.keys?.length
              ? keysRes.keys.filter((k) => k.is_active)
              : []

          let apiKeyToSave: string | null = null

          const byName = activeKeys.find(
            (k) => k.key_name === '默认 Key' && isUsableBackendApiKey(k.api_key),
          )
          if (byName) {
            apiKeyToSave = byName.api_key.trim()
          } else {
            const anyFull = activeKeys.find((k) => isUsableBackendApiKey(k.api_key))
            if (anyFull) {
              apiKeyToSave = anyFull.api_key.trim()
            }
          }

          if (!apiKeyToSave) {
            const gen = await generateApiKey(DEFAULT_BACKEND_URL, result.token, '默认 Key')
            if (gen.success && gen.api_key) {
              apiKeyToSave = gen.api_key.trim()
            }
          }

          if (apiKeyToSave) {
            await saveBackendApiKey(apiKeyToSave)
            window.location.reload()
          } else {
            setError('获取或生成 API Key 失败')
            setIsSaving(false)
          }
        } else {
          setError(result.message || '登录失败')
          setIsSaving(false)
        }
      }
    } catch (e) {
      console.error('[LoginPage] 保存失败:', e)
      setError('保存失败，请重试')
      setIsSaving(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave()
    }
  }

  return (
    <div className="h-full flex flex-col items-center justify-center p-8 bg-[var(--bg-primary)]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            登录 Madoka
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {loginMode === 'direct' 
              ? '请使用您的通义千问 API Key 登录以使用 AI 功能'
              : '请使用您的后端账号登录以使用 AI 功能'}
          </p>
        </div>

        <div className="bg-[var(--bg-secondary)] rounded-xl p-6 space-y-4 border border-[var(--border-primary)]">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              选择登录方式
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('direct')
                  setError('')
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  loginMode === 'direct'
                    ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
              >
                直接 API Key
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('backend')
                  setError('')
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  loginMode === 'backend'
                    ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
              >
                后端登录
              </button>
            </div>
          </div>

          {loginMode === 'backend' && (
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setIsRegisterMode(false)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  !isRegisterMode
                    ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
              >
                登录
              </button>
              <button
                type="button"
                onClick={() => setIsRegisterMode(true)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  isRegisterMode
                    ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
              >
                注册
              </button>
            </div>
          )}

          {loginMode === 'direct' ? (
            <>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  填写 API Key
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  请前往阿里云控制台获取 API Key 并粘贴到下方
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-primary)]">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent"
                  autoFocus
                />
                {error && (
                  <div className="text-sm text-red-500">
                    {error}
                  </div>
                )}
              </div>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="w-full py-2.5 px-4 bg-[var(--accent-primary)] hover:bg-[var(--accent-secondary)] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? '登录中...' : '登录'}
              </button>
              <div className="text-center">
                <a
                  href="https://dashscope.console.aliyun.com/apiKey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[var(--accent-primary)] hover:underline"
                >
                  如何获取 API Key？
                </a>
              </div>
            </>
          ) : (
            <>
              {isRegisterMode ? (
                <>
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      创建新账户
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      请填写以下信息创建新账户
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-[var(--text-primary)]">
                        用户名
                      </label>
                      <input
                        type="text"
                        value={registerUsername}
                        onChange={(e) => setRegisterUsername(e.target.value)}
                        placeholder="请输入用户名"
                        className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-[var(--text-primary)]">
                        密码
                      </label>
                      <input
                        type="password"
                        value={registerPassword}
                        onChange={(e) => setRegisterPassword(e.target.value)}
                        placeholder="请输入密码（至少 6 位）"
                        className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-[var(--text-primary)]">
                        确认密码
                      </label>
                      <input
                        type="password"
                        value={registerConfirmPassword}
                        onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                        placeholder="请再次输入密码"
                        className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                      />
                    </div>
                    
                    {registerError && (
                      <div className="text-sm text-red-500">
                        {registerError}
                      </div>
                    )}
                    
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleRegister}
                        disabled={isRegistering}
                        className="flex-1 py-2.5 px-4 bg-[var(--accent-primary)] hover:bg-[var(--accent-secondary)] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isRegistering ? '注册中...' : '注册'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRegisterMode(false)}
                        className="flex-1 py-2.5 px-4 bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] rounded-lg font-medium transition-colors"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                  
                  <div className="text-xs text-[var(--text-tertiary)] space-y-1">
                    <p>• 用户名长度：3-20 个字符</p>
                    <p>• 密码长度：至少 6 个字符</p>
                    <p>• 已有账户？请点击"登录"按钮</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      后端登录
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      请输入您的后端账号和密码
                    </p>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-[var(--text-primary)]">
                        用户名
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="请输入用户名"
                        className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-[var(--text-primary)]">
                        密码
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="请输入密码"
                        className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent"
                      />
                    </div>
                    {error && (
                      <div className="text-sm text-red-500">
                        {error}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex-1 py-2.5 px-4 bg-[var(--accent-primary)] hover:bg-[var(--accent-secondary)] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSaving ? '登录中...' : '登录'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('direct')
                        setError('')
                      }}
                      className="flex-1 py-2.5 px-4 bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] rounded-lg font-medium transition-colors"
                    >
                      切换到 API Key
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="text-xs text-[var(--text-tertiary)] space-y-1">
          <p>• {loginMode === 'direct' ? 'API Key 仅存储在您的浏览器本地' : '后端 Token 和 API Key 仅存储在您的浏览器本地'}</p>
          <p>• 您可在设置中修改或清除登录信息</p>
        </div>
      </div>
    </div>
  )
}
