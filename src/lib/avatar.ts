/** 未上传头像时，首字始终派生自当前姓名（支持中文、英文与 emoji 首字符）。 */
export function avatarInitial(displayName: string): string {
  return Array.from(displayName.trim())[0] ?? '同'
}
