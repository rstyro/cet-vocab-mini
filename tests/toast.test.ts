import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/utils/toast'

let showToast: ReturnType<typeof vi.fn>

beforeEach(() => {
  showToast = vi.fn()
  vi.stubGlobal('uni', { showToast })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('toast', () => {
  it('ignores empty titles', () => {
    toast('')
    expect(showToast).not.toHaveBeenCalled()
  })

  it('keeps the provided icon for short titles', () => {
    toast('保存成功', { icon: 'success' })
    expect(showToast).toHaveBeenCalledWith({
      title: '保存成功',
      icon: 'success',
      duration: 2000
    })
  })

  it('forces icon none for titles longer than 7 characters', () => {
    toast('这是一条比较长的提示文案', { icon: 'success' })
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: '这是一条比较长的提示文案', icon: 'none' })
    )
  })

  it('honors a custom duration', () => {
    toast('提示', { duration: 1000 })
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ duration: 1000 }))
  })
})
