/**
 * 学习记录备份：导出一段文本，换手机 / 清缓存后靠它把进度捡回来。
 *
 * 没有后端，备份只能靠用户自己保存：默认发成 .txt 到自己的微信聊天（backupFile.ts），
 * 环境不支持时退回「复制到剪贴板 → 存进微信收藏或备忘录」，
 * 所以格式必须短、且能从一段乱七八糟的文本里判断「这到底是不是我的备份」。
 *
 * 格式：`CETV2:` + JSON
 *   { "v":2, "t":导出的时间戳, "m": { "abandon.mp3":[b,d,l,r,t], ... } }
 * 用数组而不是对象字段，4450 词全导也才 100KB 出头，剪贴板放得下。
 *
 * 合并规则：同一个词取「更靠后」的那条记录（先比记忆盒，再比复习次数，最后比时间），
 * 永远不让导入把已经记住的词打回原形。
 */
import type { MemoryMap, WordMemory } from '@/composables/useProgress'

export const BACKUP_PREFIX = 'CETV2:'
export const BACKUP_VERSION = 2

/** 单条记录序列化成 [b, d, l, r, t] */
type PackedMemory = [number, number, number, number, number]

interface BackupPayload {
  v: number
  t: number
  m: Record<string, PackedMemory>
}

export interface BackupInfo {
  words: MemoryMap
  /** 导出时间 */
  at: number
  count: number
}

function pack(m: WordMemory): PackedMemory {
  return [
    Math.max(0, Math.round(m.b)),
    Math.round(m.d),
    Math.max(0, Math.round(m.l)),
    Math.max(0, Math.round(m.r)),
    Math.round(m.t)
  ]
}

function unpack(a: unknown): WordMemory | null {
  if (!Array.isArray(a) || a.length < 5) return null
  const [b, d, l, r, t] = a.map((v) => Number(v))
  if (![b, d, l, r, t].every((v) => Number.isFinite(v))) return null
  return {
    b: Math.min(5, Math.max(0, Math.round(b))),
    d: Math.round(d),
    l: Math.max(0, Math.round(l)),
    r: Math.max(0, Math.round(r)),
    t: Math.round(t)
  }
}

/** 训练进度 → 备份文本 */
export function encodeBackup(words: MemoryMap, now = Date.now()): string {
  const m: Record<string, PackedMemory> = {}
  Object.keys(words).forEach((file) => {
    const mem = words[file]
    if (mem) m[file] = pack(mem)
  })
  const payload: BackupPayload = { v: BACKUP_VERSION, t: now, m }
  return BACKUP_PREFIX + JSON.stringify(payload)
}

/** 备份文本 → 进度；内容不认识时抛错，由调用方给用户提示 */
export function decodeBackup(code: string): BackupInfo {
  const text = (code ?? '').trim()
  if (!text) throw new Error('备份内容是空的')

  const body = text.startsWith(BACKUP_PREFIX) ? text.slice(BACKUP_PREFIX.length) : text
  let payload: Partial<BackupPayload>
  try {
    payload = JSON.parse(body) as Partial<BackupPayload>
  } catch {
    throw new Error('这不是本小程序导出的备份')
  }
  if (!payload || payload.v !== BACKUP_VERSION || !payload.m || typeof payload.m !== 'object') {
    throw new Error('备份格式不对，可能来自旧版本')
  }

  const words: MemoryMap = {}
  let count = 0
  Object.keys(payload.m).forEach((file) => {
    const mem = unpack((payload.m as Record<string, unknown>)[file])
    if (!mem) return
    words[file] = mem
    count += 1
  })
  if (!count) throw new Error('备份里没有可用的记录')
  return { words, at: Number(payload.t) || 0, count }
}

/** 判断导入和现有记录谁更「靠后」 */
function better(a: WordMemory, b: WordMemory): boolean {
  if (a.b !== b.b) return a.b > b.b
  if (a.r !== b.r) return a.r > b.r
  return a.t > b.t
}

/** 合并两份进度，返回新表 + 统计（导入用） */
export function mergeMemories(
  current: MemoryMap,
  incoming: MemoryMap
): { next: MemoryMap; added: number; updated: number; kept: number } {
  const next: MemoryMap = { ...current }
  let added = 0
  let updated = 0
  let kept = 0

  Object.keys(incoming).forEach((file) => {
    const mine = next[file]
    const theirs = incoming[file]
    if (!mine) {
      next[file] = theirs
      added += 1
      return
    }
    if (better(theirs, mine)) {
      next[file] = theirs
      updated += 1
    } else {
      kept += 1
    }
  })

  return { next, added, updated, kept }
}

/* ------------------------------------------------------------------ *
 * 本机备份（不依赖剪贴板，防手滑清缓存）
 * ------------------------------------------------------------------ */

const LOCAL_KEY = 'cet4-backup-v1'

export interface LocalBackup {
  code: string
  at: number
  count: number
}

/** 导出的同时在本机留一份，用户不用立刻去粘贴 */
export function saveLocalBackup(code: string, count: number, now = Date.now()) {
  try {
    uni.setStorageSync(LOCAL_KEY, { code, at: now, count })
  } catch {
    // 备份写失败不影响导出主流程（剪贴板那份还在）
  }
}

export function readLocalBackup(): LocalBackup | null {
  if (typeof uni === 'undefined') return null
  try {
    const raw = uni.getStorageSync(LOCAL_KEY) as Partial<LocalBackup> | ''
    if (raw && typeof raw === 'object' && typeof raw.code === 'string' && raw.code) {
      return { code: raw.code, at: Number(raw.at) || 0, count: Number(raw.count) || 0 }
    }
  } catch {
    // 读失败当作没有备份
  }
  return null
}
