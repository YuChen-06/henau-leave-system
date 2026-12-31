<script setup lang="ts">
import BaseModal from './BaseModal.vue'

withDefaults(
  defineProps<{
    open: boolean
    title: string
    message?: string
    confirmText?: string
    cancelText?: string
    tone?: 'primary' | 'danger' | 'warn'
    confirmDisabled?: boolean
    dismissible?: boolean
  }>(),
  {
    message: '',
    confirmText: '确定',
    cancelText: '取消',
    tone: 'primary',
    confirmDisabled: false,
    dismissible: true,
  },
)
const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <BaseModal
    :open="open"
    :title="title"
    size="sm"
    :dismissible="dismissible"
    :close-on-backdrop="dismissible"
    @close="emit('cancel')"
  >
    <p v-if="message" class="confirm-message">{{ message }}</p>
    <slot />
    <template #footer>
      <button type="button" class="btn btn-ghost" @click="emit('cancel')">{{ cancelText }}</button>
      <button
        type="button"
        class="btn"
        :class="{
          'btn-primary': tone === 'primary',
          'btn-danger': tone === 'danger',
          'btn-warn': tone === 'warn',
        }"
        :disabled="confirmDisabled"
        @click="emit('confirm')"
      >
        {{ confirmText }}
      </button>
    </template>
  </BaseModal>
</template>
