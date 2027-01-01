<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    subtitle?: string
    size?: 'sm' | 'md' | 'lg'
    variant?: string
    bare?: boolean
    closeOnBackdrop?: boolean
    dismissible?: boolean
  }>(),
  { title: '', subtitle: '', size: 'md', variant: '', bare: false, closeOnBackdrop: true, dismissible: true },
)
const emit = defineEmits<{ close: [] }>()

// 模块级弹窗栈：保证嵌套弹窗（如记录编辑里的日期选择器）只有最上层响应 Esc / Tab。
interface ModalEntry {
  id: symbol
  getPanel: () => HTMLElement | null
}
const modalStack: ModalEntry[] = []
const modalId = Symbol('modal')
const titleId = `modal-title-${useId()}`
const panelRef = ref<HTMLElement | null>(null)
let previousActive: HTMLElement | null = null
let baseOverflow = ''

function topEntry(): ModalEntry | undefined {
  return modalStack[modalStack.length - 1]
}

function isTop(): boolean {
  return topEntry()?.id === modalId
}

function requestClose(): void {
  if (props.dismissible) emit('close')
}

function focusableElements(): HTMLElement[] {
  const panel = panelRef.value
  if (!panel) return []
  return Array.from(
    panel.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.getClientRects().length > 0)
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open || !isTop()) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    requestClose()
    return
  }
  if (event.key !== 'Tab') return
  const items = focusableElements()
  const panel = panelRef.value
  if (!panel) return
  if (items.length === 0) {
    event.preventDefault()
    panel.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement as HTMLElement | null
  if (event.shiftKey) {
    if (!active || active === first || !panel.contains(active)) {
      event.preventDefault()
      last.focus()
    }
  } else if (!active || active === last) {
    event.preventDefault()
    first.focus()
  }
}

function onBackdropClick(): void {
  if (props.closeOnBackdrop) requestClose()
}

function unlockIfEmpty(): void {
  if (modalStack.length === 0) {
    document.body.style.overflow = baseOverflow
  }
}

function release(restoreFocus = true): void {
  const index = modalStack.findIndex((entry) => entry.id === modalId)
  if (index >= 0) modalStack.splice(index, 1)
  document.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('resize', onKeydown as unknown as EventListener)
  unlockIfEmpty()
  if (restoreFocus && previousActive && document.contains(previousActive)) {
    previousActive.focus({ preventScroll: true })
  }
  previousActive = null
}

watch(
  () => props.open,
  async (open, wasOpen) => {
    if (open) {
      if (modalStack.length === 0) baseOverflow = document.body.style.overflow
      if (!wasOpen) previousActive = document.activeElement as HTMLElement | null
      if (!modalStack.some((entry) => entry.id === modalId)) {
        modalStack.push({ id: modalId, getPanel: () => panelRef.value })
      }
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKeydown, true)
      await nextTick()
      const preferred = panelRef.value?.querySelector<HTMLElement>('[data-autofocus], [autofocus]')
      ;(preferred ?? panelRef.value)?.focus({ preventScroll: true })
    } else {
      release()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => release(false))
</script>

<template>
  <!-- 不使用 Teleport：弹窗固定在 .app-viewport 内，桌面机型预览与真机全屏都不溢出。 -->
  <Transition name="modal">
    <div v-if="open" class="modal-root" role="presentation">
      <div class="modal-backdrop" aria-hidden="true" @click="onBackdropClick" />
      <section
        ref="panelRef"
        class="modal-panel"
        :class="[`modal-panel--${size}`, variant ? `modal-panel--${variant}` : '']"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="bare ? undefined : titleId"
        :aria-label="bare ? title || '弹窗' : undefined"
        tabindex="-1"
      >
        <header v-if="!bare" class="modal-head">
          <div class="modal-heading">
            <h2 :id="titleId" class="modal-title">{{ title }}</h2>
            <p v-if="subtitle" class="modal-subtitle">{{ subtitle }}</p>
          </div>
          <button
            v-if="dismissible"
            type="button"
            class="modal-close"
            aria-label="关闭弹窗"
            @click="requestClose"
          >
            <X :size="18" :stroke-width="1.75" aria-hidden="true" />
          </button>
        </header>
        <div class="modal-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="modal-footer">
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Transition>
</template>
