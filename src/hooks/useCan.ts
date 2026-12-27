import { useAppSelector } from '@/app/hooks'

/**
 * Kiểm tra quyền của người đang đăng nhập (giống @PreAuthorize của be_admin: có MỘT trong các quyền là đủ).
 * Ẩn nút/menu chỉ là tiện cho người dùng — máy chủ vẫn kiểm tra quyền ở mọi API.
 */
export function useCan() {
  const permissions = useAppSelector((state) => state.auth.user?.permissions)
  return (...codes: string[]) => codes.some((code) => permissions?.includes(code) ?? false)
}

export function useCurrentUser() {
  return useAppSelector((state) => state.auth.user)
}
