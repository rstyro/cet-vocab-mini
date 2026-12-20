/**
 * 备份文件收发：把备份文本写成 .txt 发到微信聊天，换手机后从聊天里选回来。
 *
 * 微信小程序没有「读取聊天记录」的接口，能走通的只有两条官方通道：
 *   1. wx.shareFileMessage —— 把 USER_DATA_PATH 里的文件转发到任意聊天；
 *   2. wx.chooseMessageFile —— 从聊天记录里挑一个文件，拿到临时路径再读。
 * 两条都依赖微信基础库 2.16.1+，其它环境（H5 预览、低版本）返回 false，
 * 由调用方自行退回「复制备份码」。
 */
declare const wx: any

export const BACKUP_FILE_PREFIX = '词汇速记-学习记录-'

function hasApi(name: string): boolean {
  return typeof wx !== 'undefined' && typeof wx[name] === 'function'
}

/** 能不能把备份文件转发到聊天 */
export function canShareBackupFile(): boolean {
  return (
    hasApi('shareFileMessage') &&
    hasApi('getFileSystemManager') &&
    typeof wx.env?.USER_DATA_PATH === 'string'
  )
}

/** 能不能从聊天里挑一个备份文件 */
export function canPickBackupFile(): boolean {
  return hasApi('chooseMessageFile') && hasApi('getFileSystemManager')
}

function dateStamp(now: number): string {
  const d = new Date(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 聊天里展示的文件名：带日期，一眼能认出是哪天的进度 */
export function backupFileName(now = Date.now()): string {
  return `${BACKUP_FILE_PREFIX}${dateStamp(now)}.txt`
}

/** 写进 USER_DATA_PATH，返回可直接转发 / 读取的本机路径；落盘名用纯 ASCII，避免路径编码问题 */
function writeTempFile(code: string, now: number): string {
  const filePath = `${wx.env.USER_DATA_PATH}/cet4-backup-${dateStamp(now)}.txt`
  wx.getFileSystemManager().writeFileSync(filePath, code, 'utf8')
  return filePath
}

/** 生成备份文件并唤起「转发给朋友」；用户选完聊天即 resolve */
export function exportBackupToChat(code: string, now = Date.now()): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!canShareBackupFile()) {
      reject(new Error('当前环境不支持发送文件'))
      return
    }
    let filePath: string
    try {
      filePath = writeTempFile(code, now)
    } catch (err) {
      reject(err instanceof Error ? err : new Error('备份文件没写成功'))
      return
    }
    wx.shareFileMessage({
      filePath,
      fileName: backupFileName(now),
      success: () => resolve(),
      fail: (err: unknown) => reject(err ?? new Error('发送失败'))
    })
  })
}

/** 从聊天里选一个备份文件，返回文件正文（去掉 BOM） */
export function pickBackupFromChat(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!canPickBackupFile()) {
      reject(new Error('当前环境不支持选择聊天文件'))
      return
    }
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['txt'],
      success: (res: { tempFiles?: { path?: string }[] }) => {
        const path = res?.tempFiles?.[0]?.path
        if (!path) {
          reject(new Error('没有选到文件'))
          return
        }
        try {
          const text = wx.getFileSystemManager().readFileSync(path, 'utf8') as string
          resolve(String(text ?? '').replace(/^\uFEFF/, ''))
        } catch (err) {
          reject(err instanceof Error ? err : new Error('文件读不出来'))
        }
      },
      fail: (err: unknown) => reject(err ?? new Error('没有选到文件'))
    })
  })
}
