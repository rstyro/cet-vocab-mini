import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import router, { getPathByName, ROUTE_NAMES, type RouteName } from '@/utils/router'
import pagesJson from '../src/pages.json'

function createUniMock() {
  return {
    navigateTo: vi.fn(),
    redirectTo: vi.fn(),
    switchTab: vi.fn(),
    reLaunch: vi.fn(),
    navigateBack: vi.fn()
  }
}

let uniMock: ReturnType<typeof createUniMock>

beforeEach(() => {
  uniMock = createUniMock()
  vi.stubGlobal('uni', uniMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('router', () => {
  it('resolves page names from pages.json', () => {
    expect(getPathByName('index')).toBe('/pages/tab-bar/index/index')
    expect(getPathByName('study')).toBe('/pages/study/study')
    expect(getPathByName('me')).toBe('/pages/tab-bar/me/me')
  })

  it('returns undefined for unknown route names', () => {
    expect(getPathByName('not-exist')).toBeUndefined()
  })

  it('keeps route names in sync with pages.json', () => {
    const namedPages = pagesJson.pages
      .map((page) => page.name)
      .filter((name): name is string => Boolean(name))

    expect(new Set(namedPages)).toEqual(new Set(ROUTE_NAMES))
  })

  it('navigates with encoded query parameters', () => {
    router.navigateTo('study', { query: { day: 3, tag: 'a b' } })

    expect(uniMock.navigateTo).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/pages/study/study?day=3&tag=a%20b'
      })
    )
  })

  it('logs and calls fail/complete without navigating when route is missing', () => {
    const fail = vi.fn()
    const complete = vi.fn()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    router.navigateTo('not-exist' as RouteName, { fail, complete })

    expect(errorSpy).toHaveBeenCalledWith('Route not found: not-exist')
    expect(fail).toHaveBeenCalledWith(expect.any(Error))
    expect(complete).toHaveBeenCalled()
    expect(uniMock.navigateTo).not.toHaveBeenCalled()
  })

  it('supports redirectTo, switchTab and reLaunch', () => {
    router.redirectTo('study')
    router.switchTab('index')
    router.reLaunch('me')

    expect(uniMock.redirectTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/pages/study/study' })
    )
    expect(uniMock.switchTab).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/pages/tab-bar/index/index' })
    )
    expect(uniMock.reLaunch).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/pages/tab-bar/me/me' })
    )
  })
})
