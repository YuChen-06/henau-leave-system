<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import {
  HOURS,
  MINUTES,
  WEEKDAYS,
  formatDateKey,
  getMonthMatrix,
  pad2,
  parseDateTime,
  shiftMonth,
  startOfDay,
} from '../../lib/datetime'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    modelValue: string
    minTime?: string
    placeholder?: string
    error?: string
    helper?: string
    disabled?: boolean
  }>(),
  { minTime: '', placeholder: '请选择日期与时间', error: '', helper: '', disabled: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: string]; close: [] }>()

const errorId = `dtp-error-${useId()}`
const sheetOpen = ref(false)
const localMode = ref(false)
const triggerRef = ref<HTMLInputElement | null>(null)
const popupStyle = ref<Record<string, string>>({})
const viewYear = ref(new Date().getFullYear())
const viewMonth = ref(new Date().getMonth())
const selectedDateKey = ref(formatDateKey(new Date()))
const selectedHour = ref<number | null>(null)
const selectedMinute = ref<number | null>(null)

const minInstant = computed(() => (props.minTime ? parseDateTime(props.minTime) : null))
const minKey = computed(() => (props.minTime ? props.minTime.slice(0, 10) : ''))
const minHour = computed(() => minInstant.value?.getHours() ?? 0)
const minMinute = computed(() => minInstant.value?.getMinutes() ?? 0)

const cells = computed(() => getMonthMatrix(viewYear.value, viewMonth.value))
const monthLabel = computed(() => `${viewYear.value}年${viewMonth.value + 1}月`)

const canConfirm = computed(() => {
  if (!selectedDateKey.value || selectedHour.value === null || selectedMinute.value === null) return false
  const candidate = `${selectedDateKey.value} ${pad2(selectedHour.value)}:${pad2(selectedMinute.value)}`
  const parsed = parseDateTime(candidate)
  if (!parsed || !MINUTES.includes(selectedMinute.value)) return false
  if (minInstant.value && parsed.getTime() < minInstant.value.getTime()) return false
  return true
})

function isDayDisabled(key: string): boolean {
  if (!minInstant.value) return false
  const date = parseDateTime(`${key} 00:00`)
  if (!date) return true
  return startOfDay(date).getTime() < startOfDay(minInstant.value).getTime()
}

function isCellSelected(key: string): boolean {
  return key === selectedDateKey.value
}

function isHourDisabled(hour: number): boolean {
  if (!minInstant.value || selectedDateKey.value !== minKey.value) return false
  return hour < minHour.value
}

function isMinuteDisabled(minute: number): boolean {
  if (!minInstant.value || selectedDateKey.value !== minKey.value) return false
  const effectiveHour = selectedHour.value
  if (effectiveHour === null) return minute < minMinute.value
  if (effectiveHour !== minHour.value) return false
  return minute < minMinute.value
}

function clampSelection(): void {
  if (!minInstant.value || selectedDateKey.value !== minKey.value) return
  if (selectedHour.value !== null && selectedHour.value < minHour.value) {
    selectedHour.value = null
    selectedMinute.value = null
    return
  }
  if (selectedHour.value === minHour.value && selectedMinute.value !== null && selectedMinute.value < minMinute.value) {
    selectedMinute.value = null
  }
}

function stepMonth(delta: number): void {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta)
  viewYear.value = next.year
  viewMonth.value = next.month
}

function selectDay(key: string): void {
  if (isDayDisabled(key)) return
  selectedDateKey.value = key
  clampSelection()
}

function selectHour(hour: number): void {
  if (isHourDisabled(hour)) return
  selectedHour.value = hour
  if (selectedMinute.value !== null && isMinuteDisabled(selectedMinute.value)) selectedMinute.value = null
}

function selectMinute(minute: number): void {
  if (isMinuteDisabled(minute)) return
  selectedMinute.value = minute
}

function syncFromValue(): void {
  const min = minInstant.value
  const parsed = props.modelValue ? parseDateTime(props.modelValue) : null
  if (parsed && (!min || parsed.getTime() >= min.getTime())) {
    viewYear.value = parsed.getFullYear()
    viewMonth.value = parsed.getMonth()
    selectedDateKey.value = formatDateKey(parsed)
    selectedHour.value = parsed.getHours()
    selectedMinute.value = MINUTES.includes(parsed.getMinutes()) ? parsed.getMinutes() : null
    return
  }
  if (min) {
    // 空值或早于下限的值：先定位到最早可选时刻，仍需用户点“确定”。
    viewYear.value = min.getFullYear()
    viewMonth.value = min.getMonth()
    selectedDateKey.value = formatDateKey(min)
    selectedHour.value = min.getHours()
    selectedMinute.value = min.getMinutes()
    return
  }
  const today = new Date()
  viewYear.value = today.getFullYear()
  viewMonth.value = today.getMonth()
  selectedDateKey.value = formatDateKey(today)
  selectedHour.value = null
  selectedMinute.value = null
}

function onPickerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && sheetOpen.value) {
    event.preventDefault()
    closePicker()
  }
}

function computePopupStyle(): Record<string, string> {
  const trigger = triggerRef.value
  const viewport = trigger?.closest('.app-viewport')
  if (!trigger) return { left: '8px', top: '8px' }
  const width = 318
  const height = 336
  const t = trigger.getBoundingClientRect()
  if (!viewport) {
    // 桌面侧栏（不在手机预览内）：以窗口坐标 fixed 定位，向上翻转避免超出屏幕。
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, t.left))
    let top = t.bottom + 6
    if (top + height > window.innerHeight - 8) top = Math.max(8, t.top - height - 6)
    return { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }
  }
  const v = viewport.getBoundingClientRect()
  // 浮层相对其定位祖先（.app-main → .leave-page）定位，需以实际承载层为坐标原点
  const host = trigger.closest('.leave-page') ?? trigger.closest('.app-main') ?? viewport
  const h = host.getBoundingClientRect()
  const left = Math.max(4, Math.min(v.width - width - 4, t.right - h.left - width))
  let top = t.bottom - h.top + 6
  if (top + height > v.height - 4) top = Math.max(4, t.top - h.top - height - 6)
  return { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }
}
function scrollSelectedIntoView(): void {
  window.requestAnimationFrame(() => {
    const lists = document.querySelectorAll<HTMLElement>('.laydate-overlay .dtp-options')
    lists.forEach((list) => {
      const active = list.querySelector<HTMLElement>('.dtp-option.is-selected')
      if (active) list.scrollTop = Math.max(0, active.offsetTop - (list.clientHeight - active.offsetHeight) / 2)
    })
  })
}

function openPicker(): void {
  if (props.disabled) return
  localMode.value = !triggerRef.value?.closest('.app-viewport')
  syncFromValue()
  popupStyle.value = computePopupStyle()
  sheetOpen.value = true
  window.addEventListener('keydown', onPickerKeydown)
  void nextTick(scrollSelectedIntoView)
}

function closePicker(): void {
  if (!sheetOpen.value) return
  sheetOpen.value = false
  window.removeEventListener('keydown', onPickerKeydown)
  emit('close')
}

function confirmSelection(): void {
  if (!canConfirm.value || selectedHour.value === null || selectedMinute.value === null) return
  const value = `${selectedDateKey.value} ${pad2(selectedHour.value)}:${pad2(selectedMinute.value)}`
  emit('update:modelValue', value)
  sheetOpen.value = false
  window.removeEventListener('keydown', onPickerKeydown)
  emit('close')
}

watch(
  () => props.open,
  (open) => {
    if (open) openPicker()
    else {
      sheetOpen.value = false
      window.removeEventListener('keydown', onPickerKeydown)
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('keydown', onPickerKeydown))
</script>

<template>
  <div class="datetime-field">
    <input
      ref="triggerRef"
      v-bind="$attrs"
      type="text"
      class="layui-input date datetime-input"
      :class="{ 'is-invalid': Boolean(error), 'is-placeholder': !modelValue }"
      :value="modelValue"
      :placeholder="placeholder"
      readonly
      :disabled="disabled"
      aria-haspopup="dialog"
      :aria-expanded="sheetOpen"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? errorId : undefined"
      @click="openPicker"
      @keydown.enter.prevent="openPicker"
      @keydown.space.prevent="openPicker"
    />
    <p v-if="error" :id="errorId" class="leave-field-error" role="alert">{{ error }}</p>

    <div v-if="sheetOpen" class="laydate-overlay" :class="{ 'is-local': localMode }" data-testid="laydate-popup" @click.self="closePicker">
      <section class="layui-laydate laydate-dtp" role="dialog" aria-modal="true" :aria-label="title" :style="popupStyle">
        <div class="laydate-dtp-body">
          <div class="laydate-dtp-content">
            <div class="laydate-dtp-cal" aria-label="选择日期">
              <div class="laydate-dtp-calhead">
                <button type="button" class="dtp-nav" aria-label="上个月" @click="stepMonth(-1)">‹</button>
                <strong class="dtp-month" aria-live="polite">{{ viewYear }}年{{ viewMonth + 1 }}月</strong>
                <button type="button" class="dtp-nav" aria-label="下个月" @click="stepMonth(1)">›</button>
              </div>
              <div class="laydate-dtp-weekdays" aria-hidden="true">
                <span v-for="day in WEEKDAYS" :key="day">{{ day }}</span>
              </div>
              <div class="laydate-dtp-grid" role="group" :aria-label="`${viewYear}年${viewMonth + 1}月 日期`">
                <button
                  v-for="cell in cells"
                  :key="cell.key"
                  type="button"
                  class="dtp-day"
                  :class="{
                    'is-outside': !cell.inMonth,
                    'is-selected': isCellSelected(cell.key),
                    'is-today': cell.key === formatDateKey(new Date()),
                    'laydate-disabled': isDayDisabled(cell.key),
                  }"
                  :disabled="isDayDisabled(cell.key)"
                  :aria-label="cell.key"
                  :aria-pressed="isCellSelected(cell.key)"
                  @click="selectDay(cell.key)"
                >
                  {{ cell.day }}
                </button>
              </div>
            </div>
            <div class="laydate-dtp-time" aria-label="选择时间">
              <div class="dtp-time-col" role="group" aria-label="小时">
                <div class="dtp-col-label">时</div>
                <div class="dtp-options dtp-options--hours">
                  <button
                    v-for="hour in HOURS"
                    :key="hour"
                    type="button"
                    class="dtp-option"
                    :class="{ 'is-selected': selectedHour === hour }"
                    :disabled="isHourDisabled(hour)"
                    :aria-label="`${pad2(hour)} 时`"
                    :aria-pressed="selectedHour === hour"
                    @click="selectHour(hour)"
                  >
                    {{ pad2(hour) }}
                  </button>
                </div>
              </div>
              <div class="dtp-time-col" role="group" aria-label="分钟">
                <div class="dtp-col-label">分</div>
                <div class="dtp-options dtp-options--minutes">
                  <button
                    v-for="minute in MINUTES"
                    :key="minute"
                    type="button"
                    class="dtp-option"
                    :class="{ 'is-selected': selectedMinute === minute }"
                    :disabled="isMinuteDisabled(minute)"
                    :aria-label="`${pad2(minute)} 分`"
                    :aria-pressed="selectedMinute === minute"
                    @click="selectMinute(minute)"
                  >
                    {{ pad2(minute) }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="laydate-dtp-footer">
          <button type="button" class="laydate-dtp-btn" @click="closePicker">取消</button>
          <button type="button" class="laydate-dtp-btn laydate-dtp-btn--ok" :disabled="!canConfirm" data-testid="laydate-confirm" @click="confirmSelection">确定</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.datetime-field {
  min-width: 0;
}
.datetime-input {
  display: block;
  width: 100%;
  cursor: pointer;
  text-overflow: ellipsis;
}
.datetime-input.is-invalid {
  box-shadow: inset 0 0 0 1px #d00000;
}
.datetime-input:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}
.datetime-field .leave-field-error {
  margin: 4px 0 0;
  padding: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #e06a5a;
}
.laydate-overlay {
  position: absolute;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 0;
  overflow: hidden;
  background: transparent;
}
.laydate-overlay.is-local {
  position: fixed;
  z-index: 300;
  overflow: visible;
}
.laydate-dtp {
  position: absolute;
  width: 318px;
  max-width: calc(100% - 8px);
  margin: 0;
  padding: 0;
  border: 1px solid #101112;
  border-radius: 2px;
  background: #2d3132;
  color: #d2d2d2;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
  font-size: 14px;
  line-height: 1.5;
}
.laydate-dtp-body {
  padding: 4px 0 2px;
}
.laydate-dtp-content {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
}
.laydate-dtp-cal {
  flex: 1 1 auto;
  width: 218px;
  min-width: 0;
  padding: 0 5px;
}
.laydate-dtp-calhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  color: #d2d2d2;
}
.dtp-month {
  font-size: 14px;
  font-weight: 400;
}
.dtp-nav {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #d2d2d2;
  font-size: 20px;
  line-height: 26px;
  cursor: pointer;
}
.dtp-nav:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}
.laydate-dtp-weekdays,
.laydate-dtp-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}
.laydate-dtp-weekdays span {
  height: 26px;
  color: #999;
  font-size: 12px;
  line-height: 26px;
  text-align: center;
}
.dtp-day {
  height: 26px;
  margin: 1px 0;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #d2d2d2;
  font-size: 12px;
  line-height: 26px;
  text-align: center;
  cursor: pointer;
}
.dtp-day:hover:not(:disabled) {
  background: #009688;
  color: #fff;
}
.dtp-day.is-outside {
  color: #666;
}
.dtp-day.is-selected {
  background: #009688;
  color: #fff;
}
.dtp-day.is-today {
  color: #ffb800;
}
.dtp-day.is-selected.is-today {
  color: #fff;
}
.dtp-day:disabled,
.laydate-disabled {
  color: #666 !important;
  cursor: not-allowed !important;
}
.laydate-dtp-time {
  flex: 0 0 92px;
  width: 92px;
  border-left: 1px solid #3d4142;
  padding: 0 4px 2px;
}
.dtp-time-col {
  display: flex;
  align-items: flex-start;
  gap: 0;
}
.dtp-options {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  height: 188px;
  overflow-y: auto;
  scrollbar-width: none;
}
.dtp-options::-webkit-scrollbar {
  display: none;
}
.dtp-col-label {
  flex: 0 0 22px;
  height: 26px;
  color: #999;
  font-size: 12px;
  line-height: 26px;
  text-align: center;
}
.dtp-time-col + .dtp-time-col {
  border-top: 1px solid #3d4142;
  margin-top: 2px;
}
.dtp-time-col + .dtp-time-col .dtp-options {
  height: 84px;
}
.dtp-option {
  flex: 0 0 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #d2d2d2;
  font-size: 12px;
  line-height: 26px;
  text-align: center;
  cursor: pointer;
}
.dtp-option:hover:not(:disabled) {
  background: #009688;
  color: #fff;
}
.dtp-option.is-selected {
  background: #009688;
  color: #fff;
}
.dtp-option:disabled {
  color: #666;
  cursor: not-allowed;
}
.laydate-dtp-footer {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding: 6px 8px 8px;
  border-top: 1px solid #3d4142;
}
.laydate-dtp-btn {
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 2px;
  background: rgb(56, 61, 63);
  color: #d2d2d2;
  font-size: 12px;
  line-height: 28px;
  cursor: pointer;
}
.laydate-dtp-btn--ok {
  background: #009688;
  color: #fff;
}
.laydate-dtp-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
