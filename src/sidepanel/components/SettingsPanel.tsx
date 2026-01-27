/**
 * SettingsPanel Component
 * Settings configuration panel
 */

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useChatContext } from '../context/ChatContext'
import { useSettings } from '../hooks/useSettings'
import { variants } from '../styles/animations'
import { MODEL_OPTIONS, MAX_RESULTS_OPTIONS } from '../../shared/constants'
import { ThemeToggleSwitch } from './common/ThemeToggle'

const CAPTCHA_SETTINGS_KEY = 'madoka_captcha_settings'

export function SettingsPanel() {
  const { setView } = useChatContext()
  const { config, loading, saving, saveStatus, updateConfig, save } = useSettings()
  const [showPassword, setShowPassword] = useState(false)
  const [captchaStatus, setCaptchaStatus] = useState<string | null>(null)
  const [autoFillOnAppear, setAutoFillOnAppear] = useState(true)

  useEffect(() => {
    chrome.storage.local.get(CAPTCHA_SETTINGS_KEY, (o) => {
      const s = (o[CAPTCHA_SETTINGS_KEY] as { autoFillOnAppear?: boolean }) ?? {}
      setAutoFillOnAppear(s.autoFillOnAppear !== false)
    })
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-[var(--bg-primary)]">
        <div className="w-6 h-6 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <motion.div
      className="h-full bg-[var(--bg-primary)] flex flex-col"
      variants={variants.settingsPanel}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]">
        <motion.button
          className="p-2 -ml-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-lg transition-colors"
          onClick={() => setView('chat')}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
          </svg>
        </motion.button>
        <span className="font-semibold text-[var(--text-primary)]">Settings</span>
      </header>

      {/* Settings content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 hide-scrollbar">
        {/* Appearance */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            Appearance
          </h3>
          
          <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
            <div>
              <div className="text-sm text-[var(--text-primary)]">Dark Mode</div>
              <div className="text-xs text-[var(--text-muted)]">Switch between light and dark theme</div>
            </div>
            <ThemeToggleSwitch />
          </div>
        </section>

        {/* API Configuration */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            API Configuration
          </h3>

          {/* API Key */}
          <div className="space-y-2">
            <label className="text-sm text-[var(--text-primary)]">Tongyi API Key</label>
            <div className="flex gap-2">
              <input
                type={showPassword ? 'text' : 'password'}
                className="flex-1 px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                value={config.apiKey}
                onChange={(e) => updateConfig('apiKey', e.target.value)}
                placeholder="sk-xxxxxxxx"
              />
              <button
                className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-lg transition-colors"
                onClick={() => setShowPassword(!showPassword)}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Model selection */}
          <div className="space-y-2 mt-4">
            <label className="text-sm text-[var(--text-primary)]">Model</label>
            <select
              className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
              value={config.model}
              onChange={(e) => updateConfig('model', e.target.value)}
            >
              {MODEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Search Settings */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            Search Settings
          </h3>

          {/* Default search engine */}
          <div className="space-y-2">
            <label className="text-sm text-[var(--text-primary)]">Default Search Engine</label>
            <div className="flex gap-2">
              <button
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  config.searchEngine === 'bing'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
                onClick={() => updateConfig('searchEngine', 'bing')}
              >
                Bing
              </button>
              <button
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  config.searchEngine === 'google'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'
                }`}
                onClick={() => updateConfig('searchEngine', 'google')}
              >
                Google
              </button>
            </div>
          </div>

          {/* Max results */}
          <div className="space-y-2 mt-4">
            <label className="text-sm text-[var(--text-primary)]">Max Search Results</label>
            <select
              className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
              value={config.maxResults}
              onChange={(e) => updateConfig('maxResults', parseInt(e.target.value))}
            >
              {MAX_RESULTS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* 验证码识别（ddddocr_web） */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            验证码识别
          </h3>
          <div className="text-xs text-[var(--text-muted)] mb-3">
            在当前标签页自动识别并填写验证码，基于 ddddocr 模型本地计算，无需服务器。
          </div>

          <div className="flex items-center justify-between p-3 mb-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
            <div>
              <div className="text-sm text-[var(--text-primary)]">验证码一出现即填、刷新后自动重填</div>
              <div className="text-xs text-[var(--text-muted)]">开启后自动检测并填写，点击刷新验证码时也会重填</div>
            </div>
            <button
              onClick={async () => {
                const next = !autoFillOnAppear
                setAutoFillOnAppear(next)
                const prev = await new Promise<Record<string, unknown>>((resolve) => {
                  chrome.storage.local.get(CAPTCHA_SETTINGS_KEY, (o) => resolve(o as Record<string, unknown>))
                })
                const s = (prev[CAPTCHA_SETTINGS_KEY] as Record<string, unknown>) ?? {}
                await new Promise<void>((resolve) => {
                  chrome.storage.local.set(
                    { [CAPTCHA_SETTINGS_KEY]: { ...s, autoFillOnAppear: next } },
                    () => resolve()
                  )
                })
                try {
                  await chrome.runtime.sendMessage({ action: 'captchaRestartLoop' })
                } catch {
                  /* ignore */
                }
              }}
              className={`
                relative w-10 h-5 rounded-full transition-colors
                ${autoFillOnAppear ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-tertiary)] border border-[var(--border-primary)]'}
              `}
              title={autoFillOnAppear ? '关闭自动填写' : '开启自动填写'}
            >
              <motion.div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
                initial={false}
                animate={{ left: autoFillOnAppear ? '22px' : '2px' }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <motion.button
              className="w-full py-2 text-sm font-medium rounded-lg bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] transition-colors disabled:opacity-50"
              onClick={async () => {
                setCaptchaStatus(null)
                try {
                  const r = await chrome.runtime.sendMessage({ action: 'captchaAutoFill' }) as {
                    success?: boolean
                    filled?: number
                    errors?: string[]
                  }
                  if (r?.success && (r.filled ?? 0) > 0) {
                    setCaptchaStatus(`已填写 ${r.filled} 个验证码`)
                  } else if (r?.errors?.length) {
                    setCaptchaStatus(r.errors[0] || '识别失败')
                  } else {
                    setCaptchaStatus('当前页面未检测到验证码')
                  }
                } catch (e) {
                  setCaptchaStatus((e as Error).message || '请确保已在验证码页面打开 Madoka')
                }
                setTimeout(() => setCaptchaStatus(null), 4000)
              }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              识别并填写验证码
            </motion.button>
            <motion.button
              className="w-full py-2 text-sm font-medium rounded-lg bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] transition-colors disabled:opacity-50"
              onClick={async () => {
                setCaptchaStatus(null)
                try {
                  await chrome.runtime.sendMessage({ action: 'captchaPickUp' })
                  setCaptchaStatus('请先在当前标签页点击验证码图片，再点击输入框')
                } catch (e) {
                  setCaptchaStatus((e as Error).message || '请确保已在验证码页面打开 Madoka')
                }
                setTimeout(() => setCaptchaStatus(null), 6000)
              }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              手动添加验证码规则
            </motion.button>
          </div>
          {captchaStatus && (
            <p className="mt-2 text-xs text-[var(--text-muted)]">{captchaStatus}</p>
          )}
        </section>
      </div>

      {/* Save button */}
      <div className="p-4 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)]">
        <motion.button
          className="w-full py-2.5 bg-[var(--accent-primary)] text-white text-sm font-semibold rounded-xl disabled:opacity-50"
          onClick={save}
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </motion.button>

        {/* Status message */}
        {saveStatus !== 'idle' && (
          <motion.div
            className={`mt-2 text-center text-xs ${
              saveStatus === 'success' ? 'text-[var(--accent-success)]' : 'text-[var(--accent-danger)]'
            }`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {saveStatus === 'success' ? '✓ Settings saved' : '✕ Failed to save'}
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
