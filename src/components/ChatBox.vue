<template>
  <div class="chat-wrapper">
    <!-- 左侧会话历史侧边栏 -->
    <SessionHistory 
      :chatHistory="chatHistory"
      :selectedSession="selectedSession"
      @newSession="newSession"
      @loadSession="loadSession"
      @deleteSession="deleteSession"
    />

    <!-- 右侧聊天容器 -->
    <div class="chat-container">
    <!-- 聊天头部 -->
    <div class="chat-header">
      <div class="header-avatar">
        <div class="avatar-icon">🤖</div>
      </div>
      <div class="header-info">
        <h3>AI 智能客服</h3>
        <span class="status" :class="{ online: isOnline }">
          {{ isOnline ? '在线' : '离线' }}
        </span>
      </div>
      <div class="header-actions">
        <button class="action-btn theme-toggle" @click="toggleTheme" title="切换主题">
          {{ isDarkMode ? '🌞' : '🌙' }}
        </button>
        <button class="action-btn settings-btn" @click="showSettings = true" title="设置">
          ⚙️
        </button>
      </div>
    </div>

    <!-- 消息列表区域 -->
    <MessageList 
      ref="messageListRef"
      :messages="messages"
      :isLoading="isLoading"
      :isStreaming="isStreaming"
      :apiKey="apiKey"
      @editMessage="handleEditMessage"
      @deleteMessage="handleDeleteMessage"
    />

    <!-- 输入区域 -->
    <InputArea 
      v-model="inputMessage"
      :isLoading="isLoading"
      :isStreaming="isStreaming"
      @send="sendMessage"
      @stop="stopGenerate"
    />

    <!-- 设置弹窗 -->
    <SettingsModal 
      :show="showSettings"
      :apiKey="apiKey"
      :selectedModel="selectedModel"
      :systemPrompt="systemPrompt"
      :typingSpeed="typingSpeed"
      @close="showSettings = false"
      @save="saveSettings"
    />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { MessageType, SenderType, type Message, type ChatSession } from '../types/chat'
import { SiliconFlowService, FREE_MODELS, type SiliconFlowMessage } from '../services/siliconflow'
import SessionHistory from './SessionHistory.vue'
import MessageList from './MessageList.vue'
import InputArea from './InputArea.vue'
import SettingsModal from './SettingsModal.vue'

// 响应式数据
const messages = ref<Message[]>([])
const inputMessage = ref('')
const isLoading = ref(false)
const isStreaming = ref(false)
const isOnline = ref(true)
const messageListRef = ref<InstanceType<typeof MessageList> | null>(null)

// 主题相关
const isDarkMode = ref(false)

// 编辑消息相关
const editingMessageId = ref<string | null>(null)

// 设置相关
const showSettings = ref(false)

// 会话历史相关
const chatHistory = ref<ChatSession[]>([])
const selectedSession = ref<ChatSession | null>(null)
const apiKey = ref('')
const selectedModel = ref(FREE_MODELS[0].id)
const systemPrompt = ref('你是一个友好的 AI 客服助手，请用中文回答用户的问题，回答要简洁明了。')

// 打字机效果相关
const typingSpeed = ref<'slow' | 'medium' | 'fast'>('medium')
const typingSpeedConfig = {
  slow: { char: 30, punct: 60 },
  medium: { char: 10, punct: 30 },
  fast: { char: 3, punct: 10 }
}

// SiliconFlow 服务实例
const siliconFlowService = ref<SiliconFlowService | null>(null)
let abortController: AbortController | null = null

// 初始化服务
const initService = () => {
  if (apiKey.value && apiKey.value.trim()) {
    siliconFlowService.value = new SiliconFlowService({
      apiKey: apiKey.value.trim(),
      model: selectedModel.value
    })
    isOnline.value = true
  } else {
    siliconFlowService.value = null
    isOnline.value = false
  }
}

// 保存设置
const saveSettings = (settings: { apiKey: string, model: string, systemPrompt: string, typingSpeed: 'slow' | 'medium' | 'fast' }) => {
  if (settings.apiKey.trim()) {
    localStorage.setItem('siliconflow_apikey', settings.apiKey.trim())
    apiKey.value = settings.apiKey.trim()
  }
  localStorage.setItem('siliconflow_model', settings.model)
  localStorage.setItem('system_prompt', settings.systemPrompt)
  localStorage.setItem('typing_speed', settings.typingSpeed)
  
  selectedModel.value = settings.model
  systemPrompt.value = settings.systemPrompt
  typingSpeed.value = settings.typingSpeed
  
  initService()
  showSettings.value = false
}

// 生成唯一ID
const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

// 滚动到底部
const scrollToBottom = async () => {
  await nextTick()
  messageListRef.value?.scrollToBottom()
}

// 构建消息历史
const buildMessageHistory = (): SiliconFlowMessage[] => {
  const history: SiliconFlowMessage[] = []
  
  // 添加系统提示词
  if (systemPrompt.value) {
    history.push({
      role: 'system',
      content: systemPrompt.value
    })
  }
  
  // 添加最近的对话历史（限制数量避免超出 token 限制）
  const recentMessages = messages.value.slice(-10)
  for (const msg of recentMessages) {
    history.push({
      role: msg.sender === SenderType.USER ? 'user' : 'assistant',
      content: msg.content
    })
  }
  
  return history
}

// 发送消息
const sendMessage = async () => {
  const content = inputMessage.value.trim()
  if (!content || isLoading.value) return

  // 检查 API Key 是否配置
  if (!apiKey.value || !apiKey.value.trim()) {
    showSettings.value = true
    return
  }

  if (editingMessageId.value) {
    // 编辑现有消息
    const messageIndex = messages.value.findIndex(m => m.id === editingMessageId.value)
    if (messageIndex !== -1) {
      messages.value[messageIndex].content = content
      messages.value[messageIndex].timestamp = new Date()
      editingMessageId.value = null
      inputMessage.value = ''
      saveChatToHistory()
      await scrollToBottom()
      return
    }
  }

  // 添加新用户消息
  const userMessage: Message = {
    id: generateId(),
    content,
    type: MessageType.TEXT,
    sender: SenderType.USER,
    timestamp: new Date()
  }
  messages.value.push(userMessage)
  inputMessage.value = ''
  
  await scrollToBottom()

  // 显示加载状态
  isLoading.value = true

  // 创建 AI 消息占位符
  const aiMessageId = generateId()
  messages.value.push({
    id: aiMessageId,
    content: '',
    type: MessageType.TEXT,
    sender: SenderType.AI,
    timestamp: new Date(),
    isStreaming: true
  })

  try {
    // 构建消息历史（已包含当前用户消息）
    const history = buildMessageHistory()
    
    // 流式获取响应
    isStreaming.value = true
    abortController = new AbortController()
    
    if (siliconFlowService.value) {
      // 立即滚动到底部显示 AI 消息
      await scrollToBottom()
      
      // 使用打字机效果 - 批量处理字符
      try {
        let accumulatedContent = ''
        let lastUpdateTime = 0
        const updateInterval = 50 // 每50ms更新一次
        
        for await (const chunk of siliconFlowService.value.streamChat(history, abortController.signal)) {
          accumulatedContent += chunk
          
          // 批量更新，减少DOM操作
          const currentTime = Date.now()
          if (currentTime - lastUpdateTime > updateInterval || accumulatedContent.length > 20) {
            const msgIndex = messages.value.findIndex(m => m.id === aiMessageId)
            if (msgIndex !== -1) {
              // 使用Vue的响应式更新
              messages.value[msgIndex].content = accumulatedContent
            }
            
            // 滚动到底部
            await scrollToBottom()
            lastUpdateTime = currentTime
            
            // 打字延迟效果 - 基于 chunk 长度
            const speed = typingSpeedConfig[typingSpeed.value]
            const delay = Math.min(chunk.length * speed.char, 200)
            await new Promise(resolve => setTimeout(resolve, delay))
          }
        }
        
        // 确保最后剩余的内容也被更新
        if (accumulatedContent) {
          const msgIndex = messages.value.findIndex(m => m.id === aiMessageId)
          if (msgIndex !== -1) {
            messages.value[msgIndex].content = accumulatedContent
          }
          await scrollToBottom()
        }
      } catch (error: unknown) {
        // 如果是主动中止，不显示错误
        if (error instanceof Error && error.name === 'AbortError') {
          console.log('生成已停止')
        } else {
          throw error
        }
      }
      
      // 流式结束，标记为完成
      const finalIndex = messages.value.findIndex(m => m.id === aiMessageId)
      if (finalIndex !== -1) {
        messages.value[finalIndex].isStreaming = false
      }
      
      // 保存会话到历史记录
      saveChatToHistory()
    }
    
    isStreaming.value = false
  } catch (error) {
    // 移除占位消息
    messages.value = messages.value.filter(m => m.id !== aiMessageId)
    
    // 添加错误消息
    let errorContent = '抱歉，发生了未知错误，请稍后重试。'
    
    if (error instanceof Error) {
      if (error.message.includes('401') || error.message.includes('Unauthorized')) {
        errorContent = 'API Key 无效或已过期，请在设置中检查并更新 API Key。'
      } else if (error.message.includes('429') || error.message.includes('Rate limit')) {
        errorContent = '请求过于频繁，请稍后再试。'
      } else if (error.message.includes('network') || error.message.includes('Network')) {
        errorContent = '网络连接失败，请检查网络连接后重试。'
      } else {
        errorContent = `抱歉，发生了错误：${error.message}`
      }
    }
    
    const errorMessage: Message = {
      id: generateId(),
      content: errorContent,
      type: MessageType.TEXT,
      sender: SenderType.SYSTEM,
      timestamp: new Date()
    }
    messages.value.push(errorMessage)
  } finally {
    isLoading.value = false
    isStreaming.value = false
    await scrollToBottom()
  }
}

// 停止生成
const stopGenerate = () => {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  
  // 标记当前消息为已完成
  const streamingMsg = messages.value.find(m => m.isStreaming)
  if (streamingMsg) {
    streamingMsg.isStreaming = false
  }
  
  isStreaming.value = false
  isLoading.value = false
}

// 主题管理
// 切换主题
const toggleTheme = () => {
  isDarkMode.value = !isDarkMode.value
  saveThemeSetting()
  applyTheme()
}

// 保存主题设置到localStorage
const saveThemeSetting = () => {
  localStorage.setItem('theme', isDarkMode.value ? 'dark' : 'light')
}

// 应用主题
const applyTheme = () => {
  document.documentElement.setAttribute('data-theme', isDarkMode.value ? 'dark' : 'light')
}

// 加载主题设置
const loadThemeSetting = () => {
  const savedTheme = localStorage.getItem('theme')
  isDarkMode.value = savedTheme === 'dark'
  applyTheme()
}

// 处理消息编辑
const handleEditMessage = (message: Message) => {
  if (message.sender === SenderType.USER) {
    inputMessage.value = message.content
    editingMessageId.value = message.id
    // 滚动到输入区域
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }
}

// 处理消息删除
const handleDeleteMessage = (messageId: string) => {
  // 找到要删除的消息的索引
  const messageIndex = messages.value.findIndex(m => m.id === messageId)
  if (messageIndex !== -1) {
    // 只保留该索引之前的消息（删除该消息及其后面的所有消息）
    messages.value = messages.value.slice(0, messageIndex)
    
    // 如果有选中的会话，更新该会话的消息和时间戳
    if (selectedSession.value) {
      selectedSession.value.messages = [...messages.value]
      selectedSession.value.updatedAt = new Date()
      
      // 更新chatHistory中对应会话的数据
      const sessionIndex = chatHistory.value.findIndex(s => s.id === selectedSession.value?.id)
      if (sessionIndex !== -1) {
        chatHistory.value[sessionIndex].messages = [...messages.value]
        chatHistory.value[sessionIndex].updatedAt = new Date()
      }
      
      // 更新localStorage中的会话历史
      try {
        const serializedHistory = JSON.stringify(chatHistory.value, (key, value) => {
          if (value instanceof Date) {
            return { $date: value.toISOString() }
          }
          return value
        })
        localStorage.setItem('chat_history', serializedHistory)
      } catch (error) {
        console.error('保存会话历史失败:', error)
      }
    } else if (messages.value.length > 0) {
      // 如果没有选中的会话但有消息，创建新会话
      saveChatToHistory()
    }
  }
}

// 从 localStorage 加载设置
const loadSettings = () => {
  const savedApiKey = localStorage.getItem('siliconflow_apikey')
  const savedModel = localStorage.getItem('siliconflow_model')
  const savedPrompt = localStorage.getItem('system_prompt')
  const savedTypingSpeed = localStorage.getItem('typing_speed')
  
  if (savedApiKey) {
    apiKey.value = savedApiKey
  }
  
  if (savedModel) {
    selectedModel.value = savedModel
  }
  
  if (savedPrompt) {
    systemPrompt.value = savedPrompt
  }
  
  if (savedTypingSpeed && ['slow', 'medium', 'fast'].includes(savedTypingSpeed)) {
    typingSpeed.value = savedTypingSpeed as 'slow' | 'medium' | 'fast'
  }
  
  initService()
  loadChatHistory()
}

// 从 localStorage 加载会话历史
const loadChatHistory = () => {
  const saved = localStorage.getItem('chat_history')
  if (saved) {
    try {
      // 解析时处理日期对象
      const history = JSON.parse(saved, (key, value) => {
        if (value && typeof value === 'object' && '$date' in value) {
          return new Date(value.$date)
        }
        return value
      })
      
      // 确保日期对象正确转换
      chatHistory.value = history.map((item: any) => ({
        ...item,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
        messages: item.messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }))
      }))
    } catch (e) {
      console.error('加载会话历史失败:', e)
      chatHistory.value = []
    }
  }
}

// 防抖函数
const debounce = <T extends (...args: any[]) => any>(func: T, wait: number): ((...args: Parameters<T>) => void) => {
  let timeout: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

// 保存会话到 localStorage
const saveChatToHistory = debounce(() => {
  if (messages.value.length === 0) return
  
  // 检查是否已经有选中的会话
  if (selectedSession.value) {
    // 更新现有会话
    selectedSession.value.messages = [...messages.value]
    selectedSession.value.updatedAt = new Date()
    
    // 如果会话标题为空，设置标题
    if (!selectedSession.value.title || selectedSession.value.title === '新会话') {
      const firstUserMessage = messages.value.find(m => m.sender === SenderType.USER)
      if (firstUserMessage) {
        selectedSession.value.title = firstUserMessage.content.substring(0, 10)
      }
    }
  } else {
    // 创建新会话
    const firstUserMessage = messages.value.find(m => m.sender === SenderType.USER)
    const title = firstUserMessage ? firstUserMessage.content.substring(0, 10) : '新会话'
    
    const session: ChatSession = {
      id: generateId(),
      title,
      messages: [...messages.value],
      createdAt: new Date(),
      updatedAt: new Date()
    }
    
    // 添加到历史记录开头
    chatHistory.value.unshift(session)
    selectedSession.value = session
  }
  
  // 限制保存的会话数量（最多50个）
  if (chatHistory.value.length > 50) {
    chatHistory.value = chatHistory.value.slice(0, 50)
  }
  
  try {
    // 序列化时处理日期对象
    const serializedHistory = JSON.stringify(chatHistory.value, (key, value) => {
      if (value instanceof Date) {
        return { $date: value.toISOString() }
      }
      return value
    })
    localStorage.setItem('chat_history', serializedHistory)
  } catch (error) {
    console.error('保存会话历史失败:', error)
  }
}, 500)

// 加载选中的会话
const loadSession = (session: ChatSession) => {
  selectedSession.value = session
  messages.value = [...session.messages]
  nextTick(() => {
    scrollToBottom()
  })
}

// 删除会话
const deleteSession = (sessionId: string, event: Event) => {
  event.stopPropagation()
  chatHistory.value = chatHistory.value.filter(s => s.id !== sessionId)
  localStorage.setItem('chat_history', JSON.stringify(chatHistory.value))
  
  // 如果删除的是当前选中的会话，清空当前消息
  if (selectedSession.value?.id === sessionId) {
    selectedSession.value = null
    messages.value = []
  }
}

// 新建会话
const newSession = () => {
  selectedSession.value = null
  messages.value = []
}

onMounted(() => {
  loadSettings()
  loadThemeSetting()
})
</script>

<style lang="scss" scoped>
// 导入公共样式中的混合器
@import '../styles/global.scss';

// 全屏布局
.chat-wrapper {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

// 聊天容器
.chat-container {
  display: flex;
  flex-direction: column;
  flex: 1;
  height: 100vh;
  background: var(--bg-primary);
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  transition: background 0.3s ease;
}

// 头部样式
.chat-header {
  display: flex;
  align-items: center;
  padding: 16px 24px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);

  .header-avatar {
    margin-right: 12px;

    .avatar-icon {
      width: 45px;
      height: 45px;
      background: rgba(255, 255, 255, 0.2);
      border-radius: 50%;
      @include flex-center;
      font-size: 24px;
    }
  }

  .header-info {
    flex: 1;

    h3 {
      margin: 0;
      color: white;
      font-size: 18px;
      font-weight: 600;
    }

    .status {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.7);

      &.online {
        color: var(--success-color);
        &::before {
          content: '●';
          margin-right: 4px;
        }
      }
    }
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .action-btn {
    background: rgba(255, 255, 255, 0.1);
    border: none;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    cursor: pointer;
    font-size: 24px;
    @include flex-center;
    @include transition-base;
    backdrop-filter: blur(10px);

    &:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: scale(1.1);
    }
  }

  .theme-toggle {
    margin-left: 0;
  }

  .settings-btn {
    margin-left: 0;
  }
}

// 消息区域
.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  &::-webkit-scrollbar {
    width: 6px;
    &-track {
      background: transparent;
    }
    &-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 3px;
    }
  }
}

// 空状态
.empty-state {
  text-align: center;
  color: rgba(255, 255, 255, 0.9);
  padding: 40px 20px;

  .empty-icon {
    font-size: 48px;
    margin-bottom: 16px;
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
  }

  .sub-hint {
    margin-top: 12px !important;
    font-size: 12px !important;
    opacity: 0.7;
  }
}

// 消息样式
.message {
  display: flex;
  gap: 10px;
  max-width: 75%;
  animation: fadeIn 0.3s ease;

  &.user {
    align-self: flex-end;
    flex-direction: row-reverse;
  }

  .message-avatar {
    width: 36px;
    height: 36px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 50%;
    @include flex-center;
    font-size: 16px;
    flex-shrink: 0;
  }

  .message-content {
    background: var(--bg-white);
    padding: 12px 16px;
    border-radius: 16px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    color: var(--text-primary);
  }

  &.user .message-content {
    background: var(--primary-color);
    color: white;
    border-bottom-right-radius: 4px;
  }

  &.system .message-content {
    background: rgba(255, 200, 200, 0.95);
    color: var(--error-color);
    font-size: 13px;
  }

  .message-text {
    font-size: 14px;
    line-height: 1.5;
    word-break: break-word;

    code {
      background: rgba(0, 0, 0, 0.1);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 12px;
    }
  }

  &.user .message-text code {
    background: rgba(255, 255, 255, 0.2);
  }

  .message-time {
    font-size: 10px;
    color: var(--text-secondary);
    margin-top: 6px;
    text-align: right;
  }

  &.user .message-time {
    color: rgba(255, 255, 255, 0.7);
  }
}

// 流式输出光标
.message.ai.streaming .message-text::after {
  content: '▋';
  animation: blink 1s infinite;
  color: var(--primary-color);

  &:not(:empty) {
    margin-left: 2px;
  }
}

.message.ai .message-text::after {
  display: none;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

// 打字动画
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 4px 0;

  span {
    width: 8px;
    height: 8px;
    background: #9ca3af;
    border-radius: 50%;
    animation: typing 1.4s infinite ease-in-out;

    &:nth-child(1) { animation-delay: 0s; }
    &:nth-child(2) { animation-delay: 0.2s; }
    &:nth-child(3) { animation-delay: 0.4s; }
  }
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-8px);
    opacity: 1;
  }
}

// 输入区域
.input-container {
  display: flex;
  gap: 12px;
  padding: 16px 24px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgba(255, 255, 255, 0.1);

  textarea {
    flex: 1;
    padding: 12px 16px;
    border: none;
    border-radius: 24px;
    background: rgba(255, 255, 255, 0.95);
    font-size: 14px;
    resize: none;
    outline: none;
    max-height: 120px;
    line-height: 1.5;
    font-family: inherit;

    &:disabled {
      opacity: 0.7;
    }

    &::placeholder {
      color: #9ca3af;
    }
  }
}

// 发送按钮
.send-btn {
  width: 48px;
  height: 48px;
  border: none;
  border-radius: 50%;
  background: var(--bg-primary);
  color: white;
  font-size: 18px;
  cursor: pointer;
  @include flex-center;
  @include transition-base;

  &:hover:not(:disabled) {
    transform: scale(1.05);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.stop-btn {
    background: var(--error-color) !important;
  }
}

// 加载动画
.loading-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

// 设置弹窗
.settings-modal {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  @include flex-center;
  z-index: 100;
  backdrop-filter: blur(4px);

  .settings-content {
    background: var(--bg-white);
    border-radius: 16px;
    width: 90%;
    max-width: 400px;
    max-height: 80%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  }

  .settings-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: var(--border-color);

    h3 {
      margin: 0;
      font-size: 18px;
      color: var(--text-primary);
    }
  }

  .close-btn {
    background: none;
    border: none;
    font-size: 20px;
    cursor: pointer;
    color: var(--text-secondary);
    padding: 4px 8px;

    &:hover {
      color: var(--text-primary);
    }
  }

  .settings-body {
    padding: 20px;
    overflow-y: auto;
  }

  .info-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    border-radius: 8px;
    margin-bottom: 20px;
    font-size: 13px;

    &:not(.success) {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      color: #92400e;
    }

    &.success {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      color: #065f46;
    }

    .info-icon {
      font-size: 18px;
    }
  }

  .setting-item {
    margin-bottom: 20px;

    &:last-child {
      margin-bottom: 0;
    }

    label {
      display: block;
      font-size: 14px;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 8px;
    }

    input,
    select,
    textarea {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      font-size: 14px;
      outline: none;
      @include transition-base;
      background: var(--bg-white);
      color: var(--text-primary);

      &:focus {
        border-color: var(--primary-color);
      }
    }

    textarea {
      resize: vertical;
      min-height: 80px;
    }

    .hint {
      margin: 8px 0 0;
      font-size: 12px;
      color: var(--text-secondary);

      a {
        color: var(--primary-color);
        text-decoration: none;

        &:hover {
          text-decoration: underline;
        }
      }
    }
  }

  .settings-footer {
    padding: 16px 20px;
    border-top: var(--border-color);

    .save-btn {
      width: 100%;
      padding: 12px;
      background: var(--bg-primary);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      @include transition-base;

      &:hover {
        transform: scale(1.02);
      }
    }
  }
}

// 会话历史侧边栏 - 固定显示在左侧
.history-sidebar.fixed {
  width: 300px;
  height: 100vh;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;

  .sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px;
    border-bottom: var(--border-color);
    background: var(--bg-white);
    flex-shrink: 0;

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      color: var(--text-primary);
    }
  }

  .sidebar-toolbar {
    padding: 12px 16px;
    background: var(--bg-white);
    border-bottom: var(--border-color);
    flex-shrink: 0;

    .new-session-btn {
      width: 100%;
      padding: 10px;
      background: var(--primary-color);
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      @include transition-base;

      &:hover {
        background: var(--primary-color);
      }
    }
  }

  .sidebar-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px;

    &::-webkit-scrollbar {
      width: 4px;
      &-track {
        background: transparent;
      }
      &-thumb {
        background: var(--border-color);
        border-radius: 2px;
      }
    }
  }

  .no-history {
    text-align: center;
    color: var(--text-secondary);
    padding: 32px 16px;
    font-size: 14px;
  }

  .session-item {
    display: flex;
    align-items: center;
    padding: 12px 14px;
    border-radius: 8px;
    cursor: pointer;
    @include transition-base;
    margin-bottom: 6px;
    background: var(--bg-white);

    &:hover {
      background: var(--bg-secondary);
    }

    &.active {
      background: #e0e7ff;
      border: 1px solid var(--primary-color);
    }

    .session-info {
      flex: 1;
      min-width: 0;

      .session-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .session-meta {
        font-size: 12px;
        color: var(--text-secondary);
        margin-top: 4px;
      }
    }

    .delete-session-btn {
      background: none;
      border: none;
      padding: 6px;
      cursor: pointer;
      font-size: 14px;
      opacity: 0.5;
      @include transition-base;
      color: var(--text-secondary);

      &:hover {
        opacity: 1;
        color: var(--error-color);
      }
    }
  }
}
</style>
