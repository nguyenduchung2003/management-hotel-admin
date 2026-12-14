import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import type { ContentCollection } from '@/types/content'
import type { QuoteRequest, ReservationListQuery } from '@/types/reservation'
import * as api from './admin'

export const keys = {
  reservations: ['reservations'] as const,
  list: (query: ReservationListQuery) => ['reservations', 'list', query] as const,
  detail: (code: string) => ['reservations', 'detail', code] as const,
  stats: ['stats'] as const,
  calendar: ['calendar'] as const,
  board: ['room-board'] as const,
  rooms: ['rooms'] as const,
  units: ['units'] as const,
  promotions: ['promotions'] as const,
  settings: ['settings'] as const,
  siteImages: ['site-images'] as const,
  content: (collection: ContentCollection) => ['content', collection] as const,
}

export function useReservationList(query: ReservationListQuery) {
  return useQuery({
    queryKey: keys.list(query),
    queryFn: () => api.fetchReservations(query),
    placeholderData: keepPreviousData,
  })
}

export function useReservation(code: string) {
  return useQuery({
    queryKey: keys.detail(code),
    queryFn: () => api.fetchReservation(code),
  })
}

export function useStats() {
  return useQuery({
    queryKey: [...keys.stats, 'today'],
    queryFn: () => api.fetchStats(),
    refetchInterval: 30_000,
  })
}

export function useCalendar(from: string, days: number) {
  return useQuery({
    queryKey: [...keys.calendar, from, days],
    queryFn: () => api.fetchCalendar(from, days),
    placeholderData: keepPreviousData,
  })
}

/** Sơ đồ phòng — làm mới mỗi 30 giây để lễ tân thấy thay đổi từ máy khác. */
export function useRoomBoard() {
  return useQuery({ queryKey: keys.board, queryFn: api.fetchRoomBoard, refetchInterval: 30_000 })
}

// Danh mục ít đổi; khi sửa ở trang quản trị thì mutation tự làm mới.
const catalog = { staleTime: 5 * 60_000 } as const

export const useRooms = () => useQuery({ queryKey: keys.rooms, queryFn: api.fetchRooms, ...catalog })
export const useUnits = () => useQuery({ queryKey: keys.units, queryFn: api.fetchUnits, ...catalog })
export const usePromotions = () => useQuery({ queryKey: keys.promotions, queryFn: api.fetchPromotions })
export const useSettings = () => useQuery({ queryKey: keys.settings, queryFn: api.fetchSettings })
export const useSiteImages = () => useQuery({ queryKey: keys.siteImages, queryFn: api.fetchSiteImages })
export const useContent = <C extends ContentCollection>(collection: C) =>
  useQuery({ queryKey: keys.content(collection), queryFn: () => api.fetchContent(collection) })
export const useRatePlans = () =>
  useQuery({ queryKey: ['rate-plans'], queryFn: api.fetchRatePlans, ...catalog })
export const useAddons = () => useQuery({ queryKey: ['addons'], queryFn: api.fetchAddons, ...catalog })

/** `request = null` → chưa đủ thông tin, không gọi API. */
export function useQuote(request: QuoteRequest | null) {
  return useQuery({
    queryKey: ['quote', request],
    queryFn: request ? () => api.fetchQuote(request) : skipToken,
    placeholderData: keepPreviousData,
  })
}
