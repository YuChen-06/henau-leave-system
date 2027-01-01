<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useLeaveStore } from '../stores/leave'
import { usePreferencesStore } from '../stores/preferences'
import { avatarInitial } from '../lib/avatar'

const store = useLeaveStore()
const preferences = usePreferencesStore()
const route = useRoute()
const emit = defineEmits<{ profileClick: [] }>()

const isApply = computed(() => route.path.startsWith('/apply'))
const isRecords = computed(() => route.path.startsWith('/records'))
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
</script>

<template>
  <header class="classic-header">
    <ul class="layui-nav app-classic-nav" data-testid="app-header">
      <li class="layui-nav-item" :class="{ 'layui-this': isApply }">
        <RouterLink to="/apply" data-testid="nav-apply">请假</RouterLink>
      </li>
      <li class="layui-nav-item" :class="{ 'layui-this': isRecords }">
        <RouterLink to="/records" data-testid="nav-records">销假<span v-if="preferences.showRecordsDot" class="layui-badge-dot" data-testid="nav-records-dot"></span></RouterLink>
      </li>
      <li class="layui-nav-item float_right nav-account">
        <a href="javascript:;" class="nav-avatar-trigger" :aria-label="`当前用户：${store.state.account.displayName}`" data-testid="header-profile" @click.prevent="emit('profileClick')">
          <span class="layui-nav-img nav-avatar" :style="avatarStyle" aria-hidden="true">{{ avatarText }}</span>
          <span class="layui-nav-more" aria-hidden="true"></span>
        </a>
      </li>
    </ul>
  </header>
</template>
