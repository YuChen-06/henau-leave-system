<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLeaveStore } from '../stores/leave'
import { useToast } from '../composables/useToast'

type BindField = 'displayName' | 'studentNumber' | 'idCard' | 'phone'

const store = useLeaveStore()
const router = useRouter()
const { pushPreviewToast } = useToast()

const form = reactive({
  displayName: store.state.account.displayName,
  studentNumber: store.state.account.studentNumber,
  idCard: '',
  phone: store.state.account.phone,
})
const errors = ref<Partial<Record<BindField, string>>>({})
const submitting = ref(false)
const formRef = ref<HTMLFormElement | null>(null)

function clearError(field: BindField): void {
  if (!errors.value[field]) return
  errors.value = { ...errors.value, [field]: undefined }
}

function validate(): boolean {
  const next: Partial<Record<BindField, string>> = {}
  const name = form.displayName.trim()
  const studentNumber = form.studentNumber.trim()
  const idCard = form.idCard.trim()
  const phone = form.phone.trim()

  if (!name) next.displayName = '请填写姓名。'
  else if (Array.from(name).length > 30) next.displayName = '姓名长度不能超过 30 个字符。'

  if (!studentNumber) next.studentNumber = '请填写学号。'
  else if (!/^[A-Za-z0-9-]{4,24}$/.test(studentNumber)) next.studentNumber = '学号应为 4–24 位数字或字母，可包含短横线。'

  if (idCard && !/^(\d{15}|\d{17}[\dXx])$/.test(idCard)) next.idCard = '请输入正确的身份证号（15 位或 18 位，末位可为 X）。'

  if (!phone) next.phone = '请填写手机号。'
  else if (!/^1[3-9]\d{9}$/.test(phone)) next.phone = '请输入 11 位大陆手机号，例如 13800000000。'

  errors.value = next
  return Object.keys(next).length === 0
}

async function submit(): Promise<void> {
  if (submitting.value) return
  if (!validate()) {
    pushPreviewToast('请检查标红的绑定信息。', 'error')
    await nextTick()
    formRef.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  submitting.value = true
  try {
    const name = form.displayName.trim()
    store.bindAccount({
      displayName: name,
      studentNumber: form.studentNumber.trim(),
      phone: form.phone.trim(),
    })
    form.displayName = name
    form.idCard = ''
    form.studentNumber = form.studentNumber.trim()
    form.phone = form.phone.trim()
    pushPreviewToast('账户绑定成功', 'success')
    await router.push('/account')
  } finally {
    submitting.value = false
  }
}

function resetForm(): void {
  form.displayName = ''
  form.studentNumber = ''
  form.idCard = ''
  form.phone = ''
  errors.value = {}
}
</script>

<template>
  <div class="bind-classic" data-testid="bind-page">
    <div class="layui-container">
      <blockquote v-if="store.state.registerNotice.trim()" class="layui-elem-quote bind-notice" data-testid="register-notice">{{ store.state.registerNotice }}</blockquote>

      <form ref="formRef" class="layui-form layui-form-pane bind-form" novalidate @submit.prevent="submit">
      <div class="layui-form-item">
        <label class="layui-form-label" for="user_number">工号/学号</label>
        <div class="layui-input-block">
          <input
            id="user_number"
            v-model="form.studentNumber"
            class="layui-input"
            :class="{ 'is-invalid': errors.studentNumber }"
            type="text"
            name="user_number"
            inputmode="numeric"
            maxlength="10"
            placeholder="您的6位工号或10位学号"
            autocomplete="off"
            aria-label="工号/学号"
            :aria-invalid="Boolean(errors.studentNumber)"
            :aria-describedby="errors.studentNumber ? 'bind-student-number-error' : undefined"
            data-testid="bind-student-number"
            @input="clearError('studentNumber')"
          />
        </div>
        <p v-if="errors.studentNumber" id="bind-student-number-error" class="leave-field-error" role="alert">{{ errors.studentNumber }}</p>
      </div>

      <div class="layui-form-item">
        <label class="layui-form-label" for="user_name">姓名</label>
        <div class="layui-input-block">
          <input
            id="user_name"
            v-model="form.displayName"
            class="layui-input"
            :class="{ 'is-invalid': errors.displayName }"
            type="text"
            name="user_name"
            maxlength="30"
            placeholder="您的姓名"
            autocomplete="off"
            :aria-invalid="Boolean(errors.displayName)"
            :aria-describedby="errors.displayName ? 'bind-name-error' : undefined"
            data-testid="bind-name"
            @input="clearError('displayName')"
          />
        </div>
        <p v-if="errors.displayName" id="bind-name-error" class="leave-field-error" role="alert">{{ errors.displayName }}</p>
      </div>

      <div class="layui-form-item">
        <label class="layui-form-label" for="user_idcard">身份证号</label>
        <div class="layui-input-block">
          <input
            id="user_idcard"
            v-model="form.idCard"
            class="layui-input"
            :class="{ 'is-invalid': errors.idCard }"
            type="text"
            name="user_idcard"
            maxlength="18"
            placeholder="您的身份证号"
            autocomplete="off"
            spellcheck="false"
            :aria-invalid="Boolean(errors.idCard)"
            :aria-describedby="errors.idCard ? 'bind-idcard-error' : undefined"
            data-testid="bind-idcard"
            @input="clearError('idCard')"
          />
        </div>
        <p v-if="errors.idCard" id="bind-idcard-error" class="leave-field-error" role="alert">{{ errors.idCard }}</p>
      </div>

      <div class="layui-form-item">
        <label class="layui-form-label" for="user_phone">手机号</label>
        <div class="layui-input-block">
          <input
            id="user_phone"
            v-model="form.phone"
            class="layui-input"
            :class="{ 'is-invalid': errors.phone }"
            type="tel"
            name="user_phone"
            inputmode="numeric"
            maxlength="11"
            placeholder="您的手机号"
            autocomplete="off"
            :aria-invalid="Boolean(errors.phone)"
            :aria-describedby="errors.phone ? 'bind-phone-error' : undefined"
            data-testid="bind-phone"
            @input="clearError('phone')"
          />
        </div>
        <p v-if="errors.phone" id="bind-phone-error" class="leave-field-error" role="alert">{{ errors.phone }}</p>
      </div>

      <div class="layui-form-item">
        <div class="layui-btn-container bind-actions">
          <button id="submit" type="submit" class="layui-btn layui-btn-fluid" :disabled="submitting" data-testid="bind-submit">
            {{ submitting ? '正在提交…' : '立即提交' }}
          </button>
          <button type="reset" class="layui-btn layui-btn-primary layui-btn-fluid" data-testid="bind-reset" @click.prevent="resetForm">重置</button>
        </div>
      </div>
      </form>
    </div>

    <div class="releave_div"> LeaveSystem v1.2.1 </div>
  </div>
</template>
