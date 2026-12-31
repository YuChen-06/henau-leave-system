<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

export interface LayuiSelectOption {
  value: string
  label: string
}

const props = withDefaults(
  defineProps<{
    modelValue: string
    options: LayuiSelectOption[]
    placeholder?: string
    disabled?: boolean
    invalid?: boolean
    ariaLabel?: string
    testid?: string
    /** 允许直接在原版输入框里输入自定义文本（下拉仍保持 Layui 外观）。 */
    allowCustom?: boolean
  }>(),
  { placeholder: '请选择', disabled: false, invalid: false, ariaLabel: '请选择', testid: undefined, allowCustom: false },
)
const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
  custom: [value: string]
}>()

const root = ref<HTMLElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const query = ref<string | null>(null)
const selected = computed(() => props.options.find((option) => option.value === props.modelValue) ?? null)
const displayLabel = computed(() => selected.value?.label ?? '')
const inputValue = computed(() => (props.allowCustom && query.value !== null ? query.value : displayLabel.value))
const filteredOptions = computed(() => {
  if (!props.allowCustom || query.value === null) return props.options
  const needle = query.value.trim().toLowerCase()
  if (!needle) return props.options
  return props.options.filter((option) => option.label.toLowerCase().includes(needle))
})

function toggle(): void {
  if (props.disabled) return
  if (props.allowCustom) {
    open.value = true
    return
  }
  open.value = !open.value
  if (open.value) activeIndex.value = props.options.findIndex((option) => option.value === props.modelValue)
}
function close(resetQuery = true): void {
  open.value = false
  activeIndex.value = -1
  if (resetQuery) query.value = null
}
function choose(option: LayuiSelectOption): void {
  query.value = null
  if (option.value !== props.modelValue) {
    emit('update:modelValue', option.value)
    emit('change', option.value)
  }
  close()
}
function commitCustom(): void {
  if (!props.allowCustom || query.value === null) return
  const value = query.value.trim()
  query.value = null
  open.value = false
  activeIndex.value = -1
  if (!value || value === displayLabel.value) return
  const exact = props.options.find((option) => option.label.trim() === value)
  if (exact) {
    if (exact.value !== props.modelValue) {
      emit('update:modelValue', exact.value)
      emit('change', exact.value)
    }
    return
  }
  emit('custom', value)
}
function onInput(event: Event): void {
  if (!props.allowCustom) return
  query.value = (event.target as HTMLInputElement).value
  open.value = true
  activeIndex.value = -1
}
function onFocus(): void {
  if (!props.allowCustom || props.disabled) return
  open.value = true
  activeIndex.value = -1
}
function onBlur(): void {
  if (props.allowCustom) commitCustom()
}
function onKeydown(event: KeyboardEvent): void {
  if (props.disabled) return
  const navKeys = ['ArrowDown', 'ArrowUp']
  if (props.allowCustom) {
    if (event.key === 'Escape') {
      query.value = null
      close()
      return
    }
    if (navKeys.includes(event.key)) {
      event.preventDefault()
      const list = filteredOptions.value
      if (!open.value) {
        open.value = true
        activeIndex.value = event.key === 'ArrowDown' ? 0 : list.length - 1
        return
      }
      if (!list.length) return
      if (event.key === 'ArrowDown') activeIndex.value = activeIndex.value < 0 ? 0 : Math.min(list.length - 1, activeIndex.value + 1)
      else activeIndex.value = activeIndex.value < 0 ? list.length - 1 : Math.max(0, activeIndex.value - 1)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (open.value && activeIndex.value >= 0 && filteredOptions.value[activeIndex.value]) {
        choose(filteredOptions.value[activeIndex.value])
      } else {
        open.value = true
        commitCustom()
      }
    }
    return
  }
  if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault()
    if (!open.value) {
      open.value = true
      activeIndex.value = Math.max(0, props.options.findIndex((option) => option.value === props.modelValue))
      return
    }
  }
  if (event.key === 'Escape') {
    close()
    return
  }
  if (!open.value) return
  if (event.key === 'ArrowDown') activeIndex.value = Math.min(props.options.length - 1, activeIndex.value + 1)
  if (event.key === 'ArrowUp') activeIndex.value = Math.max(0, activeIndex.value - 1)
  if (event.key === 'Enter' && props.options[activeIndex.value]) choose(props.options[activeIndex.value])
}
function onDocumentPointer(event: PointerEvent): void {
  if (root.value?.contains(event.target as Node)) return
  if (props.allowCustom && query.value !== null) commitCustom()
  else close()
}
onMounted(() => document.addEventListener('pointerdown', onDocumentPointer, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointer, true))
</script>

<template>
  <div ref="root" class="layui-form-select app-layui-select" :class="{ 'layui-form-selected': open, 'is-invalid': invalid, 'is-disabled': disabled }">
    <div class="layui-select-title">
      <input
        class="layui-input"
        :class="{ 'layui-unselect': !allowCustom }"
        type="text"
        :readonly="!allowCustom"
        :value="inputValue"
        :placeholder="placeholder"
        :aria-label="ariaLabel"
        :aria-expanded="open"
        aria-haspopup="listbox"
        :aria-autocomplete="allowCustom ? 'list' : undefined"
        role="combobox"
        :aria-invalid="invalid"
        :disabled="disabled"
        :data-testid="testid"
        @click="toggle"
        @input="onInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <i class="layui-edge" aria-hidden="true"></i>
    </div>
    <dl v-show="open" class="layui-anim layui-anim-upbit" role="listbox" :aria-label="ariaLabel">
      <template v-if="filteredOptions.length">
        <dd
          v-for="(option, index) in filteredOptions"
          :key="option.value"
          :class="{ 'layui-this': option.value === modelValue && query === null, 'is-active': index === activeIndex }"
          role="option"
          :aria-selected="option.value === modelValue"
          :data-testid="testid ? `${testid}-option-${index}` : undefined"
          @mouseenter="activeIndex = index"
          @mousedown.prevent
          @click="choose(option)"
        >
          {{ option.label }}
        </dd>
      </template>
      <dd v-else class="layui-select-tips">{{ allowCustom ? (query ? '无匹配数据' : '请选择或直接输入') : '暂无可选项' }}</dd>
    </dl>
  </div>
</template>
