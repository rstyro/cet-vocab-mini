import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadEnvModule() {
  vi.resetModules()
  return import('@/env')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('env config', () => {
  it('falls back to the built-in default when the variable is not configured', async () => {
    vi.stubEnv('VITE_API_BASE_URL', undefined)

    const { envConfig } = await loadEnvModule()

    expect(envConfig.baseUrl).toBe('https://api-test.example.com')
  })

  it('keeps an explicit empty value for relative-path proxy mode', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')

    const { envConfig } = await loadEnvModule()

    expect(envConfig.baseUrl).toBe('')
  })

  it('parses a valid timeout and falls back for invalid values', async () => {
    vi.stubEnv('VITE_API_TIMEOUT', '12000')
    const withValidTimeout = await loadEnvModule()
    expect(withValidTimeout.envConfig.timeout).toBe(12000)

    vi.stubEnv('VITE_API_TIMEOUT', 'not-a-number')
    const withInvalidTimeout = await loadEnvModule()
    expect(withInvalidTimeout.envConfig.timeout).toBe(50000)
  })
})
