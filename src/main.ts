import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import App from './App.vue'
import globalPlugins from '@/utils/global/index'

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()
  pinia.use(piniaPluginPersistedstate)

  app.config.errorHandler = (err, _instance, info) => {
    console.error('[Vue Error]', err, info)
  }

  app.use(pinia)

  app.use(globalPlugins)

  return {
    app,
    pinia
  }
}
