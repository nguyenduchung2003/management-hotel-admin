import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { SyncAttention, SyncOrderInput, SyncOverview, SyncResult } from '@/types/calendarSync'
import { http } from './client'
import { keys } from './queries'

const ROOT = '/admin/calendar-sync'
const none = () => undefined

export const calendarSyncKeys = {
  all: ['calendar-sync'] as const,
  overview: ['calendar-sync', 'overview'] as const,
  attention: ['calendar-sync', 'attention'] as const,
}

/** Chỗ giữ đổi thì sơ đồ, lịch phòng và số phòng trống đổi theo. */
export const SYNC_REFRESH = [calendarSyncKeys.all, keys.board, keys.calendar, keys.stats, keys.reservations] as const

export function useRefreshSync() {
  const queryClient = useQueryClient()
  return () => Promise.all(SYNC_REFRESH.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}

export const useSyncOverview = () =>
  useQuery({
    queryKey: calendarSyncKeys.overview,
    queryFn: () => http.get<SyncOverview>(ROOT).then((r) => r.data),
    refetchInterval: 60_000,
  })

export const useSyncAttention = (enabled = true) =>
  useQuery({
    queryKey: calendarSyncKeys.attention,
    queryFn: () => http.get<SyncAttention>(`${ROOT}/attention`).then((r) => r.data),
    refetchInterval: 60_000,
    enabled,
  })

export const createChannel = (input: { roomTypeId: number; otaChannel: string; name?: string; url: string }) =>
  http.post<{ id: number }>(`${ROOT}/channels`, input).then((r) => r.data.id)
/** `url` bỏ trống = giữ đường dẫn cũ. */
export const updateChannel = (id: number, input: { name?: string | null; url?: string; active: boolean }) =>
  http.put(`${ROOT}/channels/${id}`, input).then(none)
export const deleteChannel = (id: number) => http.delete(`${ROOT}/channels/${id}`).then(none)

/** Máy chủ chờ kênh tối đa 20 giây nên cần lâu hơn thời gian chờ mặc định. */
export const syncChannel = (id: number, acceptEmpty = false) =>
  http.post<SyncResult>(`${ROOT}/channels/${id}/sync`, null, { params: { acceptEmpty }, timeout: 45_000 }).then((r) => r.data)

/** Tạo đường dẫn xuất; `rotate` = đổi mã, đường dẫn cũ ngừng ngay. */
export const createExport = (roomTypeId: number, rotate: boolean) =>
  http.post<{ url: string }>(`${ROOT}/exports/${roomTypeId}`, null, { params: { rotate } }).then((r) => r.data.url)

const event = (id: number, name: string, body?: unknown) => http.post(`${ROOT}/events/${id}/${name}`, body).then(none)
export const ignoreEvent = (id: number) => event(id, 'ignore')
export const restoreEvent = (id: number) => event(id, 'restore')
export const moveEvent = (id: number, roomId: number) => event(id, 'move', { roomId })
export const linkEvent = (id: number, reservationCode: string) => event(id, 'link', { reservationCode })
export const createEventOrder = (id: number, input: SyncOrderInput) =>
  http.post<{ code: string }>(`${ROOT}/events/${id}/reservation`, input).then((r) => r.data)
