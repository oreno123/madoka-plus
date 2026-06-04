/**
 * 后端 API 客户端
 * 用于与 Madoka 后端代理系统交互
 */

import type { ChatMessage } from './api'
import { streamDbg } from '../shared/streamTiming'

export interface RegisterResponse {
  success: boolean
  message: string
  userId?: number
}

export interface LoginResponse {
  success: boolean
  message: string
  token?: string
  user?: {
    id: number
    username: string
  }
}

export interface ApiKeyResponse {
  success: boolean
  message: string
  api_key?: string
  key_id?: number
}

export interface ApiKeysResponse {
  success: boolean
  keys?: Array<{
    id: number
    api_key: string
    key_name: string
    is_active: boolean
    created_at: string
    last_used_at: string | null
  }>
}

export interface UsageResponse {
  success: boolean
  total_requests?: number
  total_tokens?: number
  daily_usage?: Array<{
    date: string
    requests: number
    tokens: number
  }>
}

export interface BackendConfig {
  backendUrl: string
  backendToken: string | null
  backendApiKey: string | null
}

/**
 * 用户注册
 */
export async function registerUser(
  backendUrl: string,
  username: string,
  password: string
): Promise<RegisterResponse> {
  try {
    const response = await fetch(`${backendUrl}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        password,
      }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 注册失败:', error)
    return {
      success: false,
      message: `注册失败: ${(error as Error).message}`,
    }
  }
}

/**
 * 用户登录
 */
export async function loginUser(
  backendUrl: string,
  username: string,
  password: string
): Promise<LoginResponse> {
  try {
    const response = await fetch(`${backendUrl}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        password,
      }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 登录失败:', error)
    return {
      success: false,
      message: `登录失败: ${(error as Error).message}`,
    }
  }
}

/**
 * 生成用户 API Key
 */
export async function generateApiKey(
  backendUrl: string,
  token: string,
  keyName: string = '默认 Key'
): Promise<ApiKeyResponse> {
  try {
    const response = await fetch(`${backendUrl}/api/keys/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        key_name: keyName,
      }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 生成 API Key 失败:', error)
    return {
      success: false,
      message: `生成 API Key 失败: ${(error as Error).message}`,
    }
  }
}

/**
 * 获取用户 API Key 列表
 */
export async function getApiKeys(
  backendUrl: string,
  token: string
): Promise<ApiKeysResponse> {
  try {
    const response = await fetch(`${backendUrl}/api/keys`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 获取 API Keys 失败:', error)
    return {
      success: false,
      keys: [],
    }
  }
}

/**
 * 删除用户 API Key
 */
export async function deleteApiKey(
  backendUrl: string,
  token: string,
  keyId: number
): Promise<{ success: boolean; message: string }> {
  try {
    const response = await fetch(`${backendUrl}/api/keys/${keyId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 删除 API Key 失败:', error)
    return {
      success: false,
      message: `删除 API Key 失败: ${(error as Error).message}`,
    }
  }
}

/**
 * 更新用户 API Key 状态
 */
export async function updateApiKey(
  backendUrl: string,
  token: string,
  keyId: number,
  is_active: boolean
): Promise<{ success: boolean; message: string }> {
  try {
    const response = await fetch(`${backendUrl}/api/keys/${keyId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        is_active,
      }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 更新 API Key 失败:', error)
    return {
      success: false,
      message: `更新 API Key 失败: ${(error as Error).message}`,
    }
  }
}

/**
 * 调用后端聊天 API（流式）
 */
export async function callChatCompletions(
  backendUrl: string,
  apiKey: string,
  messages: ChatMessage[],
  onChunk?: (chunk: string, content: string) => void,
  model?: string,
  onReasoningChunk?: (chunk: string, reasoningContent: string) => void
): Promise<{ content: string; reasoningContent?: string }> {
  try {
    const hasImages = messages.some(
      (m) => Array.isArray(m.content) && m.content.some((p) => p.type === 'image_url')
    )
    const defaultModel = hasImages ? 'qwen-vl-plus' : 'qwen-plus'
    const actualModel = model || defaultModel

    const response = await fetch(`${backendUrl}/api/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: actualModel,
        messages,
        stream: true,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      let errorMessage = `API request failed: ${response.status} - ${errorText}`
      
      try {
        const errorJson = JSON.parse(errorText)
        if (errorJson.error?.code === 'InvalidApiKey' || 
            errorJson.error?.message?.includes('Invalid') ||
            errorJson.error?.message?.includes('API key') ||
            errorJson.code === 'InvalidApiKey') {
          errorMessage = 'API Key 无效，请检查您的 API Key 是否正确'
        }
      } catch {
      }
      
      throw new Error(errorMessage)
    }

    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let fullContent = ''
    let fullReasoningContent = ''

    const t0 = Date.now()
    streamDbg('SW.backend', 'response_ok', {
      deltaMsFromStart: 0,
      status: response.status,
    })

    let readCount = 0
    let sseJsonOkCount = 0
    let firstTokenAt = 0
    let parseFailSamples = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      readCount += 1
      if (readCount === 1) {
        streamDbg('SW.backend', 'first_read', {
          deltaMsFromT0: Date.now() - t0,
          chunkBytes: value?.byteLength ?? 0,
        })
      }

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.replace(/\r$/, '')
        if (!trimmed) continue

        if (trimmed.startsWith('data: ')) {
          const data = trimmed.slice(6).trim()
          if (data === '[DONE]') continue

          try {
            const json = JSON.parse(data)
            sseJsonOkCount += 1

            const d = json.choices?.[0]?.delta as
              | Record<string, unknown>
              | undefined
            const deltaKeys = d ? Object.keys(d) : []

            if (sseJsonOkCount === 1) {
              streamDbg('SW.backend', 'first_sse_json_ok', {
                deltaMsFromT0: Date.now() - t0,
                deltaKeys,
              })
            }

            // 提取正常内容
            const delta = json.choices?.[0]?.delta?.content
            if (delta) {
              if (firstTokenAt === 0) {
                firstTokenAt = Date.now()
                streamDbg('SW.backend', 'first_delta_content', {
                  deltaMsFromT0: firstTokenAt - t0,
                  deltaStrLen:
                    typeof delta === 'string' ? delta.length : String(delta).length,
                })
              }
              fullContent += delta
              if (onChunk) {
                onChunk(delta, fullContent)
              }
            }

            // 提取思考内容
            const reasoningDelta = json.choices?.[0]?.delta?.reasoning_content
            if (reasoningDelta && typeof reasoningDelta === 'string') {
              fullReasoningContent += reasoningDelta
              if (onReasoningChunk) {
                onReasoningChunk(reasoningDelta, fullReasoningContent)
              }
            }
          } catch {
            if (parseFailSamples < 2) {
              parseFailSamples += 1
              streamDbg('SW.backend', 'sse_parse_fail_sample', {
                deltaMsFromT0: Date.now() - t0,
                head: trimmed.slice(0, 120),
              })
            }
          }
        }
      }
    }

    streamDbg('SW.backend', 'stream_closed', {
      deltaMsFromT0: Date.now() - t0,
      readCount,
      sseJsonOkCount,
      replyLen: fullContent.length,
      reasoningLen: fullReasoningContent.length,
    })

    return {
      content: fullContent,
      reasoningContent: fullReasoningContent || undefined,
    }
  } catch (error) {
    console.error('[BackendClient] 调用聊天 API 失败:', error)
    throw error
  }
}

/**
 * 获取使用量统计
 */
export async function getUsage(
  backendUrl: string,
  token: string
): Promise<UsageResponse> {
  try {
    const response = await fetch(`${backendUrl}/api/usage`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error('[BackendClient] 获取使用量失败:', error)
    return {
      success: false,
    }
  }
}

/**
 * 测试后端连接
 */
export async function testBackendConnection(
  backendUrl: string
): Promise<{ success: boolean; message: string }> {
  try {
    const response = await fetch(`${backendUrl}/`, {
      method: 'GET',
    })

    if (response.ok) {
      const data = await response.json()
      return {
        success: true,
        message: data.message || '后端连接正常',
      }
    } else {
      return {
        success: false,
        message: `后端连接失败: ${response.status}`,
      }
    }
  } catch (error) {
    console.error('[BackendClient] 测试连接失败:', error)
    return {
      success: false,
      message: `连接失败: ${(error as Error).message}`,
    }
  }
}
