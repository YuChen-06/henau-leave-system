import { readonly, ref, type Ref } from 'vue'

export interface ImageSaveSheetState {
  url: string
  fileName: string
  mime: string
}

const sheet = ref<ImageSaveSheetState | null>(null)

export function openImageSaveSheet(state: ImageSaveSheetState): void {
  if (sheet.value && sheet.value.url !== state.url) URL.revokeObjectURL(sheet.value.url)
  sheet.value = state
}

export function closeImageSaveSheet(): void {
  if (!sheet.value) return
  URL.revokeObjectURL(sheet.value.url)
  sheet.value = null
}

export function useImageSaveSheet(): { sheet: Readonly<Ref<ImageSaveSheetState | null>> } {
  return { sheet: readonly(sheet) }
}
