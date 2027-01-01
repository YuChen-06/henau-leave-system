<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Download, MonitorCog, Moon, Pencil, Sun, X } from 'lucide-vue-next'
import WorkbenchContentPanel from './workbench/WorkbenchContentPanel.vue'
import WorkbenchExportPanel from './workbench/WorkbenchExportPanel.vue'
import { useLeaveStore } from '../stores/leave'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

type DrawerTab = 'content' | 'export'
const store = useLeaveStore()
const activeTab = ref<DrawerTab>('content')
const panelRef = ref<HTMLElement | null>(null)
const closeRef = ref<HTMLButtonElement | null>(null)
let previousOverflow = ''
let previousActive: HTMLElement | null = null

function focusableElements(): HTMLElement[] {
  if (!panelRef.value) return []
  return Array.from(
    panelRef.value.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.getClientRects().length > 0)
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return
  const items = focusableElements()
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function onBeforeExport(): void {
  emit('close')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previousActive = document.activeElement instanceof HTMLElement ? document.activeElement : null
      previousOverflow = document.documentElement.style.overflow
      document.documentElement.style.overflow = 'hidden'
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', onKeydown)
      await nextTick()
      closeRef.value?.focus()
    } else {
      document.documentElement.style.overflow = previousOverflow
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeydown)
      previousActive?.focus?.()
      previousActive = null
    }
  },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = previousOverflow
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="med">
      <div v-if="open" class="med-backdrop" data-testid="mobile-editor-backdrop" @click.self="emit('close')">
        <aside
          ref="panelRef"
          class="med-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="med-title"
          data-testid="mobile-editor-drawer"
        >
          <header class="med-head">
            <div class="med-title-wrap">
              <h2 id="med-title" class="med-title">编辑与导出</h2>
              <p class="med-sub">修改后手机页面即时同步，仅保存在当前浏览器</p>
            </div>
            <button ref="closeRef" type="button" class="med-close" aria-label="关闭编辑面板" data-testid="mobile-editor-close" @click="emit('close')">
              <X :size="18" />
            </button>
          </header>

          <div class="med-tools">
            <div class="med-tabs" role="tablist" aria-label="编辑功能">
              <button
                type="button"
                role="tab"
                class="med-tab"
                :class="{ 'is-active': activeTab === 'content' }"
                :aria-selected="activeTab === 'content'"
                data-testid="mobile-editor-tab-content"
                @click="activeTab = 'content'"
              >
                <Pencil :size="14" /><span>内容编辑</span>
              </button>
              <button
                type="button"
                role="tab"
                class="med-tab"
                :class="{ 'is-active': activeTab === 'export' }"
                :aria-selected="activeTab === 'export'"
                data-testid="mobile-editor-tab-export"
                @click="activeTab = 'export'"
              >
                <Download :size="14" /><span>截图导出</span>
              </button>
            </div>
            <div class="med-theme" role="group" aria-label="界面主题" data-testid="mobile-editor-theme">
              <button type="button" class="med-theme-btn" :class="{ 'is-active': store.state.theme === 'dark' }" :aria-pressed="store.state.theme === 'dark'" data-testid="mobile-theme-dark" @click="store.setTheme('dark')"><Moon :size="13" /><span>暗黑</span></button>
              <button type="button" class="med-theme-btn" :class="{ 'is-active': store.state.theme === 'light' }" :aria-pressed="store.state.theme === 'light'" data-testid="mobile-theme-light" @click="store.setTheme('light')"><Sun :size="13" /><span>明亮</span></button>
              <button type="button" class="med-theme-btn" :class="{ 'is-active': store.state.theme === 'auto' }" :aria-pressed="store.state.theme === 'auto'" data-testid="mobile-theme-auto" @click="store.setTheme('auto')"><MonitorCog :size="13" /><span>自动</span></button>
            </div>
          </div>

          <div class="med-body">
            <div v-show="activeTab === 'content'" data-testid="mobile-editor-pane-content">
              <WorkbenchContentPanel />
            </div>
            <div v-show="activeTab === 'export'" data-testid="mobile-editor-pane-export">
              <WorkbenchExportPanel :before-export="onBeforeExport" />
            </div>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.med-backdrop {
  position: fixed;
  inset: 0;
  z-index: 950;
  display: flex;
  justify-content: flex-end;
  background: rgba(17, 19, 20, 0.58);
  overscroll-behavior: contain;
}
.med-panel {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: min(400px, 100vw);
  height: 100dvh;
  min-width: 0;
  border-left: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  box-shadow: -12px 0 36px rgba(0, 0, 0, 0.28);
  font-family: var(--font-sans);
  overflow: hidden;
}
.med-panel, .med-panel :deep(*), .med-panel :deep(*::before), .med-panel :deep(*::after) { box-sizing: border-box; }
.med-head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 16px 12px;
  border-bottom: 1px solid var(--border);
}
.med-title-wrap { min-width: 0; }
.med-title {
  margin: 0;
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}
.med-sub {
  margin: 3px 0 0;
  color: var(--text-faint);
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.med-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  color: var(--text-muted);
  cursor: pointer;
}
.med-close:hover { background: var(--surface-hover); color: var(--text); }
.med-close:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }

.med-tools {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.med-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.med-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  color: var(--text-muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.med-tab.is-active {
  border-color: var(--primary-border);
  background: var(--primary-soft);
  color: var(--text);
  font-weight: 600;
}
.med-theme {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}
.med-theme-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 30px;
  padding: 4px 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.med-theme-btn:hover { background: var(--surface-hover); }
.med-theme-btn.is-active {
  border-color: var(--border);
  background: var(--surface-3);
  color: var(--text);
  font-weight: 600;
}
.med-tab:focus-visible,
.med-theme-btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }

.med-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 12px 14px calc(20px + env(safe-area-inset-bottom, 0px));
  background: var(--bg);
  -webkit-overflow-scrolling: touch;
}
.med-body > div { min-width: 0; max-width: 100%; }

.med-enter-active,
.med-leave-active { transition: opacity 0.18s ease; }
.med-enter-active .med-panel,
.med-leave-active .med-panel { transition: transform 0.22s cubic-bezier(0.22, 0.8, 0.3, 1); }
.med-enter-from,
.med-leave-to { opacity: 0; }
.med-enter-from .med-panel,
.med-leave-to .med-panel { transform: translateX(100%); }

@media (prefers-reduced-motion: reduce) {
  .med-enter-active,
  .med-leave-active,
  .med-enter-active .med-panel,
  .med-leave-active .med-panel { transition: none; }
}
</style>
