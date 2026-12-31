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
  }>(),
  { placeholder: '请选择', disabled: false, invalid: false, ariaLabel: '请选择', testid: undefined },
)
const emit = defineEmits<{ 'update:modelValue': [value: string]; change: [value: string] }>()

const root = ref<HTMLElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const selected = computed(() => props.options.find((option) => option.value === props.modelValue) ?? null)
const displayLabel = computed(() => selected.value?.label ?? '')

function toggle(): void {
  if (props.disabled) return
  open.value = !open.value
  if (open.value) activeIndex.value = props.options.findIndex((option) => option.value === props.modelValue)
}
function close(): void {
  open.value = false
}
function choose(option: LayuiSelectOption): void {
  if (option.value !== props.modelValue) {
    emit('update:modelValue', option.value)
    emit('change', option.value)
  }
  close()
}
function onKeydown(event: KeyboardEvent): void {
  if (props.disabled) return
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
  if (!root.value?.contains(event.target as Node)) close()
}
onMounted(() => document.addEventListener('pointerdown', onDocumentPointer, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointer, true))
</script>

<template>
  <div ref="root" class="layui-form-select app-layui-select" :class="{ 'layui-form-selected': open, 'is-invalid': invalid, 'is-disabled': disabled }">
    <div class="layui-select-title">
      <input
        class="layui-input layui-unselect"
        type="text"
        readonly
        :value="displayLabel"
        :placeholder="placeholder"
        :aria-label="ariaLabel"
        :aria-expanded="open"
        aria-haspopup="listbox"
        role="combobox"
        :aria-invalid="invalid"
        :disabled="disabled"
        :data-testid="testid"
        @click="toggle"
        @keydown="onKeydown"
      />
      <i class="layui-edge" aria-hidden="true"></i>
    </div>
    <dl v-show="open" class="layui-anim layui-anim-upbit" role="listbox" :aria-label="ariaLabel">
      <template v-if="options.length">
        <dd
          v-for="(option, index) in options"
          :key="option.value"
          :class="{ 'layui-this': option.value === modelValue, 'is-active': index === activeIndex }"
          role="option"
          :aria-selected="option.value === modelValue"
          :data-testid="testid ? `${testid}-option-${index}` : undefined"
          @mouseenter="activeIndex = index"
          @click="choose(option)"
        >
          {{ option.label }}
        </dd>
      </template>
      <dd v-else class="layui-select-tips">暂无可选项</dd>
    </dl>
  </div>
</template>
