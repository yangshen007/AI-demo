<template>
  <div class="history-sidebar fixed">
    <div class="sidebar-header">
      <h3>📋 会话历史</h3>
    </div>
    
    <div class="sidebar-toolbar">
      <button class="new-session-btn" @click="$emit('newSession')">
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
        @click="$emit('loadSession', session)"
      >
        <div class="session-info">
          <div class="session-title">{{ session.title }}</div>
          <div class="session-meta">
            {{ session.messages.length }} 条消息 · {{ formatDate(session.updatedAt) }}
          </div>
        </div>
        <button class="delete-session-btn" @click="showDeleteConfirm(session.id, $event)" title="删除会话">
          🗑️
        </button>
      </div>
    </div>
    
    <!-- 删除确认弹窗 -->
    <ConfirmModal 
      :show="showConfirmModal" 
      title="确认删除"
      message="确定要删除这个会话吗？此操作不可撤销。"
      @close="showConfirmModal = false"
      @confirm="confirmDeleteSession"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ChatSession } from '../types/chat'
import ConfirmModal from './ConfirmModal.vue'

const props = defineProps<{
  chatHistory: ChatSession[]
  selectedSession: ChatSession | null
}>()

const emit = defineEmits<{
  (e: 'newSession'): void
  (e: 'loadSession', session: ChatSession): void
  (e: 'deleteSession', sessionId: string, event: Event): void
}>()

// 确认弹窗相关
const showConfirmModal = ref(false)
const sessionToDelete = ref<string>('')
const deleteEvent = ref<Event | null>(null)

// 显示删除确认弹窗
const showDeleteConfirm = (sessionId: string, event: Event) => {
  event.stopPropagation()
  sessionToDelete.value = sessionId
  deleteEvent.value = event
  showConfirmModal.value = true
}

// 确认删除会话
const confirmDeleteSession = () => {
  if (sessionToDelete.value && deleteEvent.value) {
    emit('deleteSession', sessionToDelete.value, deleteEvent.value)
    showConfirmModal.value = false
    sessionToDelete.value = ''
    deleteEvent.value = null
  }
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
</script>

<style lang="scss" scoped>
// 导入公共样式
@import '../styles/global.scss';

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