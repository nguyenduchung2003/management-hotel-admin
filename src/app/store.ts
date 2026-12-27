import { configureStore } from '@reduxjs/toolkit'
import { registerAuthBridge } from '@/api/client'
import authReducer, { AUTH_STORAGE_KEY, loggedOut, persistAuth, readStoredAuth, sessionStarted, sessionSynced } from './slices/authSlice'
import reservationFiltersReducer from './slices/reservationFiltersSlice'
import uiReducer from './slices/uiSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    reservationFilters: reservationFiltersReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

// Chỉ lưu khi CHÍNH tab này vừa nhận token mới hoặc đăng xuất. Đổi tên / quyền thì không ghi: các tab đọc localStorage trễ
// nhau vài chục ms, ghi lại token đang giữ có thể đè lên token mới của tab khác. Tải lại trang thì /me lấy tên, quyền mới.
let lastAuth = store.getState().auth
let syncing = false
store.subscribe(() => {
  const { auth } = store.getState()
  const sameTokens = auth.token === lastAuth.token && auth.refreshToken === lastAuth.refreshToken
  lastAuth = auth
  if (!sameTokens && !syncing) persistAuth(auth)
})

/** Lấy phiên chung về tab này. Refresh token dùng một lần: tab nào còn giữ token cũ mà gửi đi là cả phiên bị thu hồi. */
function syncFromStorage() {
  const stored = readStoredAuth()
  const current = store.getState().auth
  if (!stored || (stored.token === current.token && stored.refreshToken === current.refreshToken)) return
  if (stored.user && current.user && stored.user.id !== current.user.id) {
    // Tab khác đã đăng nhập bằng tài khoản khác: tải lại để không còn dữ liệu, quyền của người trước.
    window.location.reload()
    return
  }
  syncing = true
  try {
    store.dispatch(sessionSynced(stored))
  } finally {
    syncing = false
  }
}

window.addEventListener('storage', (event) => {
  if (event.key === AUTH_STORAGE_KEY || event.key === null) syncFromStorage()
})

// API client lấy token từ store, tự refresh khi access token hết hạn và đăng xuất khi refresh thất bại.
registerAuthBridge({
  getToken: () => store.getState().auth.token,
  getRefreshToken: () => store.getState().auth.refreshToken,
  syncSession: syncFromStorage,
  onRefreshed: (session) => store.dispatch(sessionStarted(session)),
  onUnauthorized: () => store.dispatch(loggedOut()),
})
