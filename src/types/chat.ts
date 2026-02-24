// 消息类型枚举
export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file'
}

// 消息发送者类型
export enum SenderType {
  USER = 'user',
  AI = 'ai',
  SYSTEM = 'system'
}

// 消息接口
export interface Message {
  id: string
  content: string
  type: MessageType
  sender: SenderType
  timestamp: Date
  isStreaming?: boolean  // 是否正在流式输出
}

// 聊天会话接口
export interface ChatSession {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

// AI 响应接口
export interface AIResponse {
  content: string
  done: boolean
}

// API 配置接口
export interface APIConfig {
  endpoint: string
  apiKey?: string
  model?: string
}
