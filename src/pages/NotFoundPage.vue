<script setup lang="ts">
import { useRouter } from 'vue-router'
import { RouterLink } from 'vue-router'
import AppIcon from '../components/ui/AppIcon.vue'

const router = useRouter()

function goBack(): void {
  router.back()
}
</script>

<template>
  <div class="notfound-page" data-testid="notfound-page">
    <div class="nf-art" aria-hidden="true">
      <span class="nf-code">404</span>
      <span class="nf-mark"><AppIcon name="search" :size="28" /></span>
    </div>
    <p class="nf-eyebrow">PAGE NOT FOUND</p>
    <h1 class="nf-title">这个页面走丢了</h1>
    <p class="nf-desc">您访问的页面不存在或已被移动，请检查地址是否正确。</p>

    <div class="nf-actions">
      <RouterLink to="/apply" class="btn btn-primary btn-block" data-testid="notfound-home">
        <AppIcon name="pencil" :size="15" />返回请假申请
      </RouterLink>
      <button type="button" class="btn btn-ghost btn-block" data-testid="notfound-back" @click="goBack">
        <AppIcon name="arrow-left" :size="15" />返回上一页
      </button>
    </div>

    <nav class="nf-links" aria-label="常用页面">
      <RouterLink to="/records" class="nf-link"><AppIcon name="file" :size="15" />销假记录</RouterLink>
      <RouterLink to="/account" class="nf-link"><AppIcon name="user" :size="15" />账户设置</RouterLink>
    </nav>

    
  </div>
</template>

<style scoped>
.notfound-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100%;
  padding: 34px 20px 28px;
  text-align: center;
}
.nf-art {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 158px;
  height: 118px;
  margin-bottom: 14px;
  border: 1px solid var(--border);
  border-radius: 30px;
  background:
    radial-gradient(80% 90% at 20% 10%, var(--primary-soft) 0%, transparent 70%),
    var(--surface);
  box-shadow: var(--shadow-card);
}
.nf-code {
  color: var(--primary);
  font-family: var(--font-mono);
  font-size: 46px;
  font-weight: 800;
  letter-spacing: -0.06em;
  line-height: 1;
}
.nf-mark {
  position: absolute;
  right: -11px;
  bottom: -10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border: 4px solid var(--bg);
  border-radius: 18px;
  background: var(--surface-2);
  color: var(--text-muted);
  box-shadow: var(--shadow-sm);
}
.nf-eyebrow {
  margin: 4px 0 5px;
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.nf-title {
  margin: 0;
  color: var(--text);
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.35;
}
.nf-desc {
  max-width: 27em;
  margin: 8px 0 20px;
  color: var(--text-muted);
  font-size: 12.5px;
  line-height: 1.75;
}
.nf-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 280px;
}
.nf-actions .btn {
  min-height: 44px;
  text-decoration: none;
}
.nf-links {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
  max-width: 280px;
  margin-top: 14px;
}
.nf-link {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface);
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 650;
  text-decoration: none;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.nf-link:hover {
  border-color: var(--border-strong);
  background: var(--surface-2);
  color: var(--text);
}
.nf-link:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.nf-note {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: auto 0 0;
  padding-top: 24px;
  color: var(--text-faint);
  font-size: 10.5px;
  line-height: 1.5;
}
</style>
