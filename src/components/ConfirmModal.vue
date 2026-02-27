<template>
  <div v-if="show" class="confirm-modal" @click.self="$emit('close')">
    <div class="confirm-content">
      <div class="confirm-header">
        <h3>{{ title }}</h3>
      </div>
      <div class="confirm-body">
        <p>{{ message }}</p>
      </div>
      <div class="confirm-footer">
        <button class="cancel-btn" @click="$emit('close')">取消</button>
        <button class="confirm-btn" @click="$emit('confirm')">确认</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  show: boolean
  title: string
  message: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()
</script>

<style lang="scss" scoped>
// 导入公共样式
@import '../styles/global.scss';

// 确认弹窗
.confirm-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  @include flex-center;
  z-index: 200;
  backdrop-filter: blur(4px);

  .confirm-content {
    background: var(--bg-white);
    border-radius: 12px;
    width: 90%;
    max-width: 400px;
    overflow: hidden;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  }

  .confirm-header {
    padding: 16px 20px;
    border-bottom: var(--border-color);

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      color: var(--text-primary);
    }
  }

  .confirm-body {
    padding: 20px;

    p {
      margin: 0;
      font-size: 14px;
      color: var(--text-primary);
      line-height: 1.5;
    }
  }

  .confirm-footer {
    display: flex;
    gap: 8px;
    padding: 16px 20px;
    border-top: var(--border-color);

    button {
      flex: 1;
      padding: 10px;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      @include transition-base;

      &:hover {
        transform: scale(1.02);
      }
    }

    .cancel-btn {
      background: var(--bg-secondary);
      color: var(--text-primary);

      &:hover {
        background: var(--border-color);
      }
    }

    .confirm-btn {
      background: var(--error-color);
      color: white;

      &:hover {
        background: #dc2626;
      }
    }
  }
}
</style>