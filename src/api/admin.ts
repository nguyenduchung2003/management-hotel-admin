import type { ContentCollection, ContentCollections, HomestaySettings, SiteImages, UploadResult } from '@/types/content'
import type { RatePlan, Room, RoomInput, RoomUnit, RoomUnitInput } from '@/types/homestay'
import type {
  Addon,
  AdminCreateReservationInput,
  CalendarData,
  CancelReservationInput,
  PagedResult,
  Promotion,
  QuoteRequest,
  QuoteResult,
  Reservation,
  RoomBoard,
  ReservationListQuery,
  ReservationStats,
  UpdateReservationInput,
} from '@/types/reservation'
import { cleanParams, http } from './client'

// Mỗi hàm = một endpoint của mock-api (xem mock-api/src/routes.ts). Khi có BE thật, giữ nguyên chữ ký.

export interface Staff {
  username: string
  name: string
  role: 'admin'
}

export interface LoginResult {
  token: string
  staff: Staff
}

const data = <T>(response: { data: T }) => response.data

export const login = (username: string, password: string) =>
  http.post<LoginResult>('/admin/login', { username, password }).then(data)

/** Ảnh banner đang hiển thị trên site khách (API công khai) — dùng làm nền trang đăng nhập. */
export const fetchPublicHero = () =>
  http
    .get<{ image: string; title: string }[]>('/content/hero-slides')
    .then((response) => response.data[0] ?? null)

export const fetchMe = () => http.get<Staff>('/admin/me').then(data)

export const fetchRatePlans = () => http.get<RatePlan[]>('/admin/rate-plans').then(data)
export const fetchAddons = () => http.get<Addon[]>('/admin/addons').then(data)

// ---- Hạng phòng ----
export const fetchRooms = () => http.get<Room[]>('/admin/rooms').then(data)
export const createRoom = (input: RoomInput) => http.post<Room>('/admin/rooms', input).then(data)
export const updateRoom = (id: string, input: RoomInput) =>
  http.put<Room>(`/admin/rooms/${encodeURIComponent(id)}`, input).then(data)
export const deleteRoom = (id: string) => http.delete(`/admin/rooms/${encodeURIComponent(id)}`).then(data)

// ---- Phòng vật lý & sơ đồ phòng ----
export const fetchUnits = () => http.get<RoomUnit[]>('/admin/units').then(data)
export const createUnit = (input: RoomUnitInput) => http.post<RoomUnit>('/admin/units', input).then(data)
export const updateUnit = (id: string, input: RoomUnitInput) =>
  http.put<RoomUnit>(`/admin/units/${encodeURIComponent(id)}`, input).then(data)
export const setHousekeeping = (id: string, housekeeping: RoomUnit['housekeeping']) =>
  http.patch<RoomUnit>(`/admin/units/${encodeURIComponent(id)}/housekeeping`, { housekeeping }).then(data)
export const deleteUnit = (id: string) => http.delete(`/admin/units/${encodeURIComponent(id)}`).then(data)
export const fetchRoomBoard = () => http.get<RoomBoard>('/admin/room-board').then(data)

// ---- Mã ưu đãi ----
export const fetchPromotions = () => http.get<Promotion[]>('/admin/promotions').then(data)
export const createPromotion = (input: Promotion) => http.post<Promotion>('/admin/promotions', input).then(data)
export const updatePromotion = (input: Promotion) =>
  http.put<Promotion>(`/admin/promotions/${encodeURIComponent(input.code)}`, input).then(data)
export const deletePromotion = (code: string) =>
  http.delete(`/admin/promotions/${encodeURIComponent(code)}`).then(data)

// ---- Cài đặt & nội dung website ----
export const fetchSettings = () => http.get<HomestaySettings>('/admin/settings').then(data)
export const updateSettings = (input: HomestaySettings) =>
  http.put<HomestaySettings>('/admin/settings', input).then(data)
export const fetchSiteImages = () => http.get<SiteImages>('/admin/site-images').then(data)
export const updateSiteImages = (input: SiteImages) => http.put<SiteImages>('/admin/site-images', input).then(data)

export const fetchContent = <C extends ContentCollection>(collection: C) =>
  http.get<ContentCollections[C][]>(`/admin/content/${collection}`).then(data)
export const createContent = <C extends ContentCollection>(collection: C, input: Omit<ContentCollections[C], 'id'>) =>
  http.post<ContentCollections[C]>(`/admin/content/${collection}`, input).then(data)
export const updateContent = <C extends ContentCollection>(collection: C, id: string, input: Omit<ContentCollections[C], 'id'>) =>
  http.put<ContentCollections[C]>(`/admin/content/${collection}/${encodeURIComponent(id)}`, input).then(data)
export const deleteContent = (collection: ContentCollection, id: string) =>
  http.delete(`/admin/content/${collection}/${encodeURIComponent(id)}`).then(data)
export const reorderContent = <C extends ContentCollection>(collection: C, ids: string[]) =>
  http.post<ContentCollections[C][]>(`/admin/content/${collection}/reorder`, { ids }).then(data)

/** Đọc file ảnh thành base64 rồi gửi lên; trả về URL ảnh dùng được ngay. */
export async function uploadImage(file: File): Promise<string> {
  const buffer = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000))
  const result = await http
    .post<UploadResult>('/admin/uploads', { contentType: file.type, data: btoa(binary) }, { timeout: 60_000 })
    .then(data)
  return result.url
}

export const fetchReservations = (query: ReservationListQuery) =>
  http
    .get<PagedResult<Reservation>>('/admin/reservations', { params: cleanParams(query) })
    .then(data)

export const fetchReservation = (code: string) =>
  http.get<Reservation>(`/admin/reservations/${encodeURIComponent(code)}`).then(data)

export const createReservation = (input: AdminCreateReservationInput) =>
  http.post<Reservation>('/admin/reservations', input).then(data)

export const updateReservation = (code: string, input: UpdateReservationInput) =>
  http.patch<Reservation>(`/admin/reservations/${encodeURIComponent(code)}`, input).then(data)

const action = (code: string, name: string, body?: unknown) =>
  http.post<Reservation>(`/admin/reservations/${encodeURIComponent(code)}/${name}`, body).then(data)

export const confirmPayment = (code: string) => action(code, 'confirm-payment')
export const checkIn = (code: string, unitId?: string) => action(code, 'check-in', unitId ? { unitId } : {})
export const moveRoom = (code: string, unitId: string) => action(code, 'move-room', { unitId })
export const checkOut = (code: string) => action(code, 'check-out')
export const markNoShow = (code: string) => action(code, 'no-show')
export const cancelReservation = (code: string, input: CancelReservationInput) =>
  action(code, 'cancel', input)

export const fetchQuote = (request: QuoteRequest) =>
  http.post<QuoteResult>('/admin/quote', request).then(data)

export const fetchStats = (date?: string) =>
  http.get<ReservationStats>('/admin/stats', { params: cleanParams({ date }) }).then(data)

export const fetchCalendar = (from: string, days: number) =>
  http.get<CalendarData>('/admin/calendar', { params: { from, days } }).then(data)
