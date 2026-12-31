<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useLeaveStore } from '../stores/leave'
import { avatarInitial } from '../lib/avatar'

const store = useLeaveStore()
const route = useRoute()
const open = ref(false)
const menuRef = ref<HTMLElement | null>(null)

const isApply = computed(() => route.path.startsWith('/apply'))
const isRecords = computed(() => route.path.startsWith('/records'))
const isAccount = computed(() => route.path.startsWith('/account'))
const avatarStyle = computed(() => {
  const avatar = store.state.avatar
  if (avatar.dataUrl) {
    return {
      backgroundImage: `url("${avatar.dataUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    }
  }
  return { background: `hsl(${avatar.hue} 38% 46%)` }
})
const avatarText = computed(() =>
  store.state.avatar.dataUrl ? '' : avatarInitial(store.state.account.displayName),
)

function onDocumentPointer(event: PointerEvent): void {
  if (!menuRef.value?.contains(event.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', onDocumentPointer, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointer, true))
</script>

<template>
  <header class="classic-header">
    <ul class="layui-nav app-classic-nav" data-testid="app-header">
      <li class="layui-nav-item" :class="{ 'layui-this': isApply }">
        <RouterLink to="/apply" data-testid="nav-apply">请假</RouterLink>
      </li>
      <li class="layui-nav-item" :class="{ 'layui-this': isRecords }">
        <RouterLink to="/records" data-testid="nav-records">销假<span class="layui-badge-dot"></span></RouterLink>
      </li>
      <li ref="menuRef" class="layui-nav-item float_right nav-account" :class="{ 'layui-this': isAccount }" lay-unselect>
        <a
          href="javascript:;"
          class="nav-avatar-trigger"
          role="button"
          aria-haspopup="menu"
          :aria-expanded="open"
          :aria-label="`账户菜单：${store.state.account.displayName}`"
          data-testid="header-profile"
          @click.stop="open = !open"
        >
          <span class="layui-nav-img nav-avatar" :style="avatarStyle" aria-hidden="true">{{ avatarText }}</span>
          <span class="layui-nav-more" :class="{ 'layui-nav-mored': open }" aria-hidden="true"></span>
        </a>
        <dl class="layui-nav-child nav-account-menu" :class="{ 'is-open': open }" role="menu">
          <dd role="none"><RouterLink to="/account" role="menuitem" data-testid="nav-account" @click="open = false">账户设置</RouterLink></dd>
          <dd role="none"><RouterLink to="/bind" role="menuitem" data-testid="nav-bind" @click="open = false">更改绑定</RouterLink></dd>
        </dl>
      </li>
    </ul>
  </header>
</template>
