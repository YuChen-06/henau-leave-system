<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Download, X } from 'lucide-vue-next'
import { closeImageSaveSheet, useImageSaveSheet } from '../composables/useImageSaveSheet'

const { sheet } = useImageSaveSheet()
const downloadRef = ref<HTMLAnchorElement | null>(null)
const downloaded = ref(false)
let previousFocus: HTMLElement | null = null

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeImageSaveSheet()
  }
}

watch(sheet, async (value) => {
  downloaded.value = false
  if (value) {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    window.addEventListener('keydown', onKeydown)
    await nextTick()
    downloadRef.value?.focus()
  } else {
    window.removeEventListener('keydown', onKeydown)
    previousFocus?.focus?.()
    previousFocus = null
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  closeImageSaveSheet()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="save-sheet">
      <div
        v-if="sheet"
        class="save-sheet-backdrop"
        data-testid="save-sheet-backdrop"
        @click.self="closeImageSaveSheet"
      >
        <section
          class="save-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-sheet-title"
          data-testid="image-save-sheet"
        >
          <header class="save-sheet-head">
            <h2 id="save-sheet-title">保存截图</h2>
            <button type="button" class="save-sheet-x" aria-label="关闭保存面板" @click="closeImageSaveSheet">
              <X :size="18" aria-hidden="true" />
            </button>
          </header>
          <p class="save-sheet-hint">点击「保存图片」保存到设备；若浏览器没有响应，请长按下方图片保存到相册。</p>
          <div class="save-sheet-preview">
            <img :src="sheet.url" :alt="sheet.fileName" />
          </div>
          <a
            ref="downloadRef"
            class="save-sheet-primary"
            :href="sheet.url"
            :download="sheet.fileName"
            data-testid="save-sheet-download"
            @click="downloaded = true"
          >
            <Download :size="16" aria-hidden="true" />
            保存图片
          </a>
          <p v-if="downloaded" class="save-sheet-tip" role="status">
            已触发保存。若没有弹出保存框，请长按上方图片保存。
          </p>
          <button type="button" class="save-sheet-secondary" data-testid="save-sheet-close" @click="closeImageSaveSheet">
            关闭
          </button>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.save-sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(8, 10, 12, 0.72);
  font-family: var(--font-sans);
}
.save-sheet {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(420px, 100%);
  max-height: calc(100dvh - 32px);
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
  overflow: auto;
}
.save-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.save-sheet-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
}
.save-sheet-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}
.save-sheet-x:hover { background: var(--surface-hover); color: var(--text); }
.save-sheet-hint {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.65;
}
.save-sheet-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 8px;
  border-radius: 6px;
  background: #17191b;
  overflow: hidden;
}
.save-sheet-preview img {
  display: block;
  max-width: 100%;
  max-height: min(54dvh, 520px);
  width: auto;
  height: auto;
  object-fit: contain;
}
.save-sheet-primary,
.save-sheet-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 42px;
  padding: 0 14px;
  border-radius: 6px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
.save-sheet-primary {
  border: 1px solid var(--primary);
  background: var(--primary);
  color: #fff;
}
.save-sheet-primary:hover { background: var(--primary-hover); }
.save-sheet-secondary {
  min-height: 36px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-muted);
  font-weight: 500;
}
.save-sheet-secondary:hover { background: var(--surface-hover); color: var(--text); }
.save-sheet-tip {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}
.save-sheet-enter-active,
.save-sheet-leave-active { transition: opacity 0.18s ease; }
.save-sheet-enter-from,
.save-sheet-leave-to { opacity: 0; }

@media (max-width: 480px) {
  .save-sheet-backdrop { align-items: flex-end; padding: 10px; }
  .save-sheet { border-radius: 12px; padding: 14px; }
  .save-sheet-preview img { max-height: 46dvh; }
}
@media (prefers-reduced-motion: reduce) {
  .save-sheet-enter-active,
  .save-sheet-leave-active { transition: none; }
}
</style>
