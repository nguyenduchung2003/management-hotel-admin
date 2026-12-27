/** Tài khoản đang bị khoá tạm vì nhập sai mật khẩu nhiều lần. */
export interface LoginLock {
  userId: number
  lockedUntil: string
  /** true = khoá với mọi máy lạ; false = chỉ khoá ở địa chỉ mạng đã nhập sai. */
  everywhere: boolean
}
