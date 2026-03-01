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
import { sendToBackground } from '../../shared/messaging'
import type { MemorySettings, ObsidianSettings, Episode } from '../../shared/memory-types'
import { DEFAULT_MEMORY_SETTINGS } from '../../shared/memory-types'

export function SettingsPanel() {
  const { setView } = useChatContext()
  const { config, loading, saving, saveStatus, updateConfig, save } = useSettings()
  const [showPassword, setShowPassword] = useState(false)
  const [memorySettings, setMemorySettings] = useState<MemorySettings>(DEFAULT_MEMORY_SETTINGS)
  const [memoryLoading, setMemoryLoading] = useState(true)
  const [memorySaving, setMemorySaving] = useState(false)
  const [memorySaveStatus, setMemorySaveStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [obsidianSettings, setObsidianSettings] = useState<ObsidianSettings | null>(null)
  const [, setObsidianLoading] = useState(true)
  const [obsidianError, setObsidianError] = useState<string | null>(null)
  const [selectingDir, setSelectingDir] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<{ success: number; failed: number } | null>(null)

  useEffect(() => {
    const loadMemorySettings = async () => {
      try {
        // 并行加载设置，带超时保护
        const [res, obsRes] = await Promise.all([
          sendToBackground<{ success: boolean; settings: MemorySettings }>({ action: 'memoryGetSettings' }),
          sendToBackground<{ success: boolean; settings: ObsidianSettings }>({ action: 'memoryGetObsidianSettings' })
        ])
        
        if (res.success && res.settings) {
          setMemorySettings(res.settings)
        }
        if (obsRes.success && obsRes.settings) {
          setObsidianSettings(obsRes.settings)
        }
      } catch (e) {
        console.error('[Settings] 加载记忆设置失败:', e)
      } finally {
        setMemoryLoading(false)
        setObsidianLoading(false)
      }
    }
    loadMemorySettings()
  }, [])

  const updateMemorySetting = (key: keyof MemorySettings, value: unknown) => {
    setMemorySettings((prev) => ({ ...prev, [key]: value as never }))
  }

  const saveMemorySettings = async () => {
    setMemorySaving(true)
    setMemorySaveStatus('idle')
    try {
      const res = await sendToBackground<{ success: boolean }>({ action: 'memorySaveSettings', settings: memorySettings })
      if (res.success) {
        setMemorySaveStatus('success')
        setTimeout(() => setMemorySaveStatus('idle'), 2000)
      } else {
        setMemorySaveStatus('error')
      }
    } catch (e) {
      console.error('[Settings] 保存记忆设置失败:', e)
      setMemorySaveStatus('error')
    } finally {
      setMemorySaving(false)
    }
  }

  const handleSelectObsidianDir = async () => {
    setSelectingDir(true)
    setObsidianError(null)
    try {
      if (typeof window.showDirectoryPicker !== 'function') {
        setObsidianError('您的浏览器不支持选择目录功能')
        return
      }
      const dirHandle = await window.showDirectoryPicker()
      const res = await sendToBackground<{ success: boolean }>({
        action: 'memorySaveObsidianSettings',
        settings: { rootDirHandle: dirHandle }
      })
      if (res.success) {
        setObsidianSettings(prev => prev ? { ...prev, rootDirHandle: dirHandle } : {
          rootDirHandle: dirHandle,
          subDir: 'MadokaMemory',
          frontmatterFormat: 'yaml',
          lastSyncAt: 0
        })
      } else {
        setObsidianError('保存设置失败')
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        // 用户取消选择，不显示错误
      } else if ((err as Error).name === 'SecurityError') {
        setObsidianError('权限被拒绝：无法访问所选目录')
      } else {
        setObsidianError('选择目录失败：' + (err as Error).message)
      }
    } finally {
      setSelectingDir(false)
    }
  }

  const handleSyncToObsidian = async () => {
    if (!obsidianSettings?.rootDirHandle) {
      setObsidianError('请先选择 Obsidian 库目录')
      return
    }
    setSyncing(true)
    setSyncResult(null)
    setObsidianError(null)
    try {
      // 获取所有记忆
      const allRes = await sendToBackground<{ success: boolean; episodes?: Episode[] }>({ action: 'memoryGetAll' })
      if (!allRes.success || !allRes.episodes) {
        setObsidianError('获取记忆失败')
        return
      }
      // 筛选未同步的记忆
      const unsynced = allRes.episodes.filter(ep => ep.syncStatus !== 'success')
      if (unsynced.length === 0) {
        setSyncResult({ success: 0, failed: 0 })
        return
      }
      // 导入 writeEpisodesToObsidianWithHandle
      const { writeEpisodesToObsidianWithHandle } = await import('../../background/obsidianSync')
      const result = await writeEpisodesToObsidianWithHandle(
        obsidianSettings.rootDirHandle as FileSystemDirectoryHandle,
        unsynced
      )
      // 更新同步状态
      for (const entry of result.writtenEntries) {
        await sendToBackground({
          action: 'memoryUpdateEpisodeSyncStatus',
          uid: entry.uid,
          syncStatus: 'success',
          markdownPath: entry.markdownPath
        })
      }
      setSyncResult({ success: result.written, failed: result.failed })
    } catch (err) {
      setObsidianError('同步失败：' + (err as Error).message)
    } finally {
      setSyncing(false)
    }
  }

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

          {/* GitHub Token（找项目功能限流） */}
          <div className="space-y-2 mt-4">
            <label className="text-sm text-[var(--text-primary)]">GitHub Token（可选）</label>
            <input
              type={showPassword ? 'text' : 'password'}
              className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
              value={config.githubToken ?? ''}
              onChange={(e) => updateConfig('githubToken', e.target.value)}
              placeholder="ghp_xxx（不填则使用未认证限流）"
            />
            <div className="text-xs text-[var(--text-muted)]">
              用于「找项目」时提高 GitHub API 限流上限；不填也可用，仅限流更严。
            </div>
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

        {/* Memory Settings */}
        {!memoryLoading && (
          <section>
            <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
              记忆系统
            </h3>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
                <div>
                  <div className="text-sm text-[var(--text-primary)]">启用记忆</div>
                  <div className="text-xs text-[var(--text-muted)]">自动保存对话中的重要信息</div>
                </div>
                <button
                  onClick={() => updateMemorySetting('enabled', !memorySettings.enabled)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    memorySettings.enabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-tertiary)]'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      memorySettings.enabled ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
                <div>
                  <div className="text-sm text-[var(--text-primary)]">用户画像</div>
                  <div className="text-xs text-[var(--text-muted)]">记录您的偏好和特征</div>
                </div>
                <button
                  onClick={() => updateMemorySetting('userProfileEnabled', !memorySettings.userProfileEnabled)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    memorySettings.userProfileEnabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-tertiary)]'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      memorySettings.userProfileEnabled ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
                <div>
                  <div className="text-sm text-[var(--text-primary)]">Obsidian 同步</div>
                  <div className="text-xs text-[var(--text-muted)]">将记忆同步到 Obsidian 笔记</div>
                </div>
                <button
                  onClick={() => updateMemorySetting('obsidianSyncEnabled', !memorySettings.obsidianSyncEnabled)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    memorySettings.obsidianSyncEnabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-tertiary)]'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      memorySettings.obsidianSyncEnabled ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Obsidian 目录选择和同步 */}
              {memorySettings.obsidianSyncEnabled && (
                <div className="p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-[var(--text-primary)]">Obsidian 库目录</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {obsidianSettings?.rootDirHandle
                          ? '已选择目录'
                          : '请选择 Obsidian 库根目录'}
                      </div>
                    </div>
                    <motion.button
                      className="px-3 py-1.5 bg-[var(--accent-primary)] text-white text-xs font-medium rounded-lg disabled:opacity-50"
                      onClick={handleSelectObsidianDir}
                      disabled={selectingDir}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {selectingDir ? '选择中...' : '选择目录'}
                    </motion.button>
                  </div>

                  {obsidianSettings?.rootDirHandle && (
                    <motion.button
                      className="w-full py-2 bg-[var(--bg-tertiary)] text-[var(--text-primary)] text-sm font-medium rounded-lg border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50"
                      onClick={handleSyncToObsidian}
                      disabled={syncing}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      {syncing ? '同步中...' : '立即同步到 Obsidian'}
                    </motion.button>
                  )}

                  {syncResult && (
                    <motion.div
                      className="text-center text-xs text-[var(--accent-success)]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      同步完成：成功 {syncResult.success} 条，失败 {syncResult.failed} 条
                    </motion.div>
                  )}

                  {obsidianError && (
                    <motion.div
                      className="text-xs text-[var(--accent-danger)]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {obsidianError}
                    </motion.div>
                  )}
                </div>
              )}

              <motion.button
                className="w-full py-2 bg-[var(--bg-tertiary)] text-[var(--text-primary)] text-sm font-medium rounded-lg border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50"
                onClick={saveMemorySettings}
                disabled={memorySaving}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                {memorySaving ? '保存中...' : '保存记忆设置'}
              </motion.button>

              {memorySaveStatus !== 'idle' && (
                <motion.div
                  className={`text-center text-xs ${
                    memorySaveStatus === 'success' ? 'text-[var(--accent-success)]' : 'text-[var(--accent-danger)]'
                  }`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  {memorySaveStatus === 'success' ? '✓ 记忆设置已保存' : '✕ 保存失败'}
                </motion.div>
              )}
            </div>
          </section>
        )}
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
