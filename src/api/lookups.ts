import { useQuery } from '@tanstack/react-query'
import type { LookupItem, LookupType } from '@/types/lookup'
import type { Reservation } from '@/types/reservation'
import { SOURCE_LABELS } from '@/utils/reservationLabels'
import { http } from './client'

export const lookupKeys = {
  all: ['lookups'] as const,
  list: (type: LookupType) => ['lookups', type] as const,
  usage: (type: LookupType) => ['lookups', type, 'usage'] as const,
}

const fetchLookups = (type: LookupType, usage: boolean) =>
  http.get<LookupItem[]>('/admin/lookups', { params: usage ? { type, usage } : { type } }).then((r) => r.data)

/** Mọi mục, kể cả đã tắt. */
export const useLookups = (type: LookupType) =>
  useQuery({ queryKey: lookupKeys.list(type), queryFn: () => fetchLookups(type, false), staleTime: 5 * 60_000 })

/** Kèm "đang được dùng", cho màn hình quản lý danh mục. */
export const useLookupUsage = (type: LookupType) =>
  useQuery({ queryKey: lookupKeys.usage(type), queryFn: () => fetchLookups(type, true) })

/** Mã → tên; không tìm thấy thì trả chính mã. */
export function useLookupLabel(type: LookupType) {
  const items = useLookups(type).data
  return (code: string) => items?.find((item) => item.code === code)?.label ?? code
}

/** Nguồn đặt; đơn OTA nêu rõ trang nào. */
export function useSourceLabel() {
  const channel = useLookupLabel('ota_channel')
  return (r: Pick<Reservation, 'source' | 'ota'>) => (r.ota ? channel(r.ota.channel) : SOURCE_LABELS[r.source])
}

export const createLookup = (input: { type: LookupType; label: string; requestId: string }) =>
  http.post<LookupItem>('/admin/lookups', input).then((r) => r.data)
export const updateLookup = ({ id, ...input }: { id: number; label: string; active: boolean }) =>
  http.put<LookupItem>(`/admin/lookups/${id}`, input).then((r) => r.data)
export const deleteLookup = (id: number) => http.delete(`/admin/lookups/${id}`).then(() => undefined)
/** `ids`: đủ mọi mục của danh mục, từ trên xuống. */
export const reorderLookups = (input: { type: LookupType; ids: number[] }) =>
  http.put<LookupItem[]>('/admin/lookups/order', input).then((r) => r.data)
