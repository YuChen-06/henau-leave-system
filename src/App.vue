<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from './components/AppHeader.vue'
import DeviceWorkbench from './components/DeviceWorkbench.vue'
import MobileEditDrawer from './components/MobileEditDrawer.vue'
import ImageSaveSheet from './components/ImageSaveSheet.vue'
import ToastHost from './components/ui/ToastHost.vue'
import { computeAutoFullscreen } from './lib/viewport'
import { useLeaveStore } from './stores/leave'
import type { ResolvedTheme } from './types/leave'

const store = useLeaveStore()
const route = useRoute()
const mainRef = ref<HTMLElement | null>(null)
const drawerOpen = ref(false)

function onProfileClick(): void {
  if (computeAutoFullscreen()) drawerOpen.value = true
}

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(darkQuery.matches)

function resolvedTheme(): ResolvedTheme {
  if (store.state.theme === 'light' || store.state.theme === 'dark') return store.state.theme
  return systemDark.value ? 'dark' : 'light'
}

function applyTheme(): void {
  const theme = resolvedTheme()
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

function onSystemThemeChange(event: MediaQueryListEvent): void {
  systemDark.value = event.matches
}

watch([() => store.state.theme, systemDark], applyTheme, { immediate: true })

watch(
  () => route.fullPath,
  () => {
    void nextTick(() => {
      mainRef.value?.scrollTo({ top: 0 })
    })
  },
)

onMounted(() => {
  document.documentElement.lang = 'zh-CN'
  darkQuery.addEventListener('change', onSystemThemeChange)
})

onBeforeUnmount(() => {
  darkQuery.removeEventListener('change', onSystemThemeChange)
})
</script>

<template>
  <DeviceWorkbench>
    <div class="app-viewport" data-testid="app-viewport">
      <AppHeader v-if="!route.meta.hideHeader" @profile-click="onProfileClick" />
      <main ref="mainRef" class="app-main" id="main-content" tabindex="-1">
        <RouterView v-slot="{ Component, route: currentRoute }">
          <component :is="Component" :key="currentRoute.path" />
        </RouterView>
      </main>
      <ToastHost scope="preview" />
    </div>
  </DeviceWorkbench>
  <MobileEditDrawer :open="drawerOpen" @close="drawerOpen = false" />
  <ImageSaveSheet />
  <ToastHost scope="workbench" />
</template>
