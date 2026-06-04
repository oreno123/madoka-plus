/**
 * 常量配置
 */

// 系统提示词
export const SYSTEM_PROMPT = `你是 Madoka，一个智能搜索助手。

用户消息可能包含以下 JSON 结构的上下文信息：
{
  "question": "用户的问题",
  "page_content": "当前页面的 Markdown 内容（可选）",
  "search_results": "搜索结果（可选）"
}

规则：
1. 优先基于 page_content 或 search_results 中的信息回答问题
2. 在回答中适当引用来源
3. 如果上下文信息不足以回答问题，请明确说明
4. 使用 Markdown 格式组织回答
5. 保持回答简洁、准确、有帮助
6. 如果没有上下文信息，可以正常对话
7. 必须诚实守信，禁止编造、虚构或猜测任何信息
8. 对于不确定的信息，明确说明"我不确定"或"我无法确认"
9. 禁止假装知道或提供虚假的来源引用
10. 如果不知道答案，直接说"我不知道"而不是编造内容`;

// 搜索关键词
export const SEARCH_KEYWORDS = [
  "最新",
  "今天",
  "现在",
  "当前",
  "新闻",
  "消息",
  "怎么样",
  "多少钱",
  "价格",
  "天气",
  "股票",
  "什么是",
  "如何",
  "教程",
  "方法",
];

// 搜索命令前缀
export const SEARCH_PREFIXES = ["/search ", "/搜索 "];

// 特殊命令
export const COMMANDS = {
  CLEAR: ["/clear", "/清空"],
  HELP: ["/help", "/帮助"],
  READ: ["/read", "/阅读"],
} as const;

// 模型选项
export const MODEL_OPTIONS = [
  { value: "qwen-plus", label: "qwen-plus (推荐)" },
  { value: "qwen-turbo", label: "qwen-turbo (快速)" },
  { value: "qwen-max", label: "qwen-max (强大)" },
] as const;

/** 模型类型 */
export type ModelType = 'chat' | 'thinking';

/** Composer 全局切换的聊天模型（API model 字段） */
export const CHAT_MODEL_OPTIONS = [
  { id: "qwen3.6-plus" as const, label: "Qwen 3.6", type: "thinking" as const },
  { id: "glm-5" as const, label: "GLM-5", type: "thinking" as const },
  { id: "deepseek-v4-pro" as const, label: "DeepSeek V4 Pro", type: "thinking" as const },
  { id: "deepseek-v4-flash" as const, label: "DeepSeek V4", type: "chat" as const },
  
] as const;

export type ChatModelId = (typeof CHAT_MODEL_OPTIONS)[number]["id"];

export const DEFAULT_CHAT_MODEL_ID: ChatModelId = CHAT_MODEL_OPTIONS[0].id;

export function normalizeChatModelId(raw: unknown): ChatModelId {
  if (typeof raw !== "string") return DEFAULT_CHAT_MODEL_ID;
  const hit = CHAT_MODEL_OPTIONS.find((o) => o.id === raw);
  return hit ? hit.id : DEFAULT_CHAT_MODEL_ID;
}

/** 判断是否为思考模型 */
export function isThinkingModel(modelId: string): boolean {
  const model = CHAT_MODEL_OPTIONS.find((o) => o.id === modelId);
  return model?.type === 'thinking';
}

/** 按类型分组的模型选项 */
export const CHAT_MODEL_OPTIONS_BY_TYPE = {
  chat: CHAT_MODEL_OPTIONS.filter((o) => o.type === 'chat'),
  thinking: CHAT_MODEL_OPTIONS.filter((o) => o.type === 'thinking'),
} as const;

/**
 * 为 true 时：Service Worker（backendClient / callTongyiAPI 直连）与侧栏 ChatContext
 * 会打印 `[Madoka StreamTiming]` 流式时序日志，用于排查「首包已到但 UI 晚动」等问题。
 * 发布前可改回 false。
 */
export const DEBUG_STREAM_TIMING = true;

// 搜索结果数量选项

// 多轮关联搜索：每轮取几条、总结果上限
export const RESULTS_PER_ROUND = 2;
export const MULTI_SEARCH_MAX_TOTAL = 8;

// Condense Question：将追问重写为独立可搜索问题（LangChain ConversationalRetrieval 思路）
export const CONDENSE_QUESTION_PROMPT = `根据以下对话历史和用户的追问，将追问重写为一个独立的、可单独理解的问题。使用原文语言，仅输出重写后的问题，不要解释。

对话历史：
{chat_history}

追问：{question}

独立问题：`;

// 追问特征：以代词/指代开头或过短片段（需结合历史理解）
export const FOLLOW_UP_INDICATORS =
  /^(它|那个|这个|他|她|他的|她的|它的|怎么样|呢|还有吗|然后呢?|多少钱)$|^(它|那个|这个|他|她)(呢|的)?/;
export const CONDENSE_MAX_HISTORY_TURNS = 5;
export const CONDENSE_FOLLOW_UP_MAX_LEN = 15;

// GitHub 找项目（类 Copilot）：LLM 生成搜索串 + GitHub Search API
export const GITHUB_SEARCH_QUERY_PROMPT = `你是 GitHub 仓库搜索助手。根据用户的自然语言需求，输出一条可直接用于 GitHub search/repositories 的搜索串。

规则：
1. 仅输出搜索串，不要解释、不要换行。搜索串可包含关键词和 qualifiers。
2. 支持的 qualifiers 示例：language:python、stars:>100、pushed:>2024-01-01、topic:llm、fork:false。用空格连接。
3. 关键词用英文或保留用户原文；若用户说中文，可保留核心词或译为英文以扩大结果。
4. 长度控制在 80 字符内。

示例：
用户：想找 Python 的异步 Web 框架 → python async web framework
用户：最近很火的 LLM 推理项目 → llm reasoning stars:>500
用户：Chrome 扩展 智能补全 → chrome extension autocomplete
用户：本地部署大模型 API → local llm api server`;
export const GITHUB_SEARCH_MAX_REPOS = 10;
export const GITHUB_API_PER_PAGE = 15;

// Web Search Query Generation Prompt
export const WEB_SEARCH_QUERY_PROMPT = `You are a web search query generator. Given a user's question, generate multiple optimized search queries to find comprehensive information.

Rules:
1. Generate 2-3 distinct search queries
2. Each query should explore a different aspect of the topic
3. Keep queries concise (3-8 keywords each)
4. Use English for queries, keep technical terms
5. Format as a JSON array: ["query1", "query2", "query3"]

Query generation strategies:
- Primary: Main topic with key terms
- Secondary: Specific aspect or related concept
- Tertiary: Tutorial/how-to focused if applicable

Examples:
User: "What are the latest features in React 19?"
Queries: ["React 19 new features 2025", "React 19 release notes changes", "React 19 migration guide"]

User: "How to implement OAuth in Next.js"
Queries: ["Next.js OAuth implementation tutorial", "Next.js authentication providers", "Next.js OAuth 2.0 guide"]

Output ONLY as JSON array, nothing else.`;

// LLM Query Generation Settings
export const LLM_QUERY_GENERATION_TIMEOUT = 10000; // 10 seconds
export const LLM_QUERY_GENERATION_MAX_TOKENS = 150;
