import { useQuery } from '@tanstack/react-query'
import type { GuestDocumentLog, StayDeclaration, StayGuestInput, StayGuests } from '@/types/stayGuest'
import { ApiError, http } from './client'
import { keys } from './queries'

export const stayGuestKeys = {
  // Nằm dưới `reservations` để nhận / trả / huỷ đơn là làm mới theo
  list: (code: string) => [...keys.reservations, 'stay-guests', code] as const,
  logs: (code: string) => [...keys.reservations, 'stay-guests', code, 'logs'] as const,
  declaration: [...keys.reservations, 'stay-declaration'] as const,
}

const path = (code: string) => `/admin/reservations/${encodeURIComponent(code)}/stay-guests`

export const useStayGuests = (code: string, enabled = true) =>
  useQuery({
    queryKey: stayGuestKeys.list(code),
    queryFn: () => http.get<StayGuests>(path(code)).then((r) => r.data),
    enabled: enabled && code !== '',
  })

export const useGuestDocumentLogs = (code: string, enabled: boolean) =>
  useQuery({
    queryKey: stayGuestKeys.logs(code),
    queryFn: () => http.get<GuestDocumentLog[]>(`${path(code)}/logs`).then((r) => r.data),
    enabled,
  })

export const useStayDeclaration = (date: string) =>
  useQuery({
    queryKey: [...stayGuestKeys.declaration, date],
    queryFn: () => http.get<StayDeclaration>('/admin/stay-declarations', { params: { date } }).then((r) => r.data),
  })

export const saveStayGuest = (code: string, id: number | null, input: StayGuestInput) =>
  (id === null ? http.post<StayGuests>(path(code), input) : http.put<StayGuests>(`${path(code)}/${id}`, input)).then((r) => r.data)

export const deleteStayGuest = (code: string, id: number) => http.delete<StayGuests>(`${path(code)}/${id}`).then((r) => r.data)

/** Số đầy đủ: không đi qua bộ nhớ đệm của React Query, nơi gọi tự giữ rồi xoá. */
export const revealGuestId = (code: string, id: number) =>
  http.post<{ idNumber: string }>(`${path(code)}/${id}/reveal`).then((r) => r.data.idNumber)

/** Tải CSV khai báo (có số giấy tờ đầy đủ; máy chủ ghi nhật ký). */
export async function downloadDeclarationCsv(date: string): Promise<string> {
  let response
  try {
    response = await http.get<Blob>('/admin/stay-declarations.csv', { params: { date }, responseType: 'blob', timeout: 60_000 })
  } catch (error) {
    // responseType blob nên lỗi JSON {message} cũng là blob: đọc lại để hiện đúng thông báo của máy chủ
    if (!(error instanceof ApiError) || !(error.data instanceof Blob)) throw error
    const body = await error.data.text().then((t) => JSON.parse(t) as { message?: string }).catch(() => ({ message: undefined }))
    throw new ApiError(error.status, body.message ?? error.message)
  }
  const name = `khai-bao-luu-tru-${date}.csv`
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return name
}
