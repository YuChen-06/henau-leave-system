import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import 'layui/dist/css/layui.css'
import './styles/base.css'
import './styles/classic-upstream.css'
import './styles/classic-overrides.css'
import './styles/classic-pages.css'
import './styles/classic-light.css'

createApp(App).use(createPinia()).use(router).mount('#app')
