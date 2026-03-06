/**
 * Madoka App
 * AI-powered browser assistant
 */

import { ChatProvider, useChatContext } from './context/ChatContext'
import { ToastProvider } from './context/ToastContext'
import { useSettings } from './hooks/useSettings'
import { MessageList } from './components/MessageList'
import { Composer } from './components/composer'
import { SettingsPanel } from './components/SettingsPanel'
import { LinkSummaryPanel } from './components/LinkSummaryPanel'
import { MemoryOverview } from './components/MemoryOverview'
import { ApiKeySetup } from './components/ApiKeySetup'
import { motion } from 'framer-motion'

function MainContent() {
  const {
    state,
    messages,
  } = useChatContext()
  const { view, isResponding, linkSummary } = state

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

  // Show memory overview
  if (view === 'memory') {
    return (
      <motion.div
        className="flex-1 flex flex-col h-full bg-[var(--bg-primary)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <MemoryOverview />
      </motion.div>
    )
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-gradient-to-b from-[var(--bg-secondary)]/10 via-[var(--bg-primary)] to-[var(--bg-primary)]">
      {/* Header - Minimal style with status indicator */}
      <header className="flex items-center px-4 py-2 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white rounded-lg flex items-center justify-center text-xs font-bold">
            M
          </div>
          <span className="text-sm font-semibold text-[var(--text-primary)]">Madoka</span>
        </div>
        
        {/* Status indicator */}
        {isResponding && (
          <div className="flex items-center gap-1.5 ml-auto text-xs text-[var(--text-muted)]">
            <span className="w-1.5 h-1.5 bg-[var(--accent-success)] rounded-full animate-pulse" />
            <span>Thinking...</span>
          </div>
        )}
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
  return (
    <motion.div
      className="flex flex-col items-center justify-center h-full text-center px-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {/* Logo */}
      <motion.div
        className="w-14 h-14 bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white rounded-2xl flex items-center justify-center text-xl font-bold mb-5 shadow-lg"
        animate={{ scale: [1, 1.02, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        M
      </motion.div>

      {/* Title */}
      <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
        How can I help you?
      </h2>

      {/* Description */}
      <p className="text-sm text-[var(--text-secondary)] mb-8 max-w-sm">
        Ask anything. Type <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">@</kbd> to reference tabs, bookmarks, or history.
      </p>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-2 justify-center max-w-md">
        <QuickPrompt icon="🔍" label="Search the web" prompt="/search " />
        <QuickPrompt icon="📄" label="Read current page" prompt="Read this page and summarize it" />
        <QuickPrompt icon="💡" label="Explain this" prompt="Explain what this page is about" />
      </div>
    </motion.div>
  )
}

function QuickPrompt({ icon, label, prompt }: { icon: string; label: string; prompt: string }) {
  const { addMessage } = useChatContext()
  
  return (
    <button
      onClick={() => {
        addMessage({ role: 'user', content: prompt })
      }}
      className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:border-[var(--accent-primary)]/40 hover:bg-gradient-to-r hover:from-[var(--bg-secondary)] hover:to-[var(--accent-primary)]/10 transition-all"
    >
      <span>{icon}</span>
      <span>{label}</span>
    </button>
  )
}

function AppContent() {
  const { config, loading } = useSettings()

  // Wait for config to load
  if (loading) {
    return (
      <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden items-center justify-center">
        <div className="text-[var(--text-secondary)]">Loading...</div>
      </div>
    )
  }

  // First time setup - no API Key configured
  if (!config.apiKey) {
    return (
      <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden">
        <ApiKeySetup />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden">
      {/* Main Content */}
      <MainContent />
    </div>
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
