<template>
  <div v-if="show" class="settings-modal" @click.self="$emit('close')">
    <div class="settings-content">
      <div class="settings-header">
        <h3>⚙️ 设置</h3>
        <button class="close-btn" @click="$emit('close')">✕</button>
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
        <button class="save-btn" @click="$emit('save', { apiKey: apiKeyInput, model: selectedModel, systemPrompt, typingSpeed })">保存设置</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { FREE_MODELS } from '../services/siliconflow'

const props = defineProps<{
  show: boolean
  apiKey: string
  selectedModel: string
  systemPrompt: string
  typingSpeed: 'slow' | 'medium' | 'fast'
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save', settings: { apiKey: string, model: string, systemPrompt: string, typingSpeed: 'slow' | 'medium' | 'fast' }): void
}>()

const apiKeyInput = ref(props.apiKey)
const selectedModel = ref(props.selectedModel)
const systemPrompt = ref(props.systemPrompt)
const typingSpeed = ref(props.typingSpeed)
const availableModels = FREE_MODELS

// 监听props变化
watch(() => props.apiKey, (newValue) => {
  apiKeyInput.value = newValue
})

watch(() => props.selectedModel, (newValue) => {
  selectedModel.value = newValue
})

watch(() => props.systemPrompt, (newValue) => {
  systemPrompt.value = newValue
})

watch(() => props.typingSpeed, (newValue) => {
  typingSpeed.value = newValue
})
</script>

<style lang="scss" scoped>
// 导入公共样式
@import '../styles/global.scss';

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
</style>