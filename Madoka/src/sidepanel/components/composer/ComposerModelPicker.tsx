/**
 * Global chat model switcher (pill + dropdown) — theme-aware.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_MODEL_OPTIONS_BY_TYPE, isThinkingModel } from "../../../shared/constants";

type ComposerModelPickerProps = {
  value: string;
  onChange: (modelId: string) => void;
  disabled?: boolean;
};

export function ComposerModelPicker({
  value,
  onChange,
  disabled,
}: ComposerModelPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // 获取当前选中模型的标签
  const getCurrentLabel = () => {
    const allModels = [
      ...CHAT_MODEL_OPTIONS_BY_TYPE.chat,
      ...CHAT_MODEL_OPTIONS_BY_TYPE.thinking,
    ];
    return allModels.find((o) => o.id === value)?.label ?? allModels[0].label;
  };

  const label = getCurrentLabel();
  const isCurrentThinking = isThinkingModel(value);

  useEffect(() => {
    if (!open) return;

    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t)) return;
      setOpen(false);
    };

    const t = setTimeout(() => {
      document.addEventListener("mousedown", close);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", close);
    };
  }, [open]);

  const select = useCallback(
    (id: string) => {
      onChange(id);
      setOpen(false);
    },
    [onChange],
  );

  return (
    <div ref={rootRef} className="composer-model-picker">
      <button
        type="button"
        disabled={disabled}
        className={`composer-model-btn ${open ? "open" : ""}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="composer-model-btn-icon" aria-hidden>
          <ModelGlyph isThinking={isCurrentThinking} />
        </span>
        <span className="composer-model-btn-label">{label}</span>
        <span className="composer-model-btn-chevron" aria-hidden>
          <svg width="8" height="8" viewBox="0 0 60 60" fill="none">
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M51.828 21.172a4 4 0 0 1 0 5.656L34.243 44.414a6 6 0 0 1-8.486 0L8.172 26.828a4 4 0 1 1 5.656-5.656L30 37.343l16.172-16.171a4 4 0 0 1 5.656 0"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </button>

      {open && (
        <div className="composer-model-dropdown" role="listbox">
          {/* 对话模型分组 */}
          {CHAT_MODEL_OPTIONS_BY_TYPE.chat.length > 0 && (
            <div className="composer-model-group">
              <div className="composer-model-group-title">对话模型</div>
              {CHAT_MODEL_OPTIONS_BY_TYPE.chat.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={opt.id === value}
                  className={`composer-model-option ${opt.id === value ? "active" : ""}`}
                  onClick={() => select(opt.id)}
                >
                  <span className="composer-model-option-icon">
                    <ChatModelIcon />
                  </span>
                  <span className="composer-model-option-label">{opt.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* 思考模型分组 */}
          {CHAT_MODEL_OPTIONS_BY_TYPE.thinking.length > 0 && (
            <div className="composer-model-group">
              <div className="composer-model-group-title">思考模型</div>
              {CHAT_MODEL_OPTIONS_BY_TYPE.thinking.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={opt.id === value}
                  className={`composer-model-option ${opt.id === value ? "active" : ""}`}
                  onClick={() => select(opt.id)}
                >
                  <span className="composer-model-option-icon">
                    <ThinkingModelIcon />
                  </span>
                  <span className="composer-model-option-label">{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ModelGlyph({ isThinking }: { isThinking?: boolean }) {
  return isThinking ? <ThinkingModelGlyph /> : <ChatModelGlyph />;
}

function ChatModelGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      className="composer-model-glyph-svg"
      aria-hidden
    >
      <rect width="16" height="16" rx="8" />
      <path d="M7.04289 12.0278H3.2146L8.95733 3.97751H12.7856L7.04289 12.0278ZM12.5465 12.0278H7.76095L8.43569 11.0807C8.48831 11.0074 8.55794 10.9477 8.63865 10.9065C8.7194 10.8653 8.80894 10.8439 8.89976 10.8439H12.5465V12.0278ZM8.23956 3.97692L7.56957 4.9193C7.51766 4.99327 7.44811 5.05368 7.3672 5.09496C7.28629 5.13624 7.19626 5.15716 7.1052 5.15608H3.45405V3.97217H8.23956V3.97692Z" />
    </svg>
  );
}

function ThinkingModelGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      className="composer-model-glyph-svg thinking"
      aria-hidden
    >
      <rect width="16" height="16" rx="8" />
      <path d="M8 2C8 2 6 4 6 6C6 7.5 7 8.5 7.5 9C8 9.5 8 10 8 10V12M8 14V13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="4.5" r="1" fill="currentColor" />
    </svg>
  );
}

function ChatModelIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2 4.5C2 3.67157 2.67157 3 3.5 3H12.5C13.3284 3 14 3.67157 14 4.5V9.5C14 10.3284 13.3284 11 12.5 11H8L5 13.5V11H3.5C2.67157 11 2 10.3284 2 9.5V4.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function ThinkingModelIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 2.5C8 2.5 6 4.5 6 6.5C6 8 7 9 7.5 9.5C8 10 8 10.5 8 10.5V12.5M8 14.5V13.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
      <circle cx="8" cy="5" r="0.8" fill="currentColor" />
    </svg>
  );
}
