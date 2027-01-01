import { ref } from 'vue'

/** 截图默认 2× 高清；低频切换入口收在侧栏「高级选项」。 */
export const exportRatio = ref(2)
/** 默认按当前手机屏幕视口导出（遵循滚动位置）；整页长图仅作为高级选项。 */
export const exportFullPage = ref(false)
