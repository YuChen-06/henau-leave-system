<script setup lang="ts">
import BaseModal from './BaseModal.vue'

withDefaults(
  defineProps<{
    open: boolean
    title?: string
    message?: string
    confirmText?: string
    cancelText?: string
    tone?: 'primary' | 'danger' | 'warn'
    confirmDisabled?: boolean
    dismissible?: boolean
    /** 原版 Layui layer 确认框：无标题栏，确定在左（蓝色）、取消在右（灰色）。 */
    layer?: boolean
  }>(),
  {
    title: '',
    message: '',
    confirmText: '确定',
    cancelText: '取消',
    tone: 'primary',
    confirmDisabled: false,
    dismissible: true,
    layer: false,
  },
)
const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <BaseModal
    :open="open"
    :title="title || '确认'"
    :bare="layer"
    size="sm"
    :variant="layer ? 'layer-confirm' : ''"
    :dismissible="dismissible"
    :close-on-backdrop="dismissible"
    @close="emit('cancel')"
  >
    <p v-if="message" class="confirm-message" data-testid="confirm-message">{{ message }}</p>
    <slot />
    <template #footer>
      <template v-if="layer">
        <button
          type="button"
          class="btn"
          :class="{
            'btn-primary': tone === 'primary',
            'btn-danger': tone === 'danger',
            'btn-warn': tone === 'warn',
          }"
          :disabled="confirmDisabled"
          data-testid="confirm-dialog-confirm"
          @click="emit('confirm')"
        >
          {{ confirmText }}
        </button>
        <button type="button" class="btn btn-ghost" data-testid="confirm-dialog-cancel" @click="emit('cancel')">
          {{ cancelText }}
        </button>
      </template>
      <template v-else>
        <button type="button" class="btn btn-ghost" data-testid="confirm-dialog-cancel" @click="emit('cancel')">
          {{ cancelText }}
        </button>
        <button
          type="button"
          class="btn"
          :class="{
            'btn-primary': tone === 'primary',
            'btn-danger': tone === 'danger',
            'btn-warn': tone === 'warn',
          }"
          :disabled="confirmDisabled"
          data-testid="confirm-dialog-confirm"
          @click="emit('confirm')"
        >
          {{ confirmText }}
        </button>
      </template>
    </template>
  </BaseModal>
</template>
