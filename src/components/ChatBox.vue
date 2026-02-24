<template>
  <div class="chat-wrapper">
    <!-- 左侧会话历史侧边栏 -->
    <div class="history-sidebar fixed">
      <div class="sidebar-header">
        <h3>📋 会话历史</h3>
      </div>
      
      <div class="sidebar-toolbar">
        <button class="new-session-btn" @click="newSession">
          ➕ 新建会话
        </button>
      </div>
      
      <div class="sidebar-content">
        <div v-if="chatHistory.length === 0" class="no-history">
          <span>暂无会话历史</span>
        </div>
        
        <div 
          v-for="session in chatHistory" 
          :key="session.id" 
          class="session-item"
          :class="{ active: selectedSession?.id === session.id }"
          @click="loadSession(session)"
        >
          <div class="session-info">
            <div class="session-title">{{ session.title }}</div>
            <div class="session-meta">
              {{ session.messages.length }} 条消息 · {{ formatDate(session.updatedAt) }}
            </div>
          </div>
          <button class="delete-session-btn" @click="deleteSession(session.id, $event)" title="删除会话">
            🗑️
          </button>
        </div>
      </div>
    </div>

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
      <button class="settings-btn" @click="showSettings = true" title="设置">
        ⚙️
      </button>
    </div>

    <!-- 消息列表区域 -->
    <div class="messages-container" ref="messagesContainer">
      <div v-if="messages.length === 0" class="empty-state">
        <div class="empty-icon">💬</div>
        <p>您好！我是 AI 智能客服，有什么可以帮助您的吗？</p>
        <p class="sub-hint">由 SiliconFlow AI 提供支持</p>
        <p class="sub-hint" v-if="!apiKey">⚠️ 请先在设置中配置 API Key</p>
      </div>
      
      <div
        v-for="message in messages"
        :key="message.id"
        class="message"
        :class="[message.sender, { streaming: message.isStreaming }]"
      >
        <div class="message-avatar">
          {{ message.sender === SenderType.USER ? '👤' : '🤖' }}
        </div>
        <div class="message-content">
          <div class="message-text" v-html="formatMessage(message.content)"></div>
          <div class="message-time">{{ formatTime(message.timestamp) }}</div>
        </div>
      </div>
      
      <!-- 加载动画 -->
      <div v-if="isLoading && !isStreaming" class="message ai">
        <div class="message-avatar">🤖</div>
        <div class="message-content">
          <div class="typing-indicator">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>
    </div>

    <!-- 输入区域 -->
    <div class="input-container">
      <textarea
        v-model="inputMessage"
        @input="adjustTextareaHeight"
        @keydown.enter.exact.prevent="sendMessage"
        placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
        rows="1"
        ref="inputRef"
        :disabled="isLoading"
      ></textarea>
      <button
        class="send-btn"
        :class="{ 'stop-btn': isStreaming }"
        @click="isStreaming ? stopGenerate() : sendMessage()"
        :disabled="!inputMessage.trim() && !isStreaming"
      >
        <span v-if="!isLoading">📤</span>
        <span v-else-if="isStreaming" title="停止生成">⏹️</span>
        <span v-else class="loading-spinner"></span>
      </button>
    </div>

    <!-- 设置弹窗 -->
    <div v-if="showSettings" class="settings-modal" @click.self="showSettings = false">
      <div class="settings-content">
        <div class="settings-header">
          <h3>⚙️ 设置</h3>
          <button class="close-btn" @click="showSettings = false">✕</button>
        </div>
        
        <div class="settings-body">
          <div class="info-banner" v-if="!apiKey">
            <span class="info-icon">⚠️</span>
            <span>请配置 SiliconFlow API Key 才能使用聊天功能</span>
          </div>
          
          <div class="info-banner success" v-else>
            <span class="info-icon">✅</span>
            <span>API Key 已配置</span>
          </div>
          
          <div class="setting-item">
            <label>API Key (SiliconFlow)</label>
            <input
              type="password"
              v-model="apiKeyInput"
              placeholder="sk-xxxxx... (从 siliconflow.cn 获取)"
            />
            <p class="hint">免费注册获取 API Key: <a href="https://cloud.siliconflow.cn" target="_blank">siliconflow.cn</a></p>
          </div>
          
          <div class="setting-item">
            <label>模型选择</label>
            <select v-model="selectedModel">
              <option v-for="model in availableModels" :key="model.id" :value="model.id">
                {{ model.name }}
              </option>
            </select>
            <p class="hint">选择不同的 AI 模型</p>
          </div>
          
          <div class="setting-item">
            <label>系统提示词</label>
            <textarea
              v-model="systemPrompt"
              placeholder="设置 AI 的角色和行为..."
              rows="3"
            ></textarea>
            <p class="hint">定义 AI 助手的角色和回复风格</p>
          </div>
          
          <div class="setting-item">
            <label>打字速度</label>
            <select v-model="typingSpeed">
              <option value="slow">慢速 - 更流畅的阅读体验</option>
              <option value="medium">中速 - 平衡模式</option>
              <option value="fast">快速 - 减少等待时间</option>
            </select>
            <p class="hint">AI 回复的打字机显示速度</p>
          </div>
        </div>
        
        <div class="settings-footer">
          <button class="save-btn" @click="saveSettings">保存设置</button>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, computed } from 'vue'
import { MessageType, SenderType, type Message, type ChatSession } from '../types/chat'
import { SiliconFlowService, FREE_MODELS, type SiliconFlowMessage } from '../services/siliconflow'

// 响应式数据
const messages = ref<Message[]>([])
const inputMessage = ref('')
const isLoading = ref(false)
const isStreaming = ref(false)
const isOnline = ref(true)
const messagesContainer = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLTextAreaElement | null>(null)

// 设置相关
const showSettings = ref(false)

// 会话历史相关
const chatHistory = ref<ChatSession[]>([])
const selectedSession = ref<ChatSession | null>(null)
const apiKey = ref('')
const apiKeyInput = ref('')
const selectedModel = ref(FREE_MODELS[0].id)
const systemPrompt = ref('你是一个友好的 AI 客服助手，请用中文回答用户的问题，回答要简洁明了。')
const availableModels = FREE_MODELS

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
const saveSettings = () => {
  if (apiKeyInput.value.trim()) {
    localStorage.setItem('siliconflow_apikey', apiKeyInput.value.trim())
    apiKey.value = apiKeyInput.value.trim()
  }
  localStorage.setItem('siliconflow_model', selectedModel.value)
  localStorage.setItem('system_prompt', systemPrompt.value)
  localStorage.setItem('typing_speed', typingSpeed.value)
  
  initService()
  showSettings.value = false
}

// 生成唯一ID
const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

// 格式化时间
const formatTime = (date: Date): string => {
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 格式化日期（用于会话历史）
const formatDate = (date: Date): string => {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const dayMs = 24 * 60 * 60 * 1000
  
  if (diff < dayMs) {
    // 今天
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  } else if (diff < 2 * dayMs) {
    // 昨天
    return '昨天'
  } else if (diff < 7 * dayMs) {
    // 本周
    const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    return days[date.getDay()]
  } else {
    // 更早
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }
}

// 格式化消息内容（支持简单的 Markdown）
const formatMessage = (content: string): string => {
  return content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>')
}

// 滚动到底部
const scrollToBottom = async () => {
  await nextTick()
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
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

  // 添加用户消息
  const userMessage: Message = {
    id: generateId(),
    content,
    type: MessageType.TEXT,
    sender: SenderType.USER,
    timestamp: new Date()
  }
  messages.value.push(userMessage)
  inputMessage.value = ''
  
  // 自动调整输入框高度
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
  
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
      
      // 使用打字机效果 - 逐字符显示
      try {
        for await (const chunk of siliconFlowService.value.streamChat(history, abortController.signal)) {
          // 打字机效果：逐字符添加到显示内容
          for (let i = 0; i < chunk.length; i++) {
            // 通过数组索引更新，确保响应式
            const msgIndex = messages.value.findIndex(m => m.id === aiMessageId)
            if (msgIndex !== -1) {
              messages.value[msgIndex].content += chunk[i]
            }
            
            // 滚动到底部
            await scrollToBottom()
            
            // 打字延迟效果
            const char = chunk[i]
            const speed = typingSpeedConfig[typingSpeed.value]
            const isPunctuation = /[，。！？；：、]/.test(char)
            const isEnglishPunctuation = /[,.!?;:]/.test(char)
            const isNewLine = char === '\n'
            const delay = isNewLine ? speed.char * 3 : (isPunctuation || isEnglishPunctuation ? speed.punct : speed.char)
            
            await new Promise(resolve => setTimeout(resolve, delay))
          }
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
    const errorMessage: Message = {
      id: generateId(),
      content: `抱歉，发生了错误：${error instanceof Error ? error.message : '未知错误'}`,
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

// 从 localStorage 加载设置
const loadSettings = () => {
  const savedApiKey = localStorage.getItem('siliconflow_apikey')
  const savedModel = localStorage.getItem('siliconflow_model')
  const savedPrompt = localStorage.getItem('system_prompt')
  const savedTypingSpeed = localStorage.getItem('typing_speed')
  
  if (savedApiKey) {
    apiKey.value = savedApiKey
    apiKeyInput.value = savedApiKey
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
      const history = JSON.parse(saved)
      chatHistory.value = history.map((item: ChatSession) => ({
        ...item,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
        messages: item.messages.map((msg: Message) => ({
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

// 保存会话到 localStorage
const saveChatToHistory = () => {
  if (messages.value.length === 0) return
  
  // 获取第一个用户消息的前10个字符作为标题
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
  
  // 限制保存的会话数量（最多50个）
  if (chatHistory.value.length > 50) {
    chatHistory.value = chatHistory.value.slice(0, 50)
  }
  
  localStorage.setItem('chat_history', JSON.stringify(chatHistory.value))
}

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

// 自动调整输入框高度
const adjustTextareaHeight = () => {
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
    inputRef.value.style.height = Math.min(inputRef.value.scrollHeight, 120) + 'px'
  }
}

onMounted(() => {
  loadSettings()
  inputRef.value?.focus()
})
</script>

<style lang="scss" scoped>
// 变量定义
$primary-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
$primary-color: #667eea;
$text-primary: #1f2937;
$text-secondary: #6b7280;
$border-color: #e5e7eb;
$bg-light: #f5f5f5;
$bg-white: #ffffff;

// 混合器
@mixin flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

@mixin transition-base {
  transition: all 0.2s ease;
}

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
  background: $primary-gradient;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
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
        color: #4ade80;
        &::before {
          content: '●';
          margin-right: 4px;
        }
      }
    }
  }

  .settings-btn {
    background: rgba(255, 255, 255, 0.1);
    border: none;
    padding: 8px 12px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 16px;
    @include transition-base;
    margin-left: 8px;

    &:hover {
      background: rgba(255, 255, 255, 0.2);
    }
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
    background: rgba(255, 255, 255, 0.95);
    padding: 12px 16px;
    border-radius: 16px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  &.user .message-content {
    background: #4f46e5;
    color: white;
    border-bottom-right-radius: 4px;
  }

  &.system .message-content {
    background: rgba(255, 200, 200, 0.95);
    color: #991b1b;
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
    color: rgba(0, 0, 0, 0.4);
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
  color: $primary-color;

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
  background: $primary-gradient;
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
    background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%) !important;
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
    background: $bg-white;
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
    border-bottom: $border-color;

    h3 {
      margin: 0;
      font-size: 18px;
      color: $text-primary;
    }
  }

  .close-btn {
    background: none;
    border: none;
    font-size: 20px;
    cursor: pointer;
    color: $text-secondary;
    padding: 4px 8px;

    &:hover {
      color: $text-primary;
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
      color: #374151;
      margin-bottom: 8px;
    }

    input,
    select,
    textarea {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      font-size: 14px;
      outline: none;
      @include transition-base;

      &:focus {
        border-color: $primary-color;
      }
    }

    textarea {
      resize: vertical;
      min-height: 80px;
    }

    .hint {
      margin: 8px 0 0;
      font-size: 12px;
      color: $text-secondary;

      a {
        color: $primary-color;
        text-decoration: none;

        &:hover {
          text-decoration: underline;
        }
      }
    }
  }

  .settings-footer {
    padding: 16px 20px;
    border-top: $border-color;

    .save-btn {
      width: 100%;
      padding: 12px;
      background: $primary-gradient;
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
  background: #f8f9fa;
  border-right: 1px solid $border-color;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;

  .sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px;
    border-bottom: $border-color;
    background: $bg-white;
    flex-shrink: 0;

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      color: $text-primary;
    }
  }

  .sidebar-toolbar {
    padding: 12px 16px;
    background: $bg-white;
    border-bottom: $border-color;
    flex-shrink: 0;

    .new-session-btn {
      width: 100%;
      padding: 10px;
      background: $primary-color;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      @include transition-base;

      &:hover {
        background: $primary-color;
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
        background: rgba(0, 0, 0, 0.1);
        border-radius: 2px;
      }
    }
  }

  .no-history {
    text-align: center;
    color: $text-secondary;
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
    background: $bg-white;

    &:hover {
      background: $bg-light;
    }

    &.active {
      background: #e0e7ff;
      border: 1px solid $primary-color;
    }

    .session-info {
      flex: 1;
      min-width: 0;

      .session-title {
        font-size: 14px;
        font-weight: 500;
        color: $text-primary;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .session-meta {
        font-size: 12px;
        color: $text-secondary;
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

      &:hover {
        opacity: 1;
      }
    }
  }
}
</style>
