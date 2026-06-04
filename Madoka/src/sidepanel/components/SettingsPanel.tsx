/**
 * SettingsPanel Component
 * 统一设置面板，包含所有配置选项
 */

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useChatContext } from "../context/ChatContext";
import { useSettings } from "../hooks/useSettings";
import { usePromptTemplates } from "../hooks/usePromptTemplates";
import { variants } from "../styles/animations";
import { ThemeSelector } from "./common/ThemeToggle";
import { PromptTemplateManager } from "./composer/PromptTemplateManager";
import { saveApiKey, getApiKey, clearAllData } from "../../shared/apiKeyStorage";
import {
  getBackendApiKey,
  getBackendUsername,
} from "../../shared/apiKeyStorage";

const FONT_OPTIONS = [
  { value: 'system', label: '系统默认' },
  { value: 'sans', label: '无衬线体 (Sans-serif)' },
  { value: 'serif', label: '衬线体 (Serif)' },
  { value: 'mono', label: '等宽字体 (Monospace)' },
] as const;

type FontOption = typeof FONT_OPTIONS[number]['value'];

const FONT_SIZE_OPTIONS = [
  { label: "小", value: "small" },
  { label: "中", value: "medium" },
  { label: "大", value: "large" },
] as const;

type FontSizeOption = typeof FONT_SIZE_OPTIONS[number]['value'];

export function SettingsPanel() {
  const { setView } = useChatContext();
  const { config, saving, saveStatus, updateConfig, save } = useSettings();

  // 字体设置
  const [selectedFont, setSelectedFont] = useState<FontOption>('system');
  const [selectedFontSize, setSelectedFontSize] = useState<FontSizeOption>('medium');

  // API Key 设置
  const [apiKeyEditing, setApiKeyEditing] = useState("");
  const [apiKeyShowMask, setApiKeyShowMask] = useState(true);
  const [apiKeySaveStatus, setApiKeySaveStatus] = useState<"idle" | "success" | "error">("idle");
  const [apiKeyError, setApiKeyError] = useState("");
  const [currentApiKey, setCurrentApiKey] = useState<string | null>(null);

  // 后端配置
  const [currentBackendUsername, setCurrentBackendUsername] = useState<string | null>(null);
  const [currentBackendApiKey, setCurrentBackendApiKey] = useState<string | null>(null);
  const [backendApiKeyShowMask, setBackendApiKeyShowMask] = useState(true);

  // 提示词模板
  const [templateManagerOpen, setTemplateManagerOpen] = useState(false);
  const {
    templates,
    activeTemplate,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    setDefaultTemplate,
    duplicateTemplate,
  } = usePromptTemplates();

  const applyFont = (font: FontOption, size: FontSizeOption) => {
    const fontMap = {
      system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      sans: 'Arial, Helvetica, "Microsoft YaHei", "PingFang SC", sans-serif',
      serif: 'Georgia, "Times New Roman", "SimSun", "Songti SC", serif',
      mono: 'Consolas, Monaco, "Courier New", "Microsoft YaHei Mono", monospace',
    };
    const sizeMap: Record<FontSizeOption, string> = {
      small: '14px',
      medium: '16px',
      large: '18px',
    };
    document.body.style.fontFamily = fontMap[font];
    document.documentElement.style.fontSize = sizeMap[size] ?? '16px';
  };

  useEffect(() => {
    const loadApiKey = async () => {
      try {
        const key = await getApiKey();
        setCurrentApiKey(key);
      } catch (e) {
        console.error("[Settings] 加载 API Key 失败:", e);
      }
    };
    loadApiKey();
  }, []);

  useEffect(() => {
    const loadBackendConfig = async () => {
      try {
        const [username, apiKey] = await Promise.all([
          getBackendUsername(),
          getBackendApiKey(),
        ]);
        setCurrentBackendUsername(username);
        setCurrentBackendApiKey(apiKey);
      } catch (e) {
        console.error("[Settings] 加载后端配置失败:", e);
      }
    };
    loadBackendConfig();
  }, []);

  useEffect(() => {
    const loadFontSettings = async () => {
      try {
        const result = await chrome.storage.local.get(['fontFamily', 'fontSize']);
        const font = (result.fontFamily as FontOption) || 'system';
        const size = (result.fontSize as FontSizeOption) || 'medium';
        setSelectedFont(font);
        setSelectedFontSize(size);
        applyFont(font, size);
      } catch (error) {
        console.log('加载字体设置失败:', error);
      }
    };
    loadFontSettings();
  }, []);

  if (saving) {
    return (
      <div className="flex items-center justify-center h-full bg-[var(--bg-primary)]">
        <div className="w-6 h-6 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <motion.div
      className="h-full bg-[var(--bg-primary)] flex flex-col"
      variants={variants.settingsPanel}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      {/* 顶部导航 */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]">
        <motion.button
          className="p-2 -ml-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-lg transition-colors"
          onClick={() => setView("chat")}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
          </svg>
        </motion.button>
        <span className="font-semibold text-[var(--text-primary)]">设置</span>
      </header>

      {/* 设置内容 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 hide-scrollbar">
        {/* 登录 / API 配置 */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            登录 / API 配置
          </h3>
          <div className="p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] space-y-3">
            {/* 本地 API Key */}
            <div className="space-y-2">
              <div className="text-sm text-[var(--text-primary)] font-medium">
                本地 API Key
              </div>
              <div className="text-sm text-[var(--text-secondary)]">
                {currentApiKey
                  ? `${apiKeyShowMask ? "sk-" + currentApiKey.slice(3, 7) + "****" : currentApiKey}`
                  : "未配置"}
              </div>
              {currentApiKey && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setApiKeyShowMask((v) => !v)}
                    className="text-xs text-[var(--accent-primary)] hover:underline"
                  >
                    {apiKeyShowMask ? "显示" : "隐藏"}
                  </button>
                </div>
              )}
              <div className="space-y-2">
                <input
                  type="password"
                  value={apiKeyEditing}
                  onChange={(e) => {
                    setApiKeyEditing(e.target.value);
                    setApiKeyError("");
                    setApiKeySaveStatus("idle");
                  }}
                  placeholder="留空则不修改；输入新 Key 后点击保存"
                  className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
                {apiKeyError && (
                  <div className="text-xs text-red-500">{apiKeyError}</div>
                )}
                {apiKeySaveStatus === "success" && (
                  <div className="text-xs text-green-600 dark:text-green-400">已保存</div>
                )}
                {apiKeySaveStatus === "error" && (
                  <div className="text-xs text-red-500">保存失败</div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!apiKeyEditing.trim() || saving}
                    onClick={async () => {
                      const trimmed = apiKeyEditing.trim();
                      if (!trimmed) return;
                      if (!trimmed.startsWith("sk-") || trimmed.length < 20) {
                        setApiKeyError("格式错误：应以 sk- 开头且长度足够");
                        return;
                      }
                      setApiKeyError("");
                      try {
                        await saveApiKey(trimmed);
                        updateConfig("apiKey", trimmed);
                        setCurrentApiKey(trimmed);
                        setApiKeyEditing("");
                        setApiKeySaveStatus("success");
                        setTimeout(() => setApiKeySaveStatus("idle"), 2000);
                      } catch {
                        setApiKeySaveStatus("error");
                      }
                    }}
                    className="px-3 py-1.5 text-sm bg-[var(--accent-primary)] hover:bg-[var(--accent-secondary)] text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    保存 Key
                  </button>
                </div>
              </div>
            </div>

            {/* 后端配置 */}
            <div className="border-t border-[var(--border-primary)] pt-3 mt-3 space-y-2">
              <div className="text-sm text-[var(--text-primary)] font-medium">
                后端登录
              </div>
              {currentBackendUsername ? (
                <>
                  <div className="text-sm text-[var(--text-primary)]">
                    已配置后端账户
                  </div>
                  <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                    <div>用户名: {currentBackendUsername}</div>
                    <div>API Key: {currentBackendApiKey
                      ? (backendApiKeyShowMask
                          ? "mk-" + currentBackendApiKey.slice(3, 7) + "****"
                          : currentBackendApiKey)
                      : "未配置"}</div>
                  </div>
                  {currentBackendApiKey && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setBackendApiKeyShowMask((v) => !v)}
                        className="text-xs text-[var(--accent-primary)] hover:underline"
                      >
                        {backendApiKeyShowMask ? "显示" : "隐藏"}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm text-[var(--text-muted)]">
                  未配置后端登录
                </div>
              )}
            </div>

            {(currentApiKey || currentBackendUsername) && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("确定要清除所有数据并退出登录吗？\n\n这将清除：\n- API Key / 后端登录信息\n- 所有设置和配置\n- 技能和模板")) return;
                  try {
                    await clearAllData();
                    window.location.reload();
                  } catch (e) {
                    console.error("[Settings] 清除数据失败:", e);
                  }
                }}
                className="text-sm text-[var(--text-muted)] hover:text-red-500"
              >
                清除并退出登录
              </button>
            )}
            <a
              href="https://dashscope.console.aliyun.com/apiKey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[var(--accent-primary)] hover:underline block"
            >
              如何获取 API Key？
            </a>
          </div>
        </section>

        {/* 外观 */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            外观
          </h3>
          <div className="p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
            <div className="text-sm text-[var(--text-primary)] mb-2">主题</div>
            <div className="text-xs text-[var(--text-muted)] mb-3">
              选择你喜欢的颜色主题
            </div>
            <ThemeSelector />
          </div>
        </section>

        {/* 字体设置 */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            字体设置
          </h3>
          <div className="p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] space-y-4">
            <div className="space-y-2">
              <label className="text-sm text-[var(--text-primary)]">字体类型</label>
              <select
                className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                value={selectedFont}
                onChange={(e) => {
                  const newFont = e.target.value as FontOption;
                  setSelectedFont(newFont);
                  chrome.storage.local.set({ fontFamily: newFont });
                  applyFont(newFont, selectedFontSize);
                }}
              >
                {FONT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm text-[var(--text-primary)]">字体大小</label>
              <select
                className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                value={selectedFontSize}
                onChange={(e) => {
                  const newSize = e.target.value as FontSizeOption;
                  setSelectedFontSize(newSize);
                  chrome.storage.local.set({ fontSize: newSize });
                  applyFont(selectedFont, newSize);
                }}
              >
                {FONT_SIZE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* 搜索设置 */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            搜索设置
          </h3>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm text-[var(--text-primary)]">默认搜索引擎</label>
              <div className="flex gap-2">
                <button
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    config.searchEngine === "bing"
                      ? "bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20"
                      : "bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]"
                  }`}
                  onClick={() => updateConfig("searchEngine", "bing")}
                >
                  Bing
                </button>
                <button
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    config.searchEngine === "google"
                      ? "bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white shadow-md shadow-[var(--accent-primary)]/20"
                      : "bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]"
                  }`}
                  onClick={() => updateConfig("searchEngine", "google")}
                >
                  Google
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm text-[var(--text-primary)]">多轮搜索轮数</label>
              <select
                className="w-full px-3 py-2 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-lg outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                value={config.defaultSearchRounds}
                onChange={(e) =>
                  updateConfig("defaultSearchRounds", parseInt(e.target.value))
                }
              >
                <option value={1}>1 轮（单轮）</option>
                <option value={2}>2 轮</option>
                <option value={3}>3 轮（默认）</option>
              </select>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                越多轮数获取结果越全面，但耗时更久
              </div>
            </div>
          </div>
        </section>

        {/* 提示词模板 */}
        <section>
          <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
            提示词模板
          </h3>
          <div className="p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-[var(--text-primary)]">当前模板</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {activeTemplate?.name || "默认模板"}
                </div>
              </div>
              <motion.button
                className="px-3 py-1.5 bg-[var(--accent-primary)] text-white text-xs font-medium rounded-lg"
                onClick={() => setTemplateManagerOpen(true)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                管理模板
              </motion.button>
            </div>
          </div>
        </section>
      </div>

      {/* 保存按钮 */}
      <div className="p-4 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)]">
        <motion.button
          className="w-full py-2.5 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-white text-sm font-semibold rounded-xl disabled:opacity-50 gradient-flow"
          onClick={save}
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
        >
          {saving ? "保存中..." : "保存设置"}
        </motion.button>

        {saveStatus !== "idle" && (
          <motion.div
            className={`mt-2 text-center text-xs ${
              saveStatus === "success"
                ? "text-[var(--accent-success)]"
                : "text-[var(--accent-danger)]"
            }`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {saveStatus === "success" ? "✓ 设置已保存" : "✕ 保存失败"}
          </motion.div>
        )}
      </div>

      {/* 模板管理面板 */}
      <PromptTemplateManager
        isOpen={templateManagerOpen}
        templates={templates}
        activeTemplateId={activeTemplate.id}
        onClose={() => setTemplateManagerOpen(false)}
        onSelect={async (id) => {
          await setDefaultTemplate(id);
        }}
        onAdd={async (name, content) => {
          return await addTemplate(name, content);
        }}
        onUpdate={async (id, updates) => {
          await updateTemplate(id, updates);
        }}
        onDelete={async (id) => {
          await deleteTemplate(id);
        }}
        onDuplicate={async (id) => {
          await duplicateTemplate(id);
        }}
      />
    </motion.div>
  );
}
