<script setup lang="ts">
import { useToast } from '../../composables/useToast'

const { toasts, dismissToast } = useToast()
</script>

<template>
  <!-- 位于 .app-viewport 内，提示条不越出机型外壳。 -->
  <div class="toast-region" aria-live="assertive">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast-item"
        :class="`toast-item--${toast.tone}`"
        :role="toast.tone === 'error' ? 'alert' : 'status'"
      >
        <span class="toast-dot" aria-hidden="true" />
        <span class="toast-message">{{ toast.message }}</span>
        <button type="button" class="toast-close" aria-label="关闭提示" @click="dismissToast(toast.id)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
