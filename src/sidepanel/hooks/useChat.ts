/**
 * useChat Hook
 * Handles chat logic with smart search, auto page reading, and GitHub repo search
 */

import { useCallback } from "react";
import { useChatContext } from "../context/ChatContext";
import { getActiveTab, sendGitHubSearch } from "../../shared/messaging";

export function useChat() {
  const {
    state,
    addMessage,
    startResponse,
    finishResponse,
    dispatch,
    mode,
    pageContent,
    activeConversation,
  } = useChatContext();
  const selectedBlocks = activeConversation?.selectedBlocks || [];

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || state.isResponding) return;

      const trimmed = content.trim();

      // GitHub 搜索模式（通过工具栏按钮启用）
      if (state.forceGitHubSearch) {
        addMessage({ role: "user", content });
        dispatch({ type: "SET_STATUS", payload: "responding" });
        dispatch({ type: "SET_SEARCH_STATUS", payload: "🔍 Searching GitHub..." });
        startResponse();

        if (!trimmed) {
          finishResponse("请输入要搜索的项目描述，例如：Python 异步 Web 框架");
          return;
        }

        try {
          const res = await sendGitHubSearch(trimmed);
          if (res.success && res.items?.length) {
            finishResponse("找到以下相关项目：", res.items);
          } else {
            finishResponse(
              res.error ? `搜索失败: ${res.error}` : "未找到相关项目",
            );
          }
        } catch (e) {
          finishResponse(`请求失败: ${(e as Error).message}`);
        }
        return;
      }

      const forceSearch = state.forceSearch;

      addMessage({ role: "user", content });
      dispatch({ type: "SET_STATUS", payload: "responding" });
      startResponse();

      const tab = await getActiveTab();
      const history =
        state.conversations
          .find((c) => c.id === state.activeConversationId)
          ?.messages.filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role, content: m.content })) || [];

      const useSmartChat = mode === "chat";

      chrome.runtime.sendMessage({
        action: useSmartChat ? "smartChat" : "chat",
        message: content,
        history,
        forceSearch,
        engine: state.currentEngine,
        pageContent: pageContent?.markdown,
        tabId: tab?.id,
        autoReadPage: useSmartChat && !pageContent,
        selectedBlocks,
      });

      if (forceSearch) {
        dispatch({ type: "SET_FORCE_SEARCH", payload: false });
      }

      if (pageContent) {
        dispatch({ type: "SET_PAGE_CONTENT", payload: null });
      }
    },
    [
      state,
      addMessage,
      startResponse,
      finishResponse,
      dispatch,
      mode,
      pageContent,
    ],
  );

  return {
    sendMessage,
    isResponding: state.isResponding,
    status: state.status,
    searchStatus: state.searchStatus,
  };
}
