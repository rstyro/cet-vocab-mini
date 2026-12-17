export type RequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS'

export interface RequestMeta {
  toast?: boolean
  loading?: boolean
  loadingText?: string
  /**
   * 是否按已登录请求处理：注入 token/uid，并将 401 视为登录过期。
   * 登录等公开接口设为 false；绝对 URL 请求始终视为未登录。
   */
  auth?: boolean
}

export interface RequestConfig {
  baseUrl?: string
  header?: Record<string, string>
  timeout?: number
  meta?: RequestMeta
}

export interface RequestOptions extends RequestConfig {
  url: string
  method?: RequestMethod
  data?: any
}

export interface UploadOptions extends RequestConfig {
  url: string
  filePath: string
  name?: string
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
