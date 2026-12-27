import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AdminUser, LoginResponse } from '@/types/admin'

/**
 * Phiên quản trị: access token ngắn hạn (5 phút) + refresh token dùng một lần (7 ngày).
 * Lưu localStorage chỉ tạm chấp nhận; trước production nên giữ refresh token trong cookie httpOnly.
 */
export interface AuthState {
  token: string | null
  refreshToken: string | null
  user: AdminUser | null
}

export const AUTH_STORAGE_KEY = 'hs_admin_auth'
const EMPTY: AuthState = { token: null, refreshToken: null, user: null }

/** Phiên đang lưu trong trình duyệt (chung cho mọi tab); null = không đọc được localStorage. */
export function readStoredAuth(): AuthState | null {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
  } catch {
    return null
  }
  try {
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuthState>
      // Phiên định dạng cũ (token tĩnh + staff) không có refresh token → bắt đăng nhập lại.
      if (typeof parsed.token === 'string' && typeof parsed.refreshToken === 'string' && Array.isArray(parsed.user?.permissions)) {
        return {
          token: parsed.token,
          refreshToken: parsed.refreshToken,
          user: parsed.user,
        }
      }
    }
  } catch {
    // Dữ liệu hỏng → coi như chưa đăng nhập
  }
  return EMPTY
}

export function persistAuth(state: AuthState): void {
  try {
    if (state.token) window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state))
    else window.localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // bỏ qua
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState: () => readStoredAuth() ?? EMPTY,
  reducers: {
    /** Đăng nhập, refresh hoặc đổi mật khẩu: máy chủ trả cặp token mới kèm thông tin người dùng. */
    sessionStarted(state, action: PayloadAction<LoginResponse>) {
      state.token = action.payload.accessToken
      state.refreshToken = action.payload.refreshToken
      state.user = action.payload.user
    },
    userUpdated(state, action: PayloadAction<AdminUser>) {
      if (state.token) state.user = action.payload
    },
    /** Tab khác vừa đăng nhập, làm mới token hoặc đăng xuất: dùng theo phiên chung. */
    sessionSynced(_state, action: PayloadAction<AuthState>) {
      return action.payload
    },
    loggedOut() {
      return EMPTY
    },
  },
})

export const { sessionStarted, sessionSynced, userUpdated, loggedOut } = authSlice.actions
export default authSlice.reducer
