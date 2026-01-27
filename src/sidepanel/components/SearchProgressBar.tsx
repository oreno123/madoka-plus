/**
 * Search Progress Bar Component
 * Visual progress indicator for search operations
 */

import { motion, AnimatePresence } from 'framer-motion'
import type { SearchProgressMessage } from '../../shared/types'

interface SearchProgressBarProps {
  progress: SearchProgressMessage | null
}

export function SearchProgressBar({ progress }: SearchProgressBarProps) {
  if (!progress) return null

  const stageLabels = {
    searching: '🔍 搜索中',
    parsing: '📊 解析中',
    fetching: '📥 获取内容',
    reading: '📖 读取中'
  }

  return (
    <AnimatePresence>
      <motion.div
        className="search-progress-container"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
      >
        <div className="search-progress-header">
          <span className="search-progress-stage">
            {stageLabels[progress.stage]}
          </span>
          <span className="search-progress-text">
            {progress.message}
          </span>
          <span className="search-progress-percentage">
            {progress.percentage}%
          </span>
        </div>
        
        <div className="search-progress-bar-wrapper">
          <motion.div
            className="search-progress-bar-fill"
            initial={{ width: 0 }}
            animate={{ width: `${progress.percentage}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </div>
        
        {progress.total > 0 && (
          <div className="search-progress-count">
            {progress.current} / {progress.total}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}
