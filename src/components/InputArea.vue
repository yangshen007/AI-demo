<template>
  <div class="input-container">
    <textarea
      :value="modelValue"
      @input="handleInput"
      @keydown.enter.exact.prevent="$emit('send')"
      placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
      rows="1"
      ref="inputRef"
      :disabled="isLoading"
    ></textarea>
    <button
      class="send-btn"
      :class="{ 'stop-btn': isStreaming }"
      @click="isStreaming ? $emit('stop') : $emit('send')"
      :disabled="!modelValue.trim() && !isStreaming"
    >
      <span v-if="!isLoading">📤</span>
      <span v-else-if="isStreaming" title="停止生成">⏹️</span>
      <span v-else class="loading-spinner"></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  isLoading: boolean
  isStreaming: boolean
  modelValue: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'send'): void
  (e: 'stop'): void
}>()

const inputRef = ref<HTMLTextAreaElement | null>(null)

// 监听输入变化
const handleInput = (event: Event) => {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

// 自动调整输入框高度
const adjustTextareaHeight = () => {
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
    inputRef.value.style.height = Math.min(inputRef.value.scrollHeight, 120) + 'px'
  }
}
</script>

<style lang="scss" scoped>
// 导入公共样式
@import '../styles/global.scss';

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
    background: var(--bg-white);
    font-size: 14px;
    resize: none;
    outline: none;
    max-height: 120px;
    line-height: 1.5;
    font-family: inherit;
    color: var(--text-primary);

    &:disabled {
      opacity: 0.7;
    }

    &::placeholder {
      color: var(--text-secondary);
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
</style>