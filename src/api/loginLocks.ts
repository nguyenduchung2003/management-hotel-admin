import { useQuery } from '@tanstack/react-query'
import type { LoginLock } from '@/types/loginLock'
import { http } from './client'

export const loginLocksKey = ['login-locks'] as const

// GET /api/admin/login-locks (user:view). Tự làm mới vì khoá tạm sinh ra và hết hạn ngoài trang này.
export function useLoginLocks() {
  return useQuery({
    queryKey: loginLocksKey,
    queryFn: async () => (await http.get<LoginLock[]>('/admin/login-locks')).data,
    refetchInterval: 60_000,
  })
}

// DELETE /api/admin/login-locks/:userId (user:update)
export async function clearLoginLock(userId: number): Promise<void> {
  await http.delete(`/admin/login-locks/${userId}`)
}
