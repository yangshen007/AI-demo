<template>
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
        <div class="message-footer">
          <div class="message-time">{{ formatTime(message.timestamp) }}</div>
          <div class="message-actions">
            <button 
              class="action-btn copy-btn" 
              @click="copyMessage(message.content, message.id)"
              title="复制消息"
            >
              📋
            </button>
            <button 
              v-if="message.sender === SenderType.USER" 
              class="action-btn edit-btn" 
              @click="$emit('editMessage', message)"
              title="编辑消息"
            >
              ✏️
            </button>
            <button 
              class="action-btn delete-btn" 
              @click="showDeleteConfirm(message.id)"
              title="删除消息"
            >
              🗑️
            </button>
          </div>
        </div>
        <div v-if="copySuccess === message.id" class="copy-success">已复制到剪贴板</div>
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
    
    <!-- 删除确认弹窗 -->
    <ConfirmModal 
      :show="showConfirmModal" 
      title="确认删除"
      message="确定要删除这条消息吗？此操作不可撤销。"
      @close="showConfirmModal = false"
      @confirm="confirmDeleteMessage"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { MessageType, SenderType, type Message } from '../types/chat'
import ConfirmModal from './ConfirmModal.vue'

const props = defineProps<{
  messages: Message[]
  isLoading: boolean
  isStreaming: boolean
  apiKey: string
}>()

const emit = defineEmits<{
  (e: 'editMessage', message: Message): void
  (e: 'deleteMessage', messageId: string): void
}>()

const messagesContainer = ref<HTMLElement | null>(null)
const copySuccess = ref<string | null>(null)

// 确认弹窗相关
const showConfirmModal = ref(false)
const messageToDelete = ref<string>('')

// 显示删除确认弹窗
const showDeleteConfirm = (messageId: string) => {
  messageToDelete.value = messageId
  showConfirmModal.value = true
}

// 确认删除消息
const confirmDeleteMessage = () => {
  if (messageToDelete.value) {
    emit('deleteMessage', messageToDelete.value)
    showConfirmModal.value = false
    messageToDelete.value = ''
  }
}

// 格式化时间
const formatTime = (date: Date): string => {
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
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
    // 使用requestAnimationFrame优化滚动性能
    requestAnimationFrame(() => {
      // 检查当前滚动位置是否接近底部
      const { scrollTop, scrollHeight, clientHeight } = messagesContainer.value!
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100
      
      if (isNearBottom) {
        messagesContainer.value!.scrollTop = scrollHeight
      }
    })
  }
}

// 复制消息到剪贴板
const copyMessage = async (content: string, id: string) => {
  try {
    await navigator.clipboard.writeText(content)
    copySuccess.value = id
    // 3秒后清除成功提示
    setTimeout(() => {
      copySuccess.value = null
    }, 3000)
  } catch (error) {
    console.error('复制失败:', error)
  }
}

defineExpose({
  scrollToBottom
})
</script>

<style lang="scss" scoped>
// 导入公共样式
@import '../styles/global.scss';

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

  .message-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 6px;
    position: relative;
  }

  .message-time {
    font-size: 10px;
    color: var(--text-secondary);
    flex-shrink: 0;
    z-index: 1;
  }

  &.user .message-time {
    color: rgba(255, 255, 255, 0.7);
  }

  .message-actions {
    display: flex;
    gap: 2px;
    flex-shrink: 0;
  }

  .action-btn {
    background: none;
    border: none;
    font-size: 12px;
    cursor: pointer;
    opacity: 0.5;
    transition: opacity 0.2s ease;
    padding: 2px 4px;
    position: relative;
    z-index: 0;

    &:hover {
      opacity: 1;
    }
  }

  .copy-btn {
    &:hover {
      color: var(--primary-color);
    }
  }

  .edit-btn {
    &:hover {
      color: var(--success-color);
    }
  }

  .delete-btn {
    &:hover {
      color: var(--error-color);
    }
  }

  .copy-success {
    font-size: 10px;
    color: var(--success-color);
    margin-top: 4px;
    text-align: right;
    animation: fadeIn 0.3s ease;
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

// 打字动画
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 4px 0;

  span {
    width: 8px;
    height: 8px;
    background: var(--text-secondary);
    border-radius: 50%;
    animation: typing 1.4s infinite ease-in-out;

    &:nth-child(1) { animation-delay: 0s; }
    &:nth-child(2) { animation-delay: 0.2s; }
    &:nth-child(3) { animation-delay: 0.4s; }
  }
}
</style>