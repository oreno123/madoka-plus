/**
 * 语雀 MCP 测试工具 - 用于测试连接和调用工具
 */

import { testMCPServerConnection } from './mcpClient'
import type { MCPServerConfig } from '../../shared/types'

/**
 * 测试语雀 MCP 连接并获取知识库列表
 */
export async function testYuqueMCP(url: string, token: string): Promise<void> {
  console.log('========== 语雀 MCP 测试开始 ==========')
  console.log('URL:', url)
  const server: MCPServerConfig = {
    id: 'test',
    name: '语雀测试',
    url,
    authType: token ? 'bearer' : 'none',
    enabled: true,
  }
  const res = await testMCPServerConnection(server, token || undefined)
  console.log('连接结果:', res.success ? '成功' : '失败', res.error || `工具数: ${res.toolsCount ?? 0}`)
}
