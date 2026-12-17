# UniApp Vue3 TypeScript 脚手架

一个基于 UniApp + Vue 3 + TypeScript + Vite 的现代化跨平台应用开发脚手架，集成了 Pinia、Wot UI、自动导入等功能。

## 功能特性

- **Vue 3** - 渐进式 JavaScript 框架
- **TypeScript** - 类型安全的 JavaScript 超集
- **Vite** - 下一代前端构建工具
- **UniApp** - 一套代码多端运行
- **Pinia** - Vue 官方状态管理库
- **Wot UI** - 基于 Vue 3 的 UniApp UI 组件库 (`@wot-ui/ui` v2，easycom 自动按需引入，主题变量在 `App.vue` 统一引入)
- **自动导入** - 自动导入 Vue 组合式 API 和自定义工具函数
- **环境变量** - 支持开发、测试、生产多环境配置
- **HTTP 请求封装** - 统一的请求拦截和响应处理，支持文件上传
- **路由管理** - 基于 pages.json 的路由工具函数 duanlian@30.day
- **工程化** - ESLint + Prettier + Vitest + GitHub Actions + husky/commitlint

## 快速开始

### 新手 5 分钟上手

第一次接触本项目，按下面顺序操作即可跑起来：

1. **切换 Node 版本**：项目要求 Node >= 22，推荐 24。
   ```bash
   nvm use 24     # nvm-windows 直接指定版本
   fnm use        # fnm 会读取 .nvmrc
   node -v
   ```
2. **准备 pnpm 10**：
   ```bash
   corepack enable
   corepack prepare pnpm@10.17.0 --activate
   pnpm -v
   ```
   如果 corepack 不可用，也可以执行 `npm install -g pnpm@10`。
3. **安装依赖**：
   ```bash
   pnpm install
   ```
4. **启动 H5**：
   ```bash
   pnpm dev:h5
   ```
   终端会输出本地地址（默认 `http://localhost:5173`，端口被占用时会自动顺延），浏览器打开即可。
5. **修改页面看效果**：编辑 `src/pages/tab-bar/index/index.vue`，保存后浏览器会热更新。
6. **新增页面**：按 [如何添加新页面](#q-如何添加新页面) 操作，记得同时更新 `pages.json` 和 `ROUTE_NAMES`。
7. **提交前自检**：
   ```bash
   pnpm lint
   pnpm type-check
   pnpm test
   ```
8. **提交代码**：按 [Git 提交规范](#git-提交规范) 编写提交信息。

> 第一次安装会下载较多平台依赖，请耐心等待；项目只使用 pnpm，不要和 npm/yarn 混用。

### 环境要求

- Node.js >= 22.0.0（推荐使用 `.nvmrc` 中的版本 24）
- pnpm >= 10.0.0（`packageManager` 已锁定 `pnpm@10.17.0`）
- TypeScript >= 5.2（Wot UI v2 要求，项目锁定在 5.4.x）

### 安装依赖

```bash
pnpm install
```

> 项目使用 pnpm 并通过 `.npmrc` 开启 `shamefully-hoist=true`。uni-app 的 Vite 插件强制 `preserveSymlinks: true`，若不提升依赖，H5 构建会因无法解析 pinia 的嵌套依赖（`@vue/devtools-api`）而失败。

### 环境变量

复制 `.env.example` 为对应环境文件（`.env.development` / `.env.test` / `.env.production`）后按需修改：

| 变量                               | 说明                                                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`                | 接口基础地址。不配置：使用 `src/env.ts` 中对应环境的默认值；显式留空（`VITE_API_BASE_URL=`）：使用相对路径，H5 开发可配合 `VITE_PROXY_TARGET` 走代理 |
| `VITE_API_TIMEOUT`                 | 请求超时时间（毫秒），默认 `50000`                                                                                                                   |
| `VITE_PROXY_TARGET`                | 仅 H5 开发使用：Vite 代理目标，配合留空的 `VITE_API_BASE_URL` 使用                                                                                   |
| `VITE_RELATED_MINI_PROGRAM_APP_ID` | 关联小程序 appId，“我的”页跳转使用；留空时点击会提示未配置                                                                                           |

> `VITE_PROXY_TARGET` 只影响 H5 开发服务器；小程序端没有代理，必须把 `VITE_API_BASE_URL` 配成可访问的地址。生产环境请按实际域名修改，不要沿用示例值。

### 开发模式

```bash
# H5 开发
pnpm run dev:h5

# 微信小程序开发
pnpm run dev:mp-weixin

# 支付宝小程序开发
pnpm run dev:mp-alipay

# 其他平台开发 (参考 package.json 中的 scripts)
```

### 构建生产版本

```bash
# H5 构建
pnpm run build:h5

# 微信小程序构建
pnpm run build:mp-weixin

# 测试环境 H5 构建
pnpm run build:h5:test
```

### 类型检查

```bash
pnpm run type-check
```

### 代码检查、格式化与测试

```bash
# ESLint 检查 / 自动修复
pnpm run lint
pnpm run lint:fix

# Prettier 格式化整个仓库（项目未对存量文件做全量格式化，谨慎使用）
pnpm run format

# 只格式化自己修改的文件（推荐）
pnpm exec prettier --write <文件路径>

# Vitest 单元测试
pnpm run test
pnpm run test:watch
```

提交代码时 husky 会自动执行：

- `pre-commit`：`lint-staged`，对暂存的 JS/TS/Vue 执行 ESLint 修复，对 JSON/Markdown/样式执行 Prettier
- `commit-msg`：`commitlint`，提交信息需遵循 Conventional Commits（如 `feat: 新增登录页`），详见 [Git 提交规范](#git-提交规范)

CI 配置见 `.github/workflows/ci.yml`，依次执行安装、lint、类型检查、单元测试、H5 构建和微信小程序构建。

## 项目结构

```
src/
├── api/                 # API 接口定义
│   ├── types/           # 接口类型定义
│   ├── userApi.ts       # 用户相关接口
│   └── index.ts         # 接口导出
├── components/          # 自定义组件
│   ├── c-test-card.vue  # 测试卡片组件 (c-前缀自动导入)
│   └── c-audio-player-demo.vue # 音频播放器组件 (c-前缀自动导入)
├── pages/               # 页面目录
│   ├── tab-bar/         # TabBar 页面
│   │   ├── index/       # 首页
│   │   └── me/          # 我的页面
│   ├── login/           # 登录页
│   ├── user/            # 用户资料页
│   ├── pinia-demo/      # Pinia 状态管理演示
│   ├── wot-demo/        # Wot UI 组件演示
│   ├── auto-import-demo/ # 自动导入演示
│   ├── http-demo/       # HTTP 请求演示
│   └── audio-demo/      # 音频播放演示
├── stores/              # Pinia 状态管理
│   ├── counter.ts       # 计数器示例
│   ├── user.ts          # 用户状态
│   ├── cart.ts          # 购物车状态
│   └── index.ts         # 状态管理导出
├── utils/               # 工具函数
│   ├── global/          # 全局工具
│   │   ├── audio.ts     # 音频工具
│   │   ├── const.ts     # 常量定义
│   │   ├── tool.ts      # 通用工具函数
│   │   ├── version.ts   # 版本管理
│   │   └── index.ts     # 全局工具导出
│   ├── http.interceptor.ts # 请求/响应拦截器
│   ├── request.ts       # 基于 uni.request 的请求封装
│   ├── toast.ts         # 统一提示工具
│   └── router.ts        # 路由工具
├── types/               # TypeScript 类型定义
│   └── http.ts          # 请求配置类型
├── App.vue              # 应用根组件（引入 Wot UI 主题变量）
├── main.ts              # 应用入口
├── pages.json           # 页面配置
├── manifest.json        # 应用配置
├── env.ts               # 环境变量配置
└── uni.scss             # 全局 SCSS 变量
```

根目录还包含：

- `tests/` - Vitest 单元测试（路由、请求层、toast、stores、env）
- `.github/workflows/ci.yml` - GitHub Actions 持续集成
- `.env.example` / `.env.*` - 多环境变量配置
- `.husky/` + `commitlint.config.mjs` - 提交前检查与提交信息规范
- `.npmrc` / `.nvmrc` / `.prettierrc.json` / `.prettierignore` / `eslint.config.mjs` / `tsconfig.json` / `vite.config.ts` / `vitest.config.ts` - 工程配置，逐项说明见 [工程配置说明](#工程配置说明)

---

## 工程配置说明

根目录的配置文件大多已经配好，日常开发通常不需要修改。但安装失败、格式不一致、提交被拦截时，问题往往出在这里，建议花几分钟了解各自的作用。

| 文件                    | 作用                                   | 什么情况下需要改         |
| ----------------------- | -------------------------------------- | ------------------------ |
| `.nvmrc`                | 约定 Node 版本（24）                   | 团队统一升级 Node 时     |
| `.npmrc`                | pnpm 安装行为（依赖提升）              | 一般不要改               |
| `.prettierrc.json`      | 代码格式化规则                         | 团队调整代码风格时       |
| `.prettierignore`       | 格式化时跳过的文件                     | 新增构建产物或生成文件时 |
| `eslint.config.mjs`     | ESLint 代码检查规则                    | 新增全局变量、调整规则时 |
| `commitlint.config.mjs` | Git 提交信息校验规则                   | 需要扩展提交类型时       |
| `.husky/`               | Git 钩子，在提交前自动检查             | 一般不要改               |
| `tsconfig.json`         | TypeScript 编译与类型检查              | 调整路径别名、类型库时   |
| `vite.config.ts`        | Vite / uni-app 构建、自动导入、H5 代理 | 新增构建插件、调整代理时 |
| `vitest.config.ts`      | 单元测试配置                           | 调整测试目录或运行环境时 |
| `.env.*`                | 各环境变量                             | 接口地址、代理目标等     |
| `pnpm-lock.yaml`        | 依赖版本锁定                           | 不要手改，由 pnpm 维护   |

### .nvmrc

内容只有 `24`。fnm、nvm（macOS / Linux）会自动读取，**nvm-windows 需手动执行 `nvm use 24`**，Volta 不支持 `.nvmrc`。`package.json` 要求 Node >= 22，CI 使用 Node 24，版本过低可能导致依赖安装或启动失败。

### .npmrc

`shamefully-hoist=true`：让 pnpm 把依赖提升到根 `node_modules`。uni-app 的 Vite 插件强制 `preserveSymlinks: true`，pnpm 默认的软链接嵌套结构会让 pinia 的 `@vue/devtools-api` 解析失败，导致 H5 构建报错。

不要混用 npm / yarn；也不要因为依赖被提升就直接 import 未声明的包，新增依赖仍要 `pnpm add <包名>`。锁文件需要提交。

### .prettierrc.json

规则：不加分号、使用单引号、单行约 100 字符换行、不加尾逗号、统一 LF 换行。

Prettier 只管格式，ESLint 管代码质量；`eslint-config-prettier` 只关闭冲突规则，不会帮你格式化。项目未把 Prettier 全量检查加入 CI，也不要随手 `pnpm run format` 格式化整个仓库，只格式化自己改动的文件：

```bash
pnpm exec prettier --write <文件路径>
```

Windows 下若改一行却出现整文件 diff，通常是换行符被转成 CRLF，可执行 `git config core.autocrlf false` 后重新检出。

### .prettierignore

跳过 `dist`、`node_modules`、`pnpm-lock.yaml`，以及自动生成的 `src/auto-imports.d.ts`、`src/components.d.ts`、`.eslintrc-auto-import.json`。新增其他自动生成文件时同步加到这里。

### eslint.config.mjs

ESLint 9+ 的 flat config，依次叠加 `js.configs.recommended`、`tseslint.configs.recommended`、`pluginVue.configs['flat/essential']`，最后用 `eslint-config-prettier` 关闭格式冲突规则。

- 忽略构建产物和三个自动生成文件。
- 从 `.eslintrc-auto-import.json` 读取 `ref`、`onLoad` 等自动导入全局，另加 `uni`、`wx`、`plus` 等平台 API。
- 关闭 `vue/multi-word-component-names`（允许 `index.vue`）和 `no-explicit-any`；未使用变量降为警告，`_` 开头的忽略。
- `.eslintrc-auto-import.json` 由插件生成，不要删除或手改；缺失时执行一次 `pnpm dev:h5` 会重新生成。
- 新增平台全局 API 时，在配置文件 `globals` 中补一项。

命令：`pnpm lint` / `pnpm lint:fix`。

### commitlint.config.mjs

沿用 `@commitlint/config-conventional` 校验提交信息，由 `.husky/commit-msg` 自动触发。格式、类型和常见报错见 [Git 提交规范](#git-提交规范)。

### tsconfig.json

- `@/*` 别名与 Vite `resolve.alias` 对应，两边要一起改。
- `types` 提供 uni-app API、Vite 环境变量和 Node 类型。
- 不要单独升级 TypeScript / vue-tsc：`typescript ~5.4.5` + `vue-tsc 2.2.x` 需成套升级，否则 `pnpm type-check` 会失败；`ignoreDeprecations: "5.0"` 也依赖这个组合。
- 未启用 `@wot-ui/ui/global`，因此 `wd-*` 没有全局类型提示；不要直接加回（会产生大量库内类型错误），需要时用局部 `.d.ts` 声明。

### vite.config.ts

- 自动导入 Vue API、uni-app 生命周期、`@/api`、`@/utils/router` 以及 `c-` 前缀组件；生成的声明文件不要手改。
- H5 代理仅在配置 `VITE_PROXY_TARGET` 时启用，且只代理 `/app` 前缀；接口不在 `/app` 下需同步修改。
- SCSS 使用 `modern-compiler`，并静默旧 API 的弃用警告。

### vitest.config.ts

测试运行在 Node 环境，只收集 `tests/**/*.test.ts`；`@` 别名与业务代码一致。

### .env.* 环境变量

`.env.example` 是模板，`.env.development` / `.env.test` / `.env.production` 按环境生效，变量说明见 [环境变量](#环境变量) 一节。修改变量后需要重启开发服务器才会生效；新增变量时同步更新 `.env.example`。

---

## 1. 请求层

请求层直接基于 `uni.request` 封装，不依赖任何 UI 组件库，替换 UI 库不会影响接口调用。

### 1.1 文件组成

| 文件                            | 作用                                                             |
| ------------------------------- | ---------------------------------------------------------------- |
| `src/types/http.ts`             | 请求配置、响应结构与拦截器接口的类型定义                         |
| `src/utils/http.interceptor.ts` | 请求/响应拦截器（loading、token、错误处理）                      |
| `src/utils/request.ts`          | 请求封装，导出 `http.get/post/put/delete/patch` 与 `http.upload` |
| `src/utils/toast.ts`            | 统一提示工具，封装 `uni.showToast`                               |

### 1.2 实现原理

一次请求的处理流程：

| 阶段     | 处理位置                             | 作用                                            |
| -------- | ------------------------------------ | ----------------------------------------------- |
| 合并配置 | `request.ts` → `mergeConfig()`       | 合并默认 `baseUrl`、`header`、`timeout`、`meta` |
| 请求拦截 | `http.interceptor.ts` → `request()`  | 显示 loading，注入 `token` / `uid` 请求头       |
| 发送请求 | `request.ts` → `uni.request()`       | 拼接 URL 并发送请求                             |
| 响应拦截 | `http.interceptor.ts` → `response()` | 关闭 loading、统一错误处理、解包业务数据        |

### 1.3 类型定义（src/types/http.ts）

```typescript
export type RequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS'

export interface RequestMeta {
  toast?: boolean // 请求失败时是否自动 toast（默认 true）
  loading?: boolean // 是否显示 loading（默认 true）
  loadingText?: string // loading 文案
  auth?: boolean // 是否按已登录请求处理（默认 true）；登录等公开接口设为 false
}

export interface RequestConfig {
  baseUrl?: string // 覆盖默认 baseUrl
  header?: Record<string, string>
  timeout?: number
  meta?: RequestMeta
}

export interface RequestOptions extends RequestConfig {
  url: string
  method?: RequestMethod
  data?: any // 请求数据（GET 时 uni.request 会拼为查询参数）
}

export interface UploadOptions extends RequestConfig {
  url: string
  filePath: string
  name?: string // 后端接收的文件字段名，默认 file
  formData?: Record<string, any>
}

export interface HttpResponse {
  statusCode: number
  data: any
  errMsg: string
  header?: any
  config?: RequestOptions
}

export interface RequestInterceptor {
  request?: (config: RequestOptions) => RequestOptions | Promise<RequestOptions>
  response?: (response: HttpResponse) => any | Promise<any>
}
```

### 1.4 请求封装（src/utils/request.ts）

`request.ts` 负责合并默认配置、拼接 URL、调用 `uni.request`，并依次执行请求/响应拦截器：

```typescript
import { envConfig } from '@/env'
import type { HttpResponse, RequestConfig, RequestOptions, UploadOptions } from '@/types/http'
import { httpInterceptor } from './http.interceptor'

const defaultConfig: RequestConfig = {
  baseUrl: envConfig.baseUrl,
  header: {
    'content-type': 'application/json'
  },
  timeout: envConfig.timeout,
  meta: {
    toast: true,
    loading: true
  }
}

// 相对路径自动拼接 baseUrl，绝对路径原样返回
function resolveUrl(url: string, requestBaseUrl?: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url
  }

  const normalizedBase = (requestBaseUrl || '').replace(/\/+$/, '')
  const normalizedPath = url.startsWith('/') ? url : `/${url}`

  return `${normalizedBase}${normalizedPath}`
}

// 合并默认配置与调用方配置（header、meta 为浅合并）
function mergeConfig(options: RequestOptions): RequestOptions {
  return {
    ...defaultConfig,
    ...options,
    baseUrl: options.baseUrl ?? defaultConfig.baseUrl,
    header: {
      ...defaultConfig.header,
      ...options.header
    },
    timeout: options.timeout ?? defaultConfig.timeout,
    meta: {
      ...defaultConfig.meta,
      ...options.meta
    }
  }
}

async function request<T = any>(options: RequestOptions): Promise<T> {
  let config = mergeConfig(options)

  if (httpInterceptor.request) {
    config = await httpInterceptor.request(config)
  }

  const response = await new Promise<HttpResponse>((resolve) => {
    uni.request({
      url: resolveUrl(config.url, config.baseUrl),
      method: (config.method || 'GET') as UniApp.RequestOptions['method'],
      data: config.data,
      header: config.header,
      timeout: config.timeout,
      success: (res) => {
        resolve({
          statusCode: res.statusCode,
          data: res.data,
          errMsg: res.errMsg || '',
          header: res.header,
          config
        })
      },
      fail: (err) => {
        // 网络错误统一交给响应拦截器处理
        resolve({
          statusCode: 0,
          data: null,
          errMsg: err.errMsg,
          config
        })
      }
    })
  })

  return httpInterceptor.response ? httpInterceptor.response(response) : response.data
}

function parseUploadData(data: string) {
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

async function uploadFile<T = any>(options: UploadOptions): Promise<T> {
  let config = mergeConfig(options)

  if (httpInterceptor.request) {
    config = await httpInterceptor.request(config)
  }

  // 删除 content-type，让平台自动生成带 boundary 的 multipart header
  const header = { ...config.header }
  delete header['content-type']

  const response = await new Promise<HttpResponse>((resolve) => {
    uni.uploadFile({
      url: resolveUrl(config.url, config.baseUrl),
      filePath: options.filePath,
      name: options.name || 'file',
      formData: options.formData,
      header,
      timeout: config.timeout,
      success: (res) => {
        resolve({
          statusCode: res.statusCode,
          data: parseUploadData(res.data),
          errMsg: res.errMsg || '',
          header: res.header,
          config
        })
      },
      fail: (err) => {
        resolve({
          statusCode: 0,
          data: null,
          errMsg: err.errMsg,
          config
        })
      }
    })
  })

  return httpInterceptor.response ? httpInterceptor.response(response) : response.data
}

export type RequestExtraOptions = Omit<RequestOptions, 'url' | 'method' | 'data'>
export type UploadExtraOptions = Omit<UploadOptions, 'url'>

export const http = {
  request,
  upload<T = any>(url: string, options: UploadExtraOptions) {
    return uploadFile<T>({ ...options, url })
  },

  get<T = any>(url: string, options: RequestExtraOptions = {}) {
    return request<T>({ ...options, url, method: 'GET' })
  },

  post<T = any>(url: string, data?: any, options: RequestExtraOptions = {}) {
    return request<T>({ ...options, url, method: 'POST', data })
  },

  put<T = any>(url: string, data?: any, options: RequestExtraOptions = {}) {
    return request<T>({ ...options, url, method: 'PUT', data })
  },

  delete<T = any>(url: string, data?: any, options: RequestExtraOptions = {}) {
    return request<T>({ ...options, url, method: 'DELETE', data })
  },

  patch<T = any>(url: string, data?: any, options: RequestExtraOptions = {}) {
    return request<T>({ ...options, url, method: 'PATCH', data })
  }
}

export default http
```

### 1.5 请求/响应拦截器（src/utils/http.interceptor.ts）

```typescript
import type { HttpResponse, RequestInterceptor, RequestOptions } from '@/types/http'
import { useUserStore } from '@/stores/user'
import { toast } from './toast'

let loadingCount = 0

function showLoading(title = '加载中...') {
  if (loadingCount === 0) {
    uni.showLoading({ title, mask: true })
  }
  loadingCount++
}

// 引用计数：并发请求全部结束才关闭 loading
function hideLoading() {
  if (loadingCount === 0) return
  loadingCount--
  if (loadingCount === 0) {
    uni.hideLoading()
  }
}

let redirectingToLogin = false

function isAbsoluteUrl(url = '') {
  return /^https?:\/\//i.test(url)
}

function isAuthenticatedRequest(config?: RequestOptions) {
  if (!config) return true
  return config.meta?.auth !== false && !isAbsoluteUrl(config.url)
}

function isOnLoginPage() {
  const pages = getCurrentPages()
  const current = pages[pages.length - 1] as { route?: string } | undefined
  return current?.route?.includes('pages/login/login') ?? false
}

// 登录过期：清空用户状态并跳转登录页（并发 2001 只跳一次）
function navigateToLogin() {
  if (redirectingToLogin) return
  redirectingToLogin = true

  const userStore = useUserStore()
  userStore.logout()

  if (isOnLoginPage()) {
    redirectingToLogin = false
    return
  }

  setTimeout(() => {
    uni.$grouter.reLaunch('login')
    setTimeout(() => {
      redirectingToLogin = false
    }, 1000)
  }, 100)
}

const httpInterceptor: RequestInterceptor = {
  request(config: RequestOptions) {
    const meta = config.meta || {}
    if (meta.loading) {
      showLoading(meta.loadingText)
    }

    config.header = config.header || {}

    // 登录等公开接口和绝对 URL 请求不携带鉴权信息
    if (isAuthenticatedRequest(config)) {
      const userStore = useUserStore()
      const token = userStore.token
      if (token) {
        config.header.token = token
      }
      if (userStore.userInfo.userId) {
        config.header.uid = `${userStore.userInfo.userId}`
      }
    }

    return config
  },

  response(response: HttpResponse) {
    const meta = response.config?.meta || {}
    if (meta.loading) {
      hideLoading()
    }

    const { statusCode, data: rawData, errMsg } = response

    // 网络异常
    if (errMsg && errMsg.includes('Failed to connect')) {
      if (meta.toast) toast('网络错误', { icon: 'error' })
      throw new Error('网络错误')
    }
    if (errMsg && errMsg.includes('request:fail')) {
      if (meta.toast) toast('请求错误：未知', { icon: 'error' })
      throw new Error('请求错误：未知')
    }

    // 仅已登录请求的 401 才按登录过期处理
    if (statusCode === 401) {
      if (isAuthenticatedRequest(response.config)) {
        navigateToLogin()
        throw new Error('登录过期，请重新登录')
      }

      const message = rawData?.msg || '请求未授权'
      if (meta.toast) toast(message, { icon: 'error' })
      throw new Error(message)
    }

    // HTTP 状态码异常
    if (!(statusCode >= 200 && statusCode < 300)) {
      const errorMessage = `请求错误[${statusCode}]`
      if (meta.toast) toast(errorMessage, { icon: 'error' })
      throw new Error(`${errorMessage}：${errMsg}`)
    }

    // 2xx 空响应（如 204）直接返回 undefined
    if (rawData == null || rawData === '') {
      return undefined
    }

    // 业务码 2001 表示登录过期
    if (rawData?.code === 2001) {
      navigateToLogin()
      throw new Error('登录过期，请重新登录')
    } else if (rawData?.code !== 200 && rawData?.code !== 0) {
      const message = rawData?.msg || '请求失败'
      if (meta.toast) toast(message, { icon: 'error' })
      throw new Error(message)
    }

    // 成功时只返回业务数据
    return rawData.data
  }
}

export { httpInterceptor }
```

> 2xx 空响应（如 204/空 body）会直接返回 `undefined`，不进入业务码判断。`meta.auth: false` 用于登录等公开接口：不注入 `token/uid`，401 也不会触发登录过期流程；`http.get/post` 传入绝对 URL 时同样按未登录请求处理。

### 1.6 使用示例

```typescript
// 在组件、页面或 API 文件中使用
import { http } from '@/utils/request'

// GET 请求
const userInfo = await http.get('/app/user/getUserInfo')

// POST 请求（第三个参数为额外配置）
const result = await http.post(
  '/app/user/login',
  {
    account: '18818868688',
    code: '123456'
  },
  {
    meta: { loading: true, loadingText: '登录中...', auth: false }
  }
)

// 关闭自动 loading 与错误 toast，由业务自行处理
await http.post('/app/user/silent', payload, {
  meta: { loading: false, toast: false }
})

// 文件上传（content-type 由平台自动生成，无需手动设置）
const avatarUrl = await http.upload<string>('/app/user/updateUserAvatar', {
  filePath: tempFilePath,
  name: 'avatarFile',
  meta: { loading: true, loadingText: '上传中...' }
})
```

---

## 2. Pinia 状态管理

### 2.1 安装方式

Pinia 已在 `package.json` 中声明，安装依赖时自动安装：

```json
{
  "dependencies": {
    "pinia": "^3.0.3",
    "pinia-plugin-persistedstate": "^4.7.1" // 状态持久化插件
  }
}
```

> persistedstate v4 变更：`paths` 改为 `pick`，`beforeRestore` / `afterRestore` 改为 `beforeHydrate` / `afterHydrate`。默认 storage 为 `window.localStorage`，小程序端必须像本项目一样传入基于 `uni.setStorageSync` / `uni.getStorageSync` 的自定义 storage，否则运行时会报错。

### 2.2 配置步骤

**步骤 1：在 main.ts 中注册 Pinia**

```typescript
// src/main.ts
import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate' // 导入持久化插件
import App from './App.vue'

export function createApp() {
  const app = createSSRApp(App)

  // 创建 Pinia 实例
  const pinia = createPinia()

  // 安装持久化插件（用于自动保存状态到本地存储）
  pinia.use(piniaPluginPersistedstate)

  // 将 Pinia 挂载到 Vue 应用
  app.use(pinia)

  return { app, pinia }
}
```

> 实际 `src/main.ts` 还注册了全局插件和 `app.config.errorHandler`，完整内容见 [5.2 注册全局插件](#52-注册全局插件)。

### 2.3 创建 Store

**示例 1：计数器 Store（`src/stores/counter.ts`）**

```typescript
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// defineStore 接收两个参数：
// 1. store 名称（必须唯一）
// 2. setup 函数（返回状态和方法）
export const useCounterStore = defineStore('counter', () => {
  // ============ 状态定义 ============
  const count = ref(0)

  // ============ 计算属性 ============
  const doubleCount = computed(() => count.value * 2)

  // ============ 方法定义 ============
  function increment() {
    count.value++
  }

  function decrement() {
    count.value--
  }

  function reset() {
    count.value = 0
  }

  function incrementBy(amount: number) {
    count.value += amount
  }

  // 返回需要暴露的状态和方法
  return { count, doubleCount, increment, decrement, reset, incrementBy }
})
```

**示例 2：用户 Store（带持久化，`src/stores/user.ts`）**

```typescript
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { UserInfo } from '@/api/types'

// userInfo 只保存资料字段，token 单独存储，避免重复
type UserProfile = Omit<UserInfo, 'token'>

export const useUserStore = defineStore(
  'user',
  () => {
    // ============ 状态定义 ============
    const token = ref('')
    const userInfo = ref<UserProfile>({
      userId: 0,
      nickname: '未登录',
      avatarUrl: '',
      phone: ''
    })

    // ============ 计算属性 ============
    // 判断是否已登录
    const isLoggedIn = computed(() => !!token.value)

    // 欢迎语
    const welcomeText = computed(() => {
      if (isLoggedIn.value) {
        return `欢迎回来, ${userInfo.value.nickname}!`
      }
      return '请先登录'
    })

    // ============ 方法定义 ============
    // 合并服务端返回的资料，不会覆盖 token
    function updateProfile(info: Partial<UserProfile>) {
      userInfo.value = {
        userId: info.userId ?? userInfo.value.userId,
        nickname: info.nickname ?? userInfo.value.nickname,
        avatarUrl: info.avatarUrl ?? userInfo.value.avatarUrl,
        phone: info.phone ?? userInfo.value.phone
      }
    }

    function login(newToken: string, info: Partial<UserProfile> = {}) {
      token.value = newToken
      updateProfile(info)
    }

    function logout() {
      token.value = ''
      userInfo.value = {
        userId: 0,
        nickname: '未登录',
        avatarUrl: '',
        phone: ''
      }
    }

    function updateName(newName: string) {
      userInfo.value.nickname = newName
    }

    function updateAvatar(newAvatarUrl: string) {
      userInfo.value.avatarUrl = newAvatarUrl
    }

    // ============ 返回暴露的内容 ============
    return {
      token,
      userInfo,
      isLoggedIn,
      welcomeText,
      login,
      logout,
      updateProfile,
      updateName,
      updateAvatar
    }
  },
  {
    // ============ 持久化配置 ============
    persist: {
      storage: {
        // 使用 uni.setStorageSync/uni.getStorageSync 进行持久化
        getItem(key: string) {
          return uni.getStorageSync(key)
        },
        setItem(key: string, value: any) {
          uni.setStorageSync(key, value)
        }
      }
    }
  }
)
```

### 2.4 Store 导出

所有 Store 在 `src/stores/index.ts` 中统一导出：

```typescript
export { useCounterStore } from './counter'
export { useUserStore } from './user'
export { useCartStore } from './cart'
```

### 2.5 使用方式

**在 Vue 组件中使用**：

```vue
<template>
  <view class="user-info">
    <text>{{ userStore.welcomeText }}</text>
    <wd-button v-if="!userStore.isLoggedIn" @click="handleLogin">登录</wd-button>
    <wd-button v-else @click="handleLogout">退出</wd-button>
  </view>
</template>

<script setup lang="ts">
// 导入 Store
import { useUserStore } from '@/stores'
import { http } from '@/utils/request'

// 获取 Store 实例
const userStore = useUserStore()

// 使用状态
console.log('当前用户:', userStore.userInfo)
console.log('是否登录:', userStore.isLoggedIn)

// 调用方法
async function handleLogin() {
  // 模拟登录请求
  const loginResult = await http.post('/api/login', { username: 'admin', password: '123' })

  // 更新状态
  userStore.login(loginResult.token, {
    userId: loginResult.userId,
    nickname: loginResult.nickname,
    avatarUrl: loginResult.avatarUrl
  })
}

function handleLogout() {
  userStore.logout()
}
</script>
```

**在非组件文件中使用**：

```typescript
// 在 API 文件中获取 token
import { useUserStore } from '@/stores'

const userStore = useUserStore()

function getAuthorizationHeader() {
  return {
    token: userStore.token,
    uid: userStore.userInfo.userId
  }
}
```

---

## 3. 路由管理

### 3.1 封装原理

路由工具 `src/utils/router.ts` 基于 `pages.json` 自动构建路由映射表，支持通过页面 `name` 属性进行跳转，无需手动写完整路径。跳转名称受 `RouteName` 联合类型约束，未命中时会在控制台输出错误，并触发 `fail`/`complete` 回调。

### 3.2 配置步骤

**步骤 1：在 pages.json 中配置页面名称**

```json
{
  "pages": [
    {
      "path": "pages/tab-bar/index/index",
      "name": "index",
      "style": {
        "navigationBarTitleText": "首页"
      }
    },
    {
      "path": "pages/pinia-demo/pinia-demo",
      "name": "pinia-demo", // 必须配置 name 属性
      "style": {
        "navigationBarTitleText": "Pinia 状态管理"
      }
    },
    {
      "path": "pages/http-demo/http-demo",
      "name": "http-demo",
      "style": {
        "navigationBarTitleText": "HTTP 请求演示"
      }
    }
  ],
  "tabBar": {
    "list": [
      {
        "pagePath": "pages/tab-bar/index/index",
        "text": "首页",
        "iconPath": "static/images/tabbar/home.png",
        "selectedIconPath": "static/images/tabbar/home-active.png"
      }
    ]
  }
}
```

> `name` 配置在 `pages`（或分包 `pages`）中，`tabBar.list` 不需要 `name`。

**步骤 2：在 `ROUTE_NAMES` 中登记页面名称**

```typescript
// src/utils/router.ts
export const ROUTE_NAMES = ['index', 'login', 'new-page'] as const
export type RouteName = (typeof ROUTE_NAMES)[number]
```

新增页面后同步维护该数组，TypeScript 会在调用 `navigateTo` 等方法时校验名称；测试会检查它与 `pages.json` 中配置的 `name` 是否一致。

### 3.3 封装实现

```typescript
// src/utils/router.ts

// 导入 pages.json 配置
import pagesJson from '../pages.json'

// 页面配置接口定义
interface PageConfig {
  path: string
  name?: string
  style?: Record<string, unknown>
}

interface PagesConfig {
  pages: PageConfig[]
  subPackages?: Array<{
    root: string
    pages: PageConfig[]
  }>
}

const pagesConfig = pagesJson as PagesConfig

// 页面名称联合类型：新增页面时同步维护
export const ROUTE_NAMES = [
  'index',
  'me',
  'login',
  'pinia-demo',
  'wot-demo',
  'auto-import-demo',
  'http-demo',
  'audio-demo',
  'userInfo'
] as const
export type RouteName = (typeof ROUTE_NAMES)[number]

// 路由映射表：name -> path
const routeMap = new Map<string, string>()

/**
 * 构建路由映射表
 * 自动从 pages.json 中读取所有页面的 name 和 path
 */
function buildRouteMap() {
  // 遍历普通页面
  pagesConfig.pages.forEach((page) => {
    if (page.name) {
      routeMap.set(page.name, '/' + page.path)
    }
  })

  // 遍历分包页面（如果有）
  pagesConfig.subPackages?.forEach((subPkg) => {
    subPkg.pages.forEach((page) => {
      if (page.name) {
        routeMap.set(page.name, `/${subPkg.root}/${page.path}`)
      }
    })
  })
}

// 初始化路由映射
buildRouteMap()

/**
 * 根据名称获取路径
 * @param name 页面名称
 * @returns 页面路径或 undefined
 */
export function getPathByName(name: string): string | undefined {
  return routeMap.get(name)
}

// 导航选项接口
interface NavigateOptions {
  query?: Record<string, string | number> // URL 参数
  success?: () => void // 成功回调
  fail?: (err: Error) => void // 失败回调
  complete?: () => void // 完成回调
}

/**
 * 构建带参数的 URL
 * @param path 页面路径
 * @param query 查询参数
 * @returns 完整 URL
 */
function buildUrl(path: string, query?: Record<string, string | number>): string {
  if (!query) return path
  const params = Object.entries(query)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&')
  return `${path}?${params}`
}

/**
 * 解析路由，未命中时输出错误并触发回调
 * @returns 页面路径或 undefined
 */
function resolvePath(name: RouteName, options: NavigateOptions): string | undefined {
  const path = routeMap.get(name)
  if (!path) {
    const error = new Error(`Route not found: ${name}`)
    console.error(error.message)
    options.fail?.(error)
    options.complete?.()
  }
  return path
}

/**
 * 保留当前页面，跳转到应用内的某个页面
 * @param name 页面名称
 * @param options 导航选项
 */
export function navigateTo(name: RouteName, options: NavigateOptions = {}) {
  const path = resolvePath(name, options)
  if (!path) return

  uni.navigateTo({
    url: buildUrl(path, options.query),
    success: options.success,
    fail: (err) => options.fail?.(new Error(err.errMsg || 'Navigation failed')),
    complete: options.complete
  })
}

/**
 * 关闭当前页面，跳转到应用内的某个页面
 * @param name 页面名称
 * @param options 导航选项
 */
export function redirectTo(name: RouteName, options: NavigateOptions = {}) {
  const path = resolvePath(name, options)
  if (!path) return

  uni.redirectTo({
    url: buildUrl(path, options.query),
    success: options.success,
    fail: (err) => options.fail?.(new Error(err.errMsg || 'Redirect failed')),
    complete: options.complete
  })
}

/**
 * 跳转到 tabBar 页面，并关闭其他所有非 tabBar 页面
 * @param name 页面名称
 * @param options 导航选项（无 query 参数）
 */
export function switchTab(name: RouteName, options: Omit<NavigateOptions, 'query'> = {}) {
  const path = resolvePath(name, options)
  if (!path) return

  uni.switchTab({
    url: path,
    success: options.success,
    fail: (err) => options.fail?.(new Error(err.errMsg || 'Switch tab failed')),
    complete: options.complete
  })
}

/**
 * 关闭所有页面，打开应用内的某个页面
 * @param name 页面名称
 * @param options 导航选项
 */
export function reLaunch(name: RouteName, options: NavigateOptions = {}) {
  const path = resolvePath(name, options)
  if (!path) return

  uni.reLaunch({
    url: buildUrl(path, options.query),
    success: options.success,
    fail: (err) => options.fail?.(new Error(err.errMsg || 'ReLaunch failed')),
    complete: options.complete
  })
}

/**
 * 返回上一页
 * @param delta 返回的页数，默认 1
 */
export function navigateBack(delta = 1) {
  uni.navigateBack({ delta })
}

/**
 * 组合式函数，返回所有路由方法
 * @returns 路由方法对象
 */
export function useRouter() {
  return {
    navigateTo,
    redirectTo,
    switchTab,
    reLaunch,
    navigateBack,
    getPathByName
  }
}
```

> 完整实现中导航方法统一挂在 `router` 对象上，同时通过 `export const navigateTo = router.navigateTo` 等形式提供具名导出；`useRouter()` 返回该对象。

### 3.4 使用示例

```typescript
// 方式一：直接导入使用
import { navigateTo, switchTab, redirectTo, reLaunch, navigateBack } from '@/utils/router'

// 跳转到普通页面（带参数）
navigateTo('pinia-demo', {
  query: { id: 1, name: 'test' },
  success: () => console.log('跳转成功'),
  fail: (err) => console.error('跳转失败:', err)
})

// 跳转到 TabBar 页面（无参数）
switchTab('index')

// 重定向（关闭当前页）
redirectTo('login')

// 关闭所有页面，打开新页面
reLaunch('index')

// 返回上一页
navigateBack()

// 方式二：使用组合式函数
const router = useRouter()
router.navigateTo('http-demo')
```

---

## 4. 自动导入

### 4.1 安装配置

自动导入由 `unplugin-auto-import` 和 `unplugin-vue-components` 两个 Vite 插件实现，已在 `package.json` 中声明：

```json
{
  "devDependencies": {
    "unplugin-auto-import": "^21.0.0",
    "unplugin-vue-components": "^32.0.0"
  }
}
```

### 4.2 Vite 配置

在 `vite.config.ts` 中配置自动导入：

```typescript
import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

export default async () => {
  // 动态导入 ESM 模块（避免 CommonJS/ESM 兼容问题）
  const AutoImport = await import('unplugin-auto-import/vite').then((m) => m.default || m)
  const Components = await import('unplugin-vue-components/vite').then((m) => m.default || m)
  const path = await import('path').then((m) => m.default || m)

  return defineConfig({
    plugins: [
      uni(), // UniApp 插件

      // ============ 自动导入配置 ============
      AutoImport({
        // 需要自动导入的模块
        imports: [
          // 1. Vue 核心 API（ref, reactive, computed 等）
          'vue',

          // 2. UniApp 生命周期钩子
          {
            '@dcloudio/uni-app': [
              'onLoad', // 页面加载完成
              'onShow', // 页面显示
              'onReady', // 页面初次渲染完成
              'onHide', // 页面隐藏
              'onUnload', // 页面卸载
              'onPullDownRefresh', // 下拉刷新
              'onReachBottom', // 触底加载
              'onShareAppMessage', // 分享
              'onPageScroll', // 页面滚动
              'onTabItemTap' // Tab 点击
            ]
          },

          // 3. 自定义 API 模块
          {
            '@/api': ['userApi'] // 自动导入 API 模块
          },

          // 4. 路由工具函数
          {
            '@/utils/router': ['navigateTo', 'redirectTo', 'switchTab', 'reLaunch', 'navigateBack']
          }
        ],

        // 生成类型声明文件（用于 TypeScript 类型提示）
        dts: 'src/auto-imports.d.ts',
        // 重新生成时覆盖旧声明，避免已删除的导入残留
        dtsMode: 'overwrite',

        // 生成 ESLint 配置（解决 no-undef 警告）
        eslintrc: {
          enabled: true,
          filepath: './.eslintrc-auto-import.json'
        }
      }),

      // ============ 组件自动导入配置 ============
      Components({
        // 组件搜索目录
        dirs: ['src/components'],

        // 自定义组件解析器
        resolvers: [
          (name: string) => {
            // 以 c- 开头的组件自动从 src/components 目录导入
            if (name.startsWith('c-')) {
              return {
                name: 'default', // 默认导出
                from: path.resolve(__dirname, `src/components/${name}.vue`),
                sideEffects: null
              }
            }
          }
        ],

        // 生成组件类型声明文件
        dts: 'src/components.d.ts',

        // 深度搜索（包括子目录）
        deep: true,

        // 支持的文件扩展名
        extensions: ['vue']
      })
    ],

    // 路径别名配置
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src')
      }
    }
  })
}
```

### 4.3 自动导入的内容

| 类型                | 模块                | 自动导入的内容                                                  |
| ------------------- | ------------------- | --------------------------------------------------------------- |
| **Vue API**         | `vue`               | ref, reactive, computed, watch, onMounted, onUnmounted 等       |
| **UniApp 生命周期** | `@dcloudio/uni-app` | onLoad, onShow, onReady, onHide, onUnload, onPullDownRefresh 等 |
| **API 模块**        | `@/api`             | userApi                                                         |
| **路由工具**        | `@/utils/router`    | navigateTo, redirectTo, switchTab, reLaunch, navigateBack       |
| **组件**            | `src/components`    | 所有以 `c-` 开头的 `.vue` 文件                                  |

### 4.4 使用示例

**自动导入 Vue API**：

```typescript
// 无需 import，直接使用
const count = ref(0)
const doubled = computed(() => count.value * 2)
watch(count, (newVal) => console.log('count changed:', newVal))
```

**自动导入 UniApp 生命周期**：

```typescript
// 无需 import，直接使用
onLoad((options) => {
  console.log('页面加载完成', options)
})

onShow(() => {
  console.log('页面显示')
})

onPullDownRefresh(() => {
  console.log('下拉刷新')
  // 刷新数据...
  uni.stopPullDownRefresh()
})
```

**自动导入 API**：

```typescript
// 无需 import，直接使用 userApi
const user = await userApi.login({ username: 'admin', password: '123' })
```

**自动导入路由**：

```typescript
// 无需 import，直接使用导航函数
navigateTo('pinia-demo')
switchTab('index')
```

**自动导入组件**：

```vue
<template>
  <!-- 无需 import，直接使用 c- 开头的组件 -->
  <c-test-card title="测试卡片" />
  <c-audio-player-demo />
</template>
```

### 4.5 类型声明文件

自动导入会生成两个类型声明文件：

1. **`src/auto-imports.d.ts`** - 自动导入 API 的类型声明
2. **`src/components.d.ts`** - 自动导入组件的类型声明

这两个文件会自动更新，无需手动修改。

---

## 5. 全局配置

### 5.1 全局工具挂载

全局工具在 `src/utils/global/index.ts` 中统一管理，通过 Vue 插件机制挂载到全局。

```typescript
// src/utils/global/index.ts

import type { App } from 'vue'
import versionUtils from './version' // 版本管理工具
import toolUtils from './tool' // 通用工具函数
import constConfig from './const' // 常量配置
import audioUtils from './audio' // 音频工具
import routerUtils from '../router' // 路由工具

// ============ TypeScript 类型增强 ============

// 增强 Vue 组件实例类型
declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $t: typeof toolUtils // 通用工具
    $version: typeof versionUtils // 版本工具
    $const: typeof constConfig // 常量配置
    $audio: typeof audioUtils // 音频工具
  }
}

// 增强 uni 对象类型
declare global {
  interface Uni {
    $gversion: typeof versionUtils
    $gtool: typeof toolUtils
    $gconst: typeof constConfig
    $gaudio: typeof audioUtils
    $grouter: typeof routerUtils
  }
}

// ============ 全局插件定义 ============
export default {
  install(app: App) {
    // 方式一：挂载到 Vue 全局属性（需通过 getCurrentInstance().proxy 访问）
    app.config.globalProperties.$t = toolUtils
    app.config.globalProperties.$version = versionUtils
    app.config.globalProperties.$const = constConfig
    app.config.globalProperties.$audio = audioUtils

    // 方式二：挂载到 uni 对象（推荐，直接通过 uni.$gxxx 访问）
    if (typeof uni !== 'undefined') {
      uni.$gversion = versionUtils
      uni.$gtool = toolUtils
      uni.$gconst = constConfig
      uni.$gaudio = audioUtils
      uni.$grouter = routerUtils
    } else {
      console.warn('uni 对象不存在，无法挂载工具到 uni')
    }
  }
}

// 按需导出各模块
export { versionUtils, toolUtils, constConfig, audioUtils, routerUtils }
```

### 5.2 注册全局插件

在 `main.ts` 中注册全局插件：

```typescript
// src/main.ts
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

  // 注册全局工具插件
  app.use(globalPlugins)

  return { app, pinia }
}
```

### 5.3 全局工具详解

#### 5.3.1 版本管理工具（`src/utils/global/version.ts`）

| 方法                      | 功能                   | 参数 | 返回值                           |
| ------------------------- | ---------------------- | ---- | -------------------------------- |
| `getMiniProgramVersion()` | 获取小程序版本         | 无   | `string` (develop/trial/release) |
| `isDevOrTrialVersion()`   | 判断是否为开发或体验版 | 无   | `boolean`                        |
| `checkUpdate()`           | 检查小程序更新         | 无   | `void`                           |

**使用示例**：

```typescript
// 在组件中
uni.$gversion.checkUpdate()

// 或通过导入使用
import { versionUtils } from '@/utils/global'
versionUtils.checkUpdate()
```

#### 5.3.2 通用工具函数（`src/utils/global/tool.ts`）

| 方法               | 功能             | 参数                               | 返回值                |
| ------------------ | ---------------- | ---------------------------------- | --------------------- |
| `toUpperCase(arg)` | 字符串转大写     | `arg: string \| null \| undefined` | `string \| undefined` |
| `copyData(data)`   | 复制文本到剪贴板 | `data: string`                     | `void`                |

**使用示例**：

```typescript
// 转大写
const result = uni.$gtool.toUpperCase('hello') // 'HELLO'

// 复制文本
uni.$gtool.copyData('需要复制的内容') // 弹出"复制成功"提示
```

#### 5.3.3 常量配置（`src/utils/global/const.ts`）

| 常量               | 值                   | 说明                         |
| ------------------ | -------------------- | ---------------------------- |
| `IMAGES.SHARE_URL` | `'/static/logo.png'` | 分享图片地址（本地静态资源） |

**使用示例**：

```typescript
const shareUrl = uni.$gconst.IMAGES.SHARE_URL
```

#### 5.3.4 音频工具（`src/utils/global/audio.ts`）

| 方法                         | 功能             | 参数                                  | 返回值          |
| ---------------------------- | ---------------- | ------------------------------------- | --------------- |
| `createAudio(audioId, src)`  | 创建音频实例     | `audioId: string`, `src: string`      | `Promise<void>` |
| `play(audioId)`              | 播放音频         | `audioId: string`                     | `void`          |
| `pause(audioId)`             | 暂停播放         | `audioId: string`                     | `void`          |
| `stop(audioId)`              | 停止播放         | `audioId: string`                     | `void`          |
| `seek(audioId, position)`    | 跳转到指定位置   | `audioId: string`, `position: number` | `void`          |
| `setVolume(audioId, volume)` | 设置音量         | `audioId: string`, `volume: number`   | `void`          |
| `setLoop(audioId, loop)`     | 设置循环播放     | `audioId: string`, `loop: boolean`    | `void`          |
| `getDuration(audioId)`       | 获取音频时长     | `audioId: string`                     | `number`        |
| `getCurrentTime(audioId)`    | 获取当前播放时间 | `audioId: string`                     | `number`        |
| `isPaused(audioId)`          | 判断是否暂停     | `audioId: string`                     | `boolean`       |
| `destroyAudio(audioId)`      | 销毁音频实例     | `audioId: string`                     | `void`          |

**使用示例**：

```typescript
// 创建并播放音频
await uni.$gaudio.createAudio('bgm', '/static/sound/sound1.aac')
uni.$gaudio.play('bgm')

// 设置音量
uni.$gaudio.setVolume('bgm', 0.5)

// 暂停播放
uni.$gaudio.pause('bgm')

// 销毁音频
uni.$gaudio.destroyAudio('bgm')
```

### 5.4 全局工具使用方式对比

| 使用方式                 | 代码示例                                                                 | 适用场景                             |
| ------------------------ | ------------------------------------------------------------------------ | ------------------------------------ |
| **uni 对象方式**（推荐） | `uni.$gtool.copyData('text')`                                            | 任意地方（组件、工具函数、API 文件） |
| **Vue 全局属性**         | `getCurrentInstance()?.proxy?.$t.copyData('text')`                       | 仅在 Vue 组件中                      |
| **按需导入**             | `import { toolUtils } from '@/utils/global'; toolUtils.copyData('text')` | 需要树摇优化的场景                   |

---

## 多端构建命令

### H5 端

| 命令                     | 描述                         |
| ------------------------ | ---------------------------- |
| `pnpm run dev:h5`        | H5 开发模式（默认端口 5173） |
| `pnpm run build:h5`      | H5 生产构建                  |
| `pnpm run dev:h5:ssr`    | H5 SSR 开发模式              |
| `pnpm run build:h5:ssr`  | H5 SSR 生产构建              |
| `pnpm run dev:h5:test`   | H5 测试环境开发              |
| `pnpm run build:h5:test` | H5 测试环境构建              |

### 小程序端

| 命令                        | 描述                 |
| --------------------------- | -------------------- |
| `pnpm run dev:mp-weixin`    | 微信小程序开发       |
| `pnpm run build:mp-weixin`  | 微信小程序构建       |
| `pnpm run dev:mp-alipay`    | 支付宝小程序开发     |
| `pnpm run build:mp-alipay`  | 支付宝小程序构建     |
| `pnpm run dev:mp-baidu`     | 百度小程序开发       |
| `pnpm run build:mp-baidu`   | 百度小程序构建       |
| `pnpm run dev:mp-qq`        | QQ 小程序开发        |
| `pnpm run build:mp-qq`      | QQ 小程序构建        |
| `pnpm run dev:mp-toutiao`   | 头条小程序开发       |
| `pnpm run build:mp-toutiao` | 头条小程序构建       |
| `pnpm run dev:mp-jd`        | 京东小程序开发       |
| `pnpm run build:mp-jd`      | 京东小程序构建       |
| `pnpm run dev:mp-xhs`       | 小红书小程序开发     |
| `pnpm run build:mp-xhs`     | 小红书小程序构建     |
| `pnpm run dev:mp-harmony`   | HarmonyOS 小程序开发 |
| `pnpm run build:mp-harmony` | HarmonyOS 小程序构建 |

### 快应用

| 命令                                     | 描述           |
| ---------------------------------------- | -------------- |
| `pnpm run dev:quickapp-webview`          | 快应用开发     |
| `pnpm run build:quickapp-webview`        | 快应用构建     |
| `pnpm run dev:quickapp-webview-huawei`   | 华为快应用开发 |
| `pnpm run build:quickapp-webview-huawei` | 华为快应用构建 |

---

## 开发规范

### 组件命名

- **公共组件**：`c-` 前缀 + kebab-case，如 `c-test-card.vue`、`c-audio-player-demo.vue`（自动导入）
- **页面组件**：放在 `src/pages/` 对应目录下，使用 kebab-case，如 `audio-demo.vue`

### 目录结构规范

| 目录              | 用途            | 说明                |
| ----------------- | --------------- | ------------------- |
| `src/pages/`      | 页面目录        | 每个页面一个子目录  |
| `src/components/` | 公共组件        | `c-` 前缀自动导入   |
| `src/api/`        | API 接口        | 按模块划分          |
| `src/stores/`     | Pinia Store     | 每个 Store 一个文件 |
| `src/utils/`      | 工具函数        | 通用工具和业务工具  |
| `src/types/`      | TypeScript 类型 | 全局类型定义        |

### TypeScript 规范

- 对象结构优先用 `interface`（便于扩展与合并），联合类型、函数类型、工具类型用 `type`
- 为导出的函数、Store 状态、API 返回值添加类型；能推断的局部变量不必重复标注
- 使用 `@/` 路径别名引用项目文件
- 导入类型时使用 `import type`，避免把类型带入运行时
- 禁止为了省事到处写 `any`；确需使用时集中处理并补注释

---

## Git 提交规范

提交信息由 commitlint 强制校验，格式遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：

```text
<type>(<scope>): <subject>
```

- `type`：必填，提交类型，见下表
- `scope`：可选，影响范围，如 `login`、`http`、`router`
- `subject`：必填，一句话说明做了什么
- 使用英文冒号 `:`，冒号后空一格
- 整个标题不超过 100 个字符

### 提交类型

| type       | 含义                         | 示例                                           |
| ---------- | ---------------------------- | ---------------------------------------------- |
| `feat`     | 新功能                       | `feat(login): 新增短信验证码登录`              |
| `fix`      | 修复 bug                     | `fix(http): 修复空响应被当作业务失败`          |
| `docs`     | 仅修改文档                   | `docs: 补充新手上手与配置说明`                 |
| `style`    | 不影响逻辑的格式调整         | `style: 按 Prettier 规则格式化`                |
| `refactor` | 重构（不新增功能、不修 bug） | `refactor(router): 收敛路由名称到 ROUTE_NAMES` |
| `perf`     | 性能优化                     | `perf(audio): 减少播放进度刷新频率`            |
| `test`     | 新增或修改测试               | `test(request): 补充 401 处理用例`             |
| `build`    | 构建系统或依赖变更           | `build(deps): 升级 Wot UI 到 2.3.2`            |
| `ci`       | CI 配置变更                  | `ci: 增加微信小程序构建检查`                   |
| `chore`    | 杂项（不改源码和测试）       | `chore: 移除未使用的静态资源`                  |
| `revert`   | 回滚某次提交                 | `revert: 回滚 feat(login) 提交`                |

### scope 建议

scope 用小写英文，常见取值：`login`、`me`、`http`、`router`、`store`、`audio`、`wot`、`deps`；不确定时可以省略，直接 `fix: 修复 xxx`。

### 标题写法

- 不要只写“更新”“修改”；中文结尾不加句号，英文不以大写字母开头（`subject-case` 会拦截 `Add login page`）。
- 细节较多时空一行写 body；破坏性变更在 type 后加 `!`，或写 `BREAKING CHANGE:` footer。

```text
fix(http): 修正 401 跳转逻辑

登录接口返回 401 时不再触发全局登录过期跳转。
```

### Husky 钩子

`pnpm install` 会自动安装钩子：

- `pre-commit`：`lint-staged` 只处理暂存文件，对 JS/TS/Vue 执行 `eslint --fix`，对 JSON/MD/样式执行 Prettier。
- `commit-msg`：`commitlint` 校验提交信息，不合规直接拒绝。

自动修复后会重新暂存；钩子未触发时执行 `pnpm exec husky`。不要用 `--no-verify` 绕过检查。

### 常见报错

| 报错信息                                             | 原因                                         | 解决                                               |
| ---------------------------------------------------- | -------------------------------------------- | -------------------------------------------------- |
| `subject may not be empty` / `type may not be empty` | 提交信息缺少 `<type>:`，例如只写了“修改组件” | 改成 `refactor(wot): 将组件库替换为 Wot UI`        |
| `type must be one of [...]`                          | 使用了不支持的 type                          | 从上面的类型表中选一个                             |
| `subject-full-stop`                                  | 标题结尾有英文句号 `.`                       | 去掉结尾的 `.`（中文句号不会被拦截，但也不建议加） |
| `subject-case`                                       | 英文标题以大写字母开头                       | 改成小写开头，如 `add login page`                  |
| `header-max-length`                                  | 标题超过 100 个字符                          | 精简标题，把细节放到 body                          |
| `scope-case`                                         | scope 不是小写                               | 改成小写英文，如 `http`                            |
| pre-commit 阶段出现 ESLint 错误                      | 暂存文件存在 lint 问题                       | 执行 `pnpm lint:fix`，修复剩余问题后重新 `git add` |

### 推荐提交流程

```bash
git switch main && git pull --rebase
git switch -c feat/login-sms

pnpm lint && pnpm type-check && pnpm test
git add <本次相关文件>
git commit -m "feat(login): 新增短信验证码登录"
```

一次提交只做一件事：功能、重构、格式化不要混在一起。

---

## 注意事项

1. **微信小程序开发**：需要在微信开发者工具中打开 `dist/dev/mp-weixin` 目录
2. **H5 开发**：开发服务器默认端口为 5173
3. **环境变量**：通过 `.env.development` / `.env.test` / `.env.production` 配置，接口地址、超时和 H5 代理分别使用 `VITE_API_BASE_URL`、`VITE_API_TIMEOUT`、`VITE_PROXY_TARGET`
4. **样式文件**：使用 SCSS 编写，全局 SCSS 变量在 `src/uni.scss` 中定义；Wot UI 主题变量在 `src/App.vue` 中通过 `@use "@wot-ui/ui/styles/theme/index.scss"` 引入
5. **iOS 音频播放**：需要用户交互后才能播放，详见音频工具说明

---

## 常见问题

### Q: 如何添加新页面？

1. 在 `src/pages/` 目录下创建新页面目录（如 `new-page/`）
2. 在目录中创建 `new-page.vue` 文件
3. 在 `src/pages.json` 中添加页面配置，**必须配置 `name` 属性**：
   ```json
   {
     "pages": [
       {
         "path": "pages/new-page/new-page",
         "name": "new-page",
         "style": { "navigationBarTitleText": "新页面" }
       }
     ]
   }
   ```
4. 在 `src/utils/router.ts` 的 `ROUTE_NAMES` 中登记页面名称，TypeScript 会据此校验跳转名称
5. 如果是 TabBar 页面，还需要在 `tabBar.list` 中配置

### Q: 如何添加新的 API 接口？

1. 在 `src/api/types/` 目录下定义接口类型：
   ```typescript
   export interface NewApiResponse {
     id: number
     name: string
   }
   ```
2. 在 `src/api/` 目录下创建或更新 API 文件：
   ```typescript
   import { http } from '@/utils/request'
   import type { NewApiResponse } from './types'

   export const newApi = {
     getList: () => http.get<NewApiResponse[]>('/api/new-list'),
     create: (data: { name: string }) => http.post<NewApiResponse>('/api/new', data)
   }
   ```
3. 在 `src/api/index.ts` 中导出新的 API：
   ```typescript
   export { newApi } from './newApi'
   ```

### Q: 如何创建新的 Pinia Store？

1. 在 `src/stores/` 目录下创建新的 store 文件（如 `settings.ts`）：
   ```typescript
   import { defineStore } from 'pinia'
   import { ref } from 'vue'

   export const useSettingsStore = defineStore(
     'settings',
     () => {
       const theme = ref('light')

       function setTheme(newTheme: string) {
         theme.value = newTheme
       }

       return { theme, setTheme }
     },
     {
       persist: {
         storage: {
           getItem: (key: string) => uni.getStorageSync(key),
           setItem: (key: string, value: string) => uni.setStorageSync(key, value)
         }
       }
     }
   )
   ```
   > 不要使用 `{ persist: true }`：v4 默认写入 `window.localStorage`，小程序端没有该对象会直接报错。
2. 在 `src/stores/index.ts` 中导出新的 store：
   ```typescript
   export { useSettingsStore } from './settings'
   ```
3. 在组件中使用：
   ```typescript
   import { useSettingsStore } from '@/stores'
   const settingsStore = useSettingsStore()
   ```

### Q: 如何添加新的全局工具？

1. 在 `src/utils/global/` 目录下创建新工具文件（如 `storage.ts`）：
   ```typescript
   const storageUtils = {
     getItem: (key: string) => uni.getStorageSync(key),
     setItem: (key: string, value: any) => uni.setStorageSync(key, value),
     removeItem: (key: string) => uni.removeStorageSync(key)
   }
   export default storageUtils
   ```
2. 在 `src/utils/global/index.ts` 中导入并挂载：
   ```typescript
   import storageUtils from './storage'

   declare module '@vue/runtime-core' {
     interface ComponentCustomProperties {
       $storage: typeof storageUtils
     }
   }

   declare global {
     interface Uni {
       $gstorage: typeof storageUtils
     }
   }

   export default {
     install(app: App) {
       app.config.globalProperties.$storage = storageUtils
       if (typeof uni !== 'undefined') {
         uni.$gstorage = storageUtils
       }
     }
   }

   export { storageUtils }
   ```

---

## License

MIT
