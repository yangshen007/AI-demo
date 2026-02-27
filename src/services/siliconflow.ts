// SiliconFlow API 服务
// 免费 API，每月 1000000 tokens 额度
// 文档: https://docs.siliconflow.cn/

export interface SiliconFlowMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface SiliconFlowConfig {
  apiKey: string
  model?: string
  baseUrl?: string
}

// 免费模型列表
export const FREE_MODELS = [
  { id: 'Qwen/Qwen2-7B-Instruct', name: 'Qwen 2 7B' },
  { id: 'Qwen/Qwen2.5-7B-Instruct', name: 'Qwen 2.5 7B' },
  { id: 'THUDM/glm-4-9b-chat', name: 'GLM-4 9B' },
  { id: 'deepseek-ai/DeepSeek-V2-Chat', name: 'DeepSeek V2' },
  { id: '01-ai/Yi-1.5-6B-Chat', name: 'Yi 1.5 6B' },
  { id: 'Qwen/Qwen2-1.5B-Instruct', name: 'Qwen 2 1.5B' },
  { id: '01-ai/Yi-1.5-9B-Chat', name: 'Yi 1.5 9B' },
  { id: 'microsoft/Phi-3-mini-4k-instruct', name: 'Phi-3 Mini' },
]

const DEFAULT_MODEL = 'Qwen/Qwen2-7B-Instruct'
const DEFAULT_BASE_URL = 'https://api.siliconflow.cn/v1'

export class SiliconFlowService {
  private apiKey: string
  private model: string
  private baseUrl: string

  constructor(config: SiliconFlowConfig) {
    this.apiKey = config.apiKey
    this.model = config.model || DEFAULT_MODEL
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL
  }

  // 流式聊天完成
  async *streamChat(
    messages: SiliconFlowMessage[],
    signal?: AbortSignal
  ): AsyncGenerator<string, void, unknown> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
        max_tokens: 2048,
        temperature: 0.7
      }),
      signal
    })

    if (!response.ok) {
    const errorText = await response.text()
    try {
      const error = JSON.parse(errorText)
      const errorMessage = error.error?.message || 
                          error.message || 
                          error.error || 
                          `API 请求失败: ${response.status}`
      const errorCode = error.error?.code || error.code || response.status
      throw new Error(`${errorMessage} (错误码: ${errorCode})`)
    } catch (e) {
      throw new Error(`API 请求失败: ${response.status} - ${errorText}`)
    }
  }

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('无法获取响应流')
    }

    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmedLine = line.trim()
          
          if (!trimmedLine) continue
          
          // 处理 SSE 数据结束标记
          if (trimmedLine === 'data: [DONE]') {
            continue
          }
          
          // 处理 data: 前缀
          if (trimmedLine.startsWith('data: ')) {
            try {
              const dataStr = trimmedLine.slice(6)
              if (dataStr === '[DONE]') continue
              
              const json = JSON.parse(dataStr)
              const content = json.choices?.[0]?.delta?.content || ''
              
              if (content) {
                yield content
              }
            } catch {
              // 忽略解析错误，继续处理下一行
            }
          }
        }
      }
    } catch (error) {
      throw error
    } finally {
      reader.releaseLock()
    }
  }
}
