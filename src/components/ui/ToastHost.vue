<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-vue-next'
import { useToast } from '../../composables/useToast'
import type { ToastTone } from '../../composables/useToast'

const { toasts, dismissToast } = useToast()

const icons: Record<ToastTone, typeof Info> = {
  success: CircleCheck,
  info: Info,
  warn: TriangleAlert,
  error: CircleAlert,
}
</script>

<template>
  <!-- 位于 .app-viewport 内，提示条不越出机型外壳；视觉向 Layui layer.msg 收拢。 -->
  <div class="toast-region" aria-live="assertive">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast-item"
        :class="`toast-item--${toast.tone}`"
        :role="toast.tone === 'error' ? 'alert' : 'status'"
      >
        <component :is="icons[toast.tone]" class="toast-icon" :size="15" :stroke-width="1.75" aria-hidden="true" />
        <span class="toast-message">{{ toast.message }}</span>
        <button type="button" class="toast-close" aria-label="关闭提示" @click="dismissToast(toast.id)">
          <X :size="13" :stroke-width="1.75" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
