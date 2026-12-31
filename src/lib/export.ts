import type { LeaveState } from '../types/leave'
import { pad2 } from './datetime'

export function backupFilename(now: Date = new Date()): string {
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`
  return `henau-leave-backup-${stamp}.json`
}

export function serializeBackup(state: LeaveState): string {
  // 仅导出可序列化的元数据与编辑内容；原始证明 Blob 留在 IndexedDB，不会进入 JSON。
  return JSON.stringify(state, null, 2)
}

export function downloadStateBackup(state: LeaveState, now: Date = new Date()): string {
  const filename = backupFilename(now)
  const blob = new Blob([serializeBackup(state)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  return filename
}
