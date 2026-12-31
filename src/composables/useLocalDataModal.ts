import { ref } from 'vue'

const open = ref(false)

/** 全局唯一的“本地数据与配置”弹窗状态，供顶部栏与账户页共同唤起。 */
export function useLocalDataModal() {
  return {
    isOpen: open,
    openLocalDataModal: () => {
      open.value = true
    },
    closeLocalDataModal: () => {
      open.value = false
    },
  }
}
