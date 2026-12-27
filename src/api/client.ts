import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { LoginResponse } from '@/types/admin'

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8091/api'

export class ApiError extends Error {
  status: number
  /** Thân phản hồi lỗi thô (vd. Blob khi gọi với responseType 'blob'). */
  data?: unknown

  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

/** Cầu nối tới Redux (đăng ký ở app/bootstrap.ts) để tránh import vòng giữa api ↔ store. */
interface AuthBridge {
  getToken: () => string | null
  getRefreshToken: () => string | null
  /** Đọc lại phiên chung của các tab (tab khác có thể vừa làm mới token hoặc đăng xuất). */
  syncSession: () => void
  onRefreshed: (session: LoginResponse) => void
  onUnauthorized: () => void
}

let bridge: AuthBridge = {
  getToken: () => null,
  getRefreshToken: () => null,
  syncSession: () => {},
  onRefreshed: () => {},
  onUnauthorized: () => {},
}

export function registerAuthBridge(next: AuthBridge) {
  bridge = next
}

export const http = axios.create({ baseURL: API_URL, timeout: 15_000 })

http.interceptors.request.use((config) => {
  const token = bridge.getToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

/** Các endpoint phiên: 401 ở đây là sai thông tin/refresh hỏng, không được tự refresh. */
const SESSION_URLS = ['/admin/login', '/admin/refresh', '/admin/logout']

const NO_CONNECTION = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại, nếu vẫn lỗi hãy báo người quản trị hệ thống.'

/** Khoá giữa các tab (Web Locks); trình duyệt không có thì chạy luôn. */
const withCrossTabLock = <T>(task: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request('hs-admin-refresh', task) : task()

/**
 * Refresh một lần cho mọi request cùng gặp 401 (single-flight), kể cả giữa các tab — refresh token dùng một lần,
 * gửi hai lần thì lần sau bị coi là dùng lại và máy chủ thu hồi cả phiên.
 * Trả null khi phiên không còn hiệu lực; lỗi mạng, 5xx hoặc quá tần suất thì ném lỗi và giữ nguyên phiên.
 */
let refreshing: Promise<string | null> | null = null

function refreshAccessToken(staleToken: string | null): Promise<string | null> {
  refreshing ??= withCrossTabLock(async () => {
    bridge.syncSession()
    const refreshToken = bridge.getRefreshToken()
    if (!refreshToken) return null
    const token = bridge.getToken()
    if (token && token !== staleToken) return token // tab khác vừa làm mới xong
    try {
      const { data } = await axios.post<LoginResponse>(`${API_URL}/admin/refresh`, { refreshToken }, { timeout: 15_000 })
      bridge.onRefreshed(data)
      return data.accessToken
    } catch (error) {
      const response = isAxiosError<{ message?: string }>(error) ? error.response : undefined
      if (!response) throw new ApiError(0, NO_CONNECTION)
      if (response.status >= 500 || response.status === 429) {
        throw new ApiError(response.status, response.data?.message ?? `Lỗi máy chủ (${response.status}).`)
      }
      return null
    }
  }).finally(() => {
    refreshing = null
  })
  return refreshing
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!isAxiosError<{ message?: string }>(error)) return Promise.reject(error)

    if (!error.response) {
      return Promise.reject(new ApiError(0, NO_CONNECTION))
    }

    const { status, data } = error.response
    const config = error.config as RetriableConfig | undefined
    const isSessionCall = SESSION_URLS.some((url) => config?.url?.includes(url))
    if (status === 401 && config && !isSessionCall) {
      if (!config._retried) {
        config._retried = true
        const stale = String(config.headers.get('Authorization') ?? '').replace(/^Bearer /, '') || null
        const token = await refreshAccessToken(stale)
        if (token) {
          config.headers.set('Authorization', `Bearer ${token}`)
          return http.request(config)
        }
      }
      bridge.onUnauthorized()
    }
    return Promise.reject(new ApiError(status, data?.message ?? `Lỗi máy chủ (${status}).`, data))
  },
)

/** Bỏ các tham số rỗng trước khi gửi lên query string. */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>
}
