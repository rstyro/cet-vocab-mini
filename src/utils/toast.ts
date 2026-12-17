export interface ToastOptions {
  icon?: 'success' | 'error' | 'none'
  duration?: number
}

export function toast(title: string, options: ToastOptions = {}) {
  if (!title) return

  const { icon = 'none', duration = 2000 } = options

  uni.showToast({
    title,
    icon: title.length > 7 ? 'none' : icon,
    duration
  })
}
