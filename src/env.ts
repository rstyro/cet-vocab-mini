interface EnvConfig {
  baseUrl: string
  timeout: number
  relatedMiniProgramAppId: string
}

interface FallbackConfig {
  baseUrl: string
  timeout: number
}

const currentMode = import.meta.env.MODE || 'development'

const config: Record<string, FallbackConfig> = {
  development: {
    baseUrl: 'http://localhost:8800',
    timeout: 50000
  },
  test: {
    baseUrl: 'https://api-test.example.com',
    timeout: 50000
  },
  production: {
    baseUrl: 'https://api.example.com',
    timeout: 50000
  }
}

const fallback = config[currentMode] ?? config.development

export const currentEnv = currentMode
export const envConfig: EnvConfig = {
  // 未配置时使用内置默认值；显式留空则使用相对路径，H5 可配合 VITE_PROXY_TARGET 走代理
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? fallback.baseUrl,
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || fallback.timeout,
  relatedMiniProgramAppId: import.meta.env.VITE_RELATED_MINI_PROGRAM_APP_ID ?? ''
}
export const baseUrl = envConfig.baseUrl
