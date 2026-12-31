<script setup lang="ts">
import { computed } from 'vue'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-vue-next'
import { useToast } from '../../composables/useToast'
import type { ToastScope, ToastTone } from '../../composables/useToast'

const props = withDefaults(defineProps<{ scope?: ToastScope }>(), { scope: 'workbench' })

const { toasts, dismissToast } = useToast()
const visibleToasts = computed(() => toasts.value.filter((toast) => toast.scope === props.scope))

const icons: Record<ToastTone, typeof Info> = {
  success: CircleCheck,
  info: Info,
  warn: TriangleAlert,
  error: CircleAlert,
}
</script>

<template>
  <!-- preview 宿主位于 .app-viewport 内；workbench 宿主位于舞台层，二者互不串扰。 -->
  <div
    class="toast-region"
    :class="`toast-region--${scope}`"
    :data-toast-scope="scope"
    aria-live="assertive"
  >
    <TransitionGroup name="toast">
      <div
        v-for="toast in visibleToasts"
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
