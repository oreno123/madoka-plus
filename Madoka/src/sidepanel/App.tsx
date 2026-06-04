/**
 * Madoka App
 * AI-powered browser assistant
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { ChatProvider, useChatContext } from './context/ChatContext'
import { ToastProvider } from './context/ToastContext'
import { useSettings } from './hooks/useSettings'
import { useChat } from './hooks/useChat'
import { MessageList } from './components/MessageList'
import { Composer } from './components/composer'
import { SettingsPanel } from './components/SettingsPanel'

import { LinkSummaryPanel } from './components/LinkSummaryPanel'
import { LoginPage } from './components/LoginPage'
import { ConversationSelector } from './components/ConversationSelector'
import { WelcomeAnimation } from './components/WelcomeAnimation'
import { hasAnyApiKey } from '../shared/apiKeyStorage'
import { motion } from 'framer-motion'

function MainContent() {
  const {
    state,
    messages,
    setView,
    activeConversation,
    dispatch,
  } = useChatContext()
  const { view, isResponding, linkSummary } = state
  const [conversationSelectorOpen, setConversationSelectorOpen] = useState(false)
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const titleInputRef = useRef<HTMLInputElement>(null)

  const handleStartEditTitle = useCallback(() => {
    setEditTitle(activeConversation?.title || '新对话')
    setIsEditingTitle(true)
    requestAnimationFrame(() => titleInputRef.current?.select())
  }, [activeConversation?.title])

  const handleSaveTitle = useCallback(() => {
    setIsEditingTitle(false)
    const trimmed = editTitle.trim()
    if (trimmed && activeConversation && trimmed !== activeConversation.title) {
      dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: activeConversation.id, title: trimmed } })
    }
  }, [editTitle, activeConversation, dispatch])

  const handleTitleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSaveTitle()
    else if (e.key === 'Escape') setIsEditingTitle(false)
  }, [handleSaveTitle])

  // Show link summary panel
  if (view === 'linkSummary' && linkSummary) {
    return (
      <motion.div
        className="flex-1 flex flex-col h-full bg-[var(--bg-primary)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <LinkSummaryPanel linkSummary={linkSummary} />
      </motion.div>
    )
  }

  // Show settings panel
  if (view === 'settings') {
    return (
      <motion.div
        className="flex-1 flex flex-col h-full bg-[var(--bg-primary)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <SettingsPanel />
      </motion.div>
    )
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-[var(--bg-primary)]">
      {/* Header - conversation name left, actions + status right */}
      <header className="flex items-center px-4 py-1.5 bg-[var(--bg-primary)]">
        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            className="text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-secondary)] border border-[var(--accent-primary)] rounded px-1.5 py-0.5 w-[160px] outline-none"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={handleTitleKeyDown}
            maxLength={40}
          />
        ) : (
          <span
            className="text-sm font-semibold text-[var(--text-primary)] truncate max-w-[160px] cursor-pointer hover:text-[var(--accent-primary)] transition-colors"
            onClick={handleStartEditTitle}
            title="点击修改对话名称"
          >
            {activeConversation?.title || '新对话'}
          </span>
        )}

        {/* 右上：对话列表、设置 */}
        <div className="flex items-center gap-1 ml-auto">
          <div className="conversation-selector-wrapper">
            <button
              className="composer-tool-btn"
              onClick={() => setConversationSelectorOpen(!conversationSelectorOpen)}
              title="对话列表"
              type="button"
            >
              <ChatListIcon />
            </button>
            <ConversationSelector
              isOpen={conversationSelectorOpen}
              onClose={() => setConversationSelectorOpen(false)}
            />
          </div>
          <button
            className="composer-tool-btn"
            onClick={() => setView('settings')}
            title="设置"
            type="button"
          >
            <SettingsIcon />
          </button>
          {isResponding && (
            <div className="flex items-center gap-1.5 ml-2 text-xs text-[var(--text-muted)]">
              <span className="w-1.5 h-1.5 bg-[var(--accent-success)] rounded-full animate-pulse" />
              <span>Thinking...</span>
            </div>
          )}
        </div>
      </header>

      {/* Main chat area */}
      <main className="flex-1 overflow-hidden flex flex-col container-chat">
        <div className="chat-area">
          <div className="flex-1 overflow-hidden">
            {messages.length === 0 ? (
              <ChatWelcome />
            ) : (
              <MessageList />
            )}
          </div>
          <Composer />
        </div>
      </main>
    </div>
  )
}

function ChatWelcome() {
  const { dispatch, fetchCurrentPage, addContextRef, resolveContextRef, clearContextRefs } = useChatContext()
  const { sendMessages } = useChat()

  const handleSummarizePage = useCallback(async () => {
    try {
      const pageRef = await fetchCurrentPage()
      if (!pageRef) return
      dispatch({ type: 'SET_FORCE_SEARCH', payload: false })
      dispatch({ type: 'SET_FORCE_GITHUB_SEARCH', payload: false })
      addContextRef(pageRef)
      const pageContent = await resolveContextRef(pageRef)
      const resourceInfos = [{
        file_name: pageRef.title || '当前页面',
        file_format: 'text/markdown' as const,
        url: pageRef.url || '',
        id: pageRef.id,
        content: pageContent,
        type: 'page' as const,
        favicon: pageRef.favicon,
      }]
      sendMessages([{
        role: 'user',
        mime_type: 'context/reference',
        meta_data: { resource_infos: resourceInfos },
      }, {
        role: 'user',
        content: '请总结这个页面的内容',
        mime_type: 'text/plain',
      }], undefined, resourceInfos, false)
      clearContextRefs()
    } catch (e) {
      console.error('[ChatWelcome] Failed to summarize page:', e)
    }
  }, [sendMessages, dispatch, fetchCurrentPage, addContextRef, resolveContextRef, clearContextRefs])

  const handleEnableSearch = useCallback(() => {
    dispatch({ type: 'SET_FORCE_SEARCH', payload: true })
    window.dispatchEvent(new CustomEvent('focusComposer'))
  }, [dispatch])

  const handleScreenshot = useCallback(() => {
    window.dispatchEvent(new CustomEvent('startScreenshot'))
  }, [])

  return (
    <motion.div
      className="welcome-container"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {/* Brand: plugin icon + casual name, centered below header */}
      <motion.div
        className="welcome-brand"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
      >
        <img className="welcome-brand-logo" src="/icons/icon32.png" alt="Madoka" />
        <span className="welcome-brand-name">Madoka</span>
      </motion.div>

      {/* Greeting — offset right, decorative quote mark */}
      <motion.div
        className="welcome-greeting-area"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <div className="welcome-greeting-main">你好呀</div>
        <span className="welcome-greeting-sub">需要我做些什么？</span>
      </motion.div>

      {/* Minimal text choices */}
      <motion.div
        className="welcome-choices"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
      >
        <button className="welcome-choice-btn" onClick={handleSummarizePage} type="button">
          <span className="welcome-choice-btn-icon"><SummarizeIcon /></span>
          <span>总结这个页面</span>
        </button>

        <button className="welcome-choice-btn" onClick={handleEnableSearch} type="button">
          <span className="welcome-choice-btn-icon"><SearchIcon /></span>
          <span>联网搜索</span>
        </button>

        <button className="welcome-choice-btn" onClick={handleScreenshot} type="button">
          <span className="welcome-choice-btn-icon"><CameraIcon /></span>
          <span>截屏</span>
        </button>
      </motion.div>
    </motion.div>
  )
}

function AppContent() {
  const { loading } = useSettings()
  const [hasKey, setHasKey] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [showAnimation, setShowAnimation] = useState(true)

  useEffect(() => {
    const checkApiKey = async () => {
      try {
        const keyExists = await hasAnyApiKey()
        setHasKey(keyExists)
      } catch (error) {
        console.error('[AppContent] 检查 API Key 失败:', error)
        setHasKey(false)
      } finally {
        setIsChecking(false)
      }
    }
    checkApiKey()
  }, [])

  if (loading || isChecking) {
    return (
      <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden items-center justify-center">
        <div className="text-[var(--text-secondary)]">Loading...</div>
      </div>
    )
  }

  if (!hasKey) {
    return (
      <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden">
        <LoginPage />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden relative">
      <MainContent />
      {showAnimation && (
        <WelcomeAnimation onComplete={() => setShowAnimation(false)} />
      )}
    </div>
  )
}

function ChatListIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}

// Welcome choice icons — thin-line, modern style
function SummarizeIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m4-10v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2h5.59a2 2 0 011.41.59l3.41 3.41A2 2 0 0118 9.59V10" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="11" cy="11" r="7" strokeLinecap="round" />
      <path strokeLinecap="round" d="M16.5 16.5L21 21" />
      <path strokeLinecap="round" d="M8 8.5a5.5 5.5 0 015.5-1" />
    </svg>
  )
}

function CameraIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <circle cx="12" cy="13" r="3" strokeLinecap="round" />
    </svg>
  )
}

export default function App() {
  return (
    <ChatProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ChatProvider>
  )
}
