import type { ContentCollection, ContentCollections, HomestayInfo, HomestaySettings, SiteImages, UploadResult } from '@/types/content'
import type {
  AddonItem,
  AddonUpdateInput,
  Amenity,
  AmenityInput,
  AmenityPrice,
  AmenityPriceInput,
  AmenityUpdateInput,
  CatalogPrice,
  CatalogPriceInput,
  PriceCalendar,
  HistoryItem,
  HistoryType,
  IssuableType,
  PriceSeason,
  PriceSeasonInput,
  PricedModule,
  PriceLog,
  PriceLogQuery,
  Floor,
  FloorInput,
  RatePlan,
  RatePlanInput,
  Room,
  RoomInput,
  RoomUnit,
  RoomUnitInput,
} from '@/types/homestay'
import type {
  AdminUser,
  ChangePasswordInput,
  CreateUserInput,
  Inquiry,
  InquiryPage,
  InquiryQuery,
  InquiryUpdateInput,
  LoginResponse,
  Permission,
  Role,
  RoleInput,
  SubscriberPage,
  SubscriberQuery,
  UpdateProfileInput,
  UpdateUserInput,
} from '@/types/admin'
import type {
  AddAddonLineInput,
  AddonInput,
  AddonLineInput,
  AddonLineQuote,
  AdminCreateReservationInput,
  BankTransaction,
  BankTransactionQuery,
  CalendarData,
  CancelReservationInput,
  CheckOutInput,
  CashBook,
  CashBookFilter,
  CashBookQuery,
  ConfirmPaymentInput,
  IssueAssignInput,
  NoShowInput,
  IssueRefundInput,
  Receivable,
  ReversePaymentInput,
  Invoice,
  PagedResult,
  PaymentIssue,
  PaymentIssuePage,
  PaymentIssueQuery,
  PaymentLedger,
  RecordPaymentInput,
  ReservationOnlinePayments,
  Promotion,
  QuoteRequest,
  QuoteResult,
  Reservation,
  RebookInput,
  RebookQuote,
  RebookQuoteInput,
  RoomBlock,
  RoomBlockInput,
  RoomBoard,
  ReservationListQuery,
  ReservationStats,
  StayChangeInput,
  StayChangeQuote,
  UpdateReservationInput,
  VoidAddonLineInput,
} from '@/types/reservation'
import * as be from './adapters'
import { ApiError, cleanParams, http } from './client'

// Mỗi hàm = một endpoint của be_admin (Spring Boot). Chuyển đổi tên trường / id số ↔ chuỗi nằm ở ./adapters.

const data = <T>(response: { data: T }) => response.data
const none = () => undefined

// ---- Phiên đăng nhập & hồ sơ của tôi ----
export const login = (username: string, password: string) => http.post<LoginResponse>('/admin/login', { username, password }).then(data)
/** Thu hồi refresh token phía máy chủ; lỗi mạng cũng không chặn đăng xuất ở trình duyệt. */
export const logout = (refreshToken: string) => http.post('/admin/logout', { refreshToken }).then(none)
export const updateMyProfile = (input: UpdateProfileInput) => http.put<AdminUser>('/admin/me', input).then(data)
/** Đổi mật khẩu thu hồi mọi phiên (kể cả phiên này) và trả về cặp token mới. */
export const changeMyPassword = (input: ChangePasswordInput) => http.post<LoginResponse>('/admin/me/password', input).then(data)

// ---- Người dùng & phân quyền ----
export const fetchUsers = () => http.get<AdminUser[]>('/admin/users').then(data)
export const createUser = (input: CreateUserInput) => http.post<AdminUser>('/admin/users', input).then(data)
export const updateUser = (id: number, input: UpdateUserInput) => http.put<AdminUser>(`/admin/users/${id}`, input).then(data)
export const lockUser = (id: number) => http.post<AdminUser>(`/admin/users/${id}/lock`).then(data)
export const unlockUser = (id: number) => http.post<AdminUser>(`/admin/users/${id}/unlock`).then(data)
export const resetUserPassword = (id: number, newPassword: string) =>
  http.post(`/admin/users/${id}/reset-password`, { newPassword }).then(none)
export const deleteUser = (id: number) => http.delete(`/admin/users/${id}`).then(none)
export const fetchRoles = () => http.get<Role[]>('/admin/roles').then(data)
export const fetchPermissions = () => http.get<Permission[]>('/admin/permissions').then(data)
export const createRole = (input: RoleInput) => http.post<Role>('/admin/roles', input).then(data)
export const updateRole = (id: number, input: RoleInput) => http.put<Role>(`/admin/roles/${id}`, input).then(data)
export const deleteRole = (id: number) => http.delete(`/admin/roles/${id}`).then(none)

// ---- Hộp thư liên hệ & đăng ký nhận tin ----
/** be_admin có thể bỏ trạng thái chưa có yêu cầu nào khỏi `counts` → điền 0. */
export const fetchInquiries = (query: InquiryQuery): Promise<InquiryPage> =>
  http
    .get<Omit<InquiryPage, 'counts'> & { counts: Partial<InquiryPage['counts']> }>('/admin/inquiries', { params: cleanParams(query) })
    .then((r) => ({
    ...r.data,
    counts: { new: 0, in_progress: 0, done: 0, spam: 0, ...r.data.counts },
  }))
export const updateInquiry = (id: number, input: InquiryUpdateInput) => http.patch<Inquiry>(`/admin/inquiries/${id}`, input).then(data)
export const deleteInquiry = (id: number) => http.delete(`/admin/inquiries/${id}`).then(none)
export const fetchSubscribers = (query: SubscriberQuery) =>
  http.get<SubscriberPage>('/admin/newsletter', { params: cleanParams(query) }).then(data)
export const deleteSubscriber = (id: number) => http.delete(`/admin/newsletter/${id}`).then(none)

/**
 * Ảnh nền trang đăng nhập. be_admin không có API công khai cho banner (chỉ /admin/content cần đăng nhập)
 * nên trang đăng nhập dùng nền mặc định.
 */
export const fetchPublicHero = (): Promise<{ image: string; title: string } | null> => Promise.resolve(null)

/** Tên, địa chỉ, giờ nhận/trả phòng: chỉ cần đăng nhập, không cần quyền xem Cài đặt. */
export const fetchHomestayInfo = (): Promise<HomestayInfo> =>
  http.get<HomestayInfo>('/admin/homestay-info').then((r) => be.homestayInfoFromBe(r.data))

export const fetchMe = () => http.get<AdminUser>('/admin/me').then(data)

// ---- Gói giá & dịch vụ thêm (danh sách gồm cả mục đang tắt) ----
export const fetchRatePlans = (): Promise<RatePlan[]> =>
  http.get<be.BeRatePlan[]>('/admin/rate-plans').then((r) => r.data.map(be.ratePlanFromBe))
export const createRatePlan = (input: RatePlanInput): Promise<RatePlan> =>
  http.post<be.BeRatePlan>('/admin/rate-plans', input).then((r) => be.ratePlanFromBe(r.data))
export const updateRatePlan = (id: string, input: RatePlanInput): Promise<RatePlan> =>
  http.put<be.BeRatePlan>(`/admin/rate-plans/${be.toId(id)}`, input).then((r) => be.ratePlanFromBe(r.data))
export const fetchAddons = (): Promise<AddonItem[]> => http.get<be.BeAddon[]>('/admin/addons').then((r) => r.data.map(be.addonFromBe))
export const createAddon = (input: AddonInput): Promise<AddonItem> =>
  http.post<be.BeAddon>('/admin/addons', input).then((r) => be.addonFromBe(r.data))
export const updateAddon = (id: string, input: AddonUpdateInput): Promise<AddonItem> =>
  http.put<be.BeAddon>(`/admin/addons/${be.toId(id)}`, input).then((r) => be.addonFromBe(r.data))

// ---- Hạng phòng (be_admin: /admin/room-types) ----
export const fetchRooms = (): Promise<Room[]> => http.get<be.BeRoomType[]>('/admin/room-types').then((r) => r.data.map(be.roomFromBe))
export const createRoom = (input: RoomInput): Promise<Room> =>
  http.post<be.BeRoomType>('/admin/room-types', be.roomToBe(input)).then((r) => be.roomFromBe(r.data))
/** Bật/tắt bán; không gửi các trường khác nên hạng chưa có ảnh vẫn đổi được. */
export const setRoomActive = (id: string, active: boolean) => http.put(`/admin/room-types/${be.toId(id)}/active`, { active }).then(none)
export const updateRoom = (id: string, input: RoomInput): Promise<Room> =>
  http.put<be.BeRoomType>(`/admin/room-types/${be.toId(id)}`, be.roomToBe(input)).then((r) => be.roomFromBe(r.data))

// ---- Tiện nghi ----
export const fetchAmenities = (): Promise<Amenity[]> =>
  http.get<be.BeAmenity[]>('/admin/amenities').then((r) => r.data.map(be.amenityFromBe))
export const createAmenity = (input: AmenityInput): Promise<Amenity> =>
  http.post<be.BeAmenity>('/admin/amenities', input).then((r) => be.amenityFromBe(r.data))
export const updateAmenity = (id: number, input: AmenityUpdateInput): Promise<Amenity> =>
  http.put<be.BeAmenity>(`/admin/amenities/${id}`, input).then((r) => be.amenityFromBe(r.data))
export const fetchAmenityPrices = (id: number): Promise<AmenityPrice[]> =>
  http.get<be.BeAmenityPriceItem[]>(`/admin/amenities/${id}/prices`).then((r) => r.data.map(be.amenityPriceFromBe))
export const addAmenityPrice = (id: number, input: AmenityPriceInput): Promise<Amenity> =>
  http.post<be.BeAmenity>(`/admin/amenities/${id}/prices`, input).then((r) => be.amenityFromBe(r.data))
/** Chỉ huỷ được giá hẹn áp dụng trong tương lai. */
export const cancelAmenityPrice = (id: number, priceId: number) => http.delete(`/admin/amenities/${id}/prices/${priceId}`).then(none)

// ---- Bảng giá theo ngày: hạng phòng, gói giá, dịch vụ ----
export const fetchCatalogPrices = (module: PricedModule, id: string): Promise<CatalogPrice[]> =>
  http.get<be.BeCatalogPrice[]>(`/admin/${module}/${be.toId(id)}/prices`).then((r) => r.data.map(be.catalogPriceFromBe))
export const addCatalogPrice = (module: PricedModule, id: string, input: CatalogPriceInput) =>
  http.post(`/admin/${module}/${be.toId(id)}/prices`, input).then(none)
/** Đêm cuối tuần riêng của hạng phòng; null = theo Cài đặt. */
export const setRoomWeekendDays = (id: string, weekendDays: number[] | null) =>
  http.put(`/admin/room-types/${be.toId(id)}/weekend-days`, { weekendDays }).then(none)
/** Chỉ huỷ được giá hẹn áp dụng trong tương lai. */
export const cancelCatalogPrice = (module: PricedModule, id: string, priceId: number) =>
  http.delete(`/admin/${module}/${be.toId(id)}/prices/${priceId}`).then(none)

// ---- Lịch giá & dịp lễ ----
export const fetchPriceCalendar = (from: string, days: number): Promise<PriceCalendar> =>
  http.get<be.BePriceCalendar>('/admin/price-calendar', { params: { from, days } }).then((r) => be.priceCalendarFromBe(r.data))
export const fetchPriceSeasons = (): Promise<PriceSeason[]> =>
  http.get<be.BePriceSeason[]>('/admin/price-seasons').then((r) => r.data.map(be.priceSeasonFromBe))
export const createPriceSeason = (input: PriceSeasonInput) => http.post('/admin/price-seasons', be.priceSeasonToBe(input)).then(none)
export const updatePriceSeason = (id: number, input: PriceSeasonInput) =>
  http.put(`/admin/price-seasons/${id}`, be.priceSeasonToBe(input)).then(none)

// ---- Phát hành, xoá, lịch sử danh mục ----
const CATALOG_PATH: Record<HistoryType, string> = {
  'room-type': 'room-types',
  'price-season': 'price-seasons',
  amenity: 'amenities',
  addon: 'addons',
  'rate-plan': 'rate-plans',
  promotion: 'promotions',
}
/** Nháp → đã phát hành (không quay lại được). */
export const issueCatalogItem = (type: IssuableType, id: string | number) =>
  http.post(`/admin/${CATALOG_PATH[type]}/${be.toId(String(id))}/issue`).then(none)
/** Chuyển vào lịch sử; 409 nếu đã phát hành hoặc đã có đơn dùng. */
export const deleteCatalogItem = (type: HistoryType, id: string | number) =>
  http.delete(`/admin/${CATALOG_PATH[type]}/${be.toId(String(id))}`).then(none)
/** 409 nếu còn đơn chưa kết thúc đang dùng. */
export const archiveCatalogItem = (type: HistoryType, id: string | number) =>
  http.post(`/admin/history/${type}/${be.toId(String(id))}`).then(none)
export const fetchHistory = (type: HistoryType, page: number, pageSize: number): Promise<PagedResult<HistoryItem>> =>
  http.get<PagedResult<HistoryItem>>(`/admin/history/${type}`, { params: { page, pageSize } }).then(data)
/** `note`: phần không khôi phục được (số phòng đã bị dùng lại). */
export const restoreHistoryItem = (type: HistoryType, id: number) =>
  http.post<{ note: string | null }>(`/admin/history/${type}/${id}/restore`).then(data)
/** Xoá thật; 409 nếu đã phát hành hoặc đã có đơn dùng. */
export const purgeHistoryItem = (type: HistoryType, id: number) => http.delete(`/admin/history/${type}/${id}`).then(none)

// ---- Nhật ký giá ----
export const fetchPriceLogs = (query: PriceLogQuery): Promise<PagedResult<PriceLog>> =>
  http
    .get<PagedResult<be.BePriceLog>>('/admin/price-logs', { params: cleanParams(query) })
    .then((r) => ({ ...r.data, items: r.data.items.map(be.priceLogFromBe) }))

// ---- Tầng ----
export const fetchFloors = (): Promise<Floor[]> => http.get<be.BeFloor[]>('/admin/floors').then((r) => r.data.map(be.floorFromBe))
export const createFloor = (input: FloorInput): Promise<Floor> =>
  http.post<be.BeFloor>('/admin/floors', input).then((r) => be.floorFromBe(r.data))
export const updateFloor = (id: number, input: FloorInput): Promise<Floor> =>
  http.put<be.BeFloor>(`/admin/floors/${id}`, input).then((r) => be.floorFromBe(r.data))
export const deleteFloor = (id: number) => http.delete(`/admin/floors/${id}`).then(none)

// ---- Phòng vật lý & sơ đồ phòng (be_admin: /admin/rooms) ----
export const fetchUnits = (): Promise<RoomUnit[]> => http.get<be.BeRoom[]>('/admin/rooms').then((r) => r.data.map(be.unitFromBe))
export const createUnit = (input: RoomUnitInput): Promise<RoomUnit> =>
  http.post<be.BeRoom>('/admin/rooms', be.unitToBe(input)).then((r) => be.unitFromBe(r.data))
export const updateUnit = (id: string, input: RoomUnitInput): Promise<RoomUnit> =>
  http.put<be.BeRoom>(`/admin/rooms/${be.toId(id)}`, be.unitToBe(input)).then((r) => be.unitFromBe(r.data))
export const setHousekeeping = (id: string, housekeeping: RoomUnit['housekeeping']): Promise<RoomUnit> =>
  http.patch<be.BeRoom>(`/admin/rooms/${be.toId(id)}/housekeeping`, { status: housekeeping }).then((r) => be.unitFromBe(r.data))
export const deleteUnit = (id: string) => http.delete(`/admin/rooms/${be.toId(id)}`).then(none)

/** Khoá phòng theo khoảng đêm; `endDate` tính cả đêm cuối. 409 kèm `errors.shortage` khi đơn đã nhận thiếu phòng. */
const blockToBe = ({ unitId, ...input }: RoomBlockInput) => ({ roomId: be.toId(unitId), ...input, acceptShortage: input.acceptShortage ?? false })
export const createRoomBlock = (input: RoomBlockInput): Promise<RoomBlock> =>
  http.post<RoomBlock>('/admin/room-blocks', blockToBe(input)).then(data)
export const updateRoomBlock = (id: number, input: RoomBlockInput): Promise<RoomBlock> =>
  http.put<RoomBlock>(`/admin/room-blocks/${id}`, blockToBe(input)).then(data)
export const removeRoomBlock = (id: number) => http.delete(`/admin/room-blocks/${id}`).then(none)

export const fetchRoomBoard = (): Promise<RoomBoard> => http.get<be.BeBoard>('/admin/room-board').then((r) => be.boardFromBe(r.data))

// ---- Mã ưu đãi (be_admin định danh theo id số; màn hình theo mã → tra id từ danh sách) ----
const promotionIds = new Map<string, number>()

async function fetchBePromotions() {
  const list = (await http.get<be.BePromotion[]>('/admin/promotions')).data
  promotionIds.clear()
  for (const p of list) promotionIds.set(p.code.toUpperCase(), p.id)
  return list
}

async function promotionId(code: string): Promise<number> {
  const key = code.toUpperCase()
  if (!promotionIds.has(key)) await fetchBePromotions()
  const id = promotionIds.get(key)
  if (id === undefined) throw new ApiError(404, `Không tìm thấy mã ưu đãi ${code}.`)
  return id
}

export const fetchPromotions = (): Promise<Promotion[]> => fetchBePromotions().then((list) => list.map(be.promotionFromBe))
export const createPromotion = (input: Promotion): Promise<Promotion> =>
  http.post<be.BePromotion>('/admin/promotions', be.promotionToBe(input)).then((r) => {
    promotionIds.set(r.data.code.toUpperCase(), r.data.id)
    return be.promotionFromBe(r.data)
  })
export const updatePromotion = async (input: Promotion): Promise<Promotion> => {
  const id = await promotionId(input.code)
  return http.put<be.BePromotion>(`/admin/promotions/${id}`, be.promotionToBe(input)).then((r) => be.promotionFromBe(r.data))
}
/** Nháp → đã phát hành (không quay lại được). */
export const issuePromotion = async (code: string): Promise<Promotion> => {
  const id = await promotionId(code)
  return http.post<be.BePromotion>(`/admin/promotions/${id}/issue`).then((r) => be.promotionFromBe(r.data))
}

// ---- Cài đặt & nội dung website ----
export const fetchSettings = (): Promise<HomestaySettings> =>
  http.get<be.BeSettings>('/admin/settings').then((r) => be.settingsFromBe(r.data))
export const updateSettings = (input: HomestaySettings): Promise<HomestaySettings> =>
  http.put<be.BeSettings>('/admin/settings', be.settingsToBe(input)).then((r) => be.settingsFromBe(r.data))
/** be_admin trả null cho vị trí chưa có ảnh → chuỗi rỗng. */
export const fetchSiteImages = (): Promise<SiteImages> =>
  http.get<Record<string, string | null>>('/admin/site-images').then((r) => siteImagesFromBe(r.data))
/** be_admin cập nhật một phần và không nhận URL rỗng → chỉ gửi các vị trí đã có ảnh. */
export const updateSiteImages = (input: SiteImages): Promise<SiteImages> => {
  const body = Object.fromEntries(Object.entries(input).filter(([, url]) => typeof url === 'string' && url.trim() !== ''))
  return http.put<Record<string, string | null>>('/admin/site-images', body).then((r) => siteImagesFromBe(r.data))
}
const siteImagesFromBe = (raw: Record<string, string | null>) =>
  Object.fromEntries(Object.entries(raw).map(([key, url]) => [key, url ?? ''])) as unknown as SiteImages

export const fetchContent = <C extends ContentCollection>(collection: C): Promise<ContentCollections[C][]> =>
  http.get<be.BeContent[]>(`/admin/content/${collection}`).then((r) => r.data.map((item) => be.contentFromBe(collection, item)))
export const createContent = <C extends ContentCollection>(collection: C, input: Omit<ContentCollections[C], 'id'>) =>
  http
    .post<be.BeContent>(`/admin/content/${collection}`, be.contentToBe(collection, input))
    .then((r) => be.contentFromBe(collection, r.data))
export const updateContent = <C extends ContentCollection>(collection: C, id: string, input: Omit<ContentCollections[C], 'id'>) =>
  http
    .put<be.BeContent>(`/admin/content/${collection}/${be.toId(id)}`, be.contentToBe(collection, input))
    .then((r) => be.contentFromBe(collection, r.data))
export const deleteContent = (collection: ContentCollection, id: string) =>
  http.delete(`/admin/content/${collection}/${be.toId(id)}`).then(none)
export const reorderContent = <C extends ContentCollection>(collection: C, ids: string[]): Promise<ContentCollections[C][]> =>
  http
    .post<be.BeContent[]>(`/admin/content/${collection}/reorder`, { ids: ids.map(be.toId) })
    .then((r) => r.data.map((item) => be.contentFromBe(collection, item)))

/** Gửi ảnh dạng multipart (trường `file`); trả về URL ảnh (/uploads/...) dùng được ngay. */
export async function uploadImage(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  const result = await http.post<UploadResult>('/admin/uploads', form, { timeout: 60_000 }).then(data)
  return result.url
}

export const fetchReservations = (query: ReservationListQuery): Promise<PagedResult<Reservation>> => {
  const { roomId, ...rest } = query
  return http
    .get<PagedResult<be.BeReservationSummary>>('/admin/reservations', {
      params: cleanParams({ ...rest, roomTypeId: roomId ? be.toId(roomId) : undefined }),
    })
    .then((r) => ({ ...r.data, items: r.data.items.map(be.reservationFromSummary) }))
}

/** Ảnh hạng phòng (be_admin không trả trong đơn) — lấy ảnh đầu của hạng phòng, lỗi/không có quyền thì bỏ qua. */
const roomImages = new Map<number, string>()
async function roomImage(roomTypeId: number): Promise<string> {
  if (!roomImages.has(roomTypeId)) {
    const image = await http
      .get<be.BeRoomType>(`/admin/room-types/${roomTypeId}`)
      .then((r) => r.data.images[0] ?? '')
      .catch(() => '')
    roomImages.set(roomTypeId, image)
  }
  return roomImages.get(roomTypeId) ?? ''
}

const toReservation = async (detail: be.BeReservationDetail) => be.reservationFromBe(detail, await roomImage(detail.roomTypeId))

export const fetchReservation = (code: string): Promise<Reservation> =>
  http.get<be.BeReservationDetail>(`/admin/reservations/${encodeURIComponent(code)}`).then((r) => toReservation(r.data))

export const createReservation = (input: AdminCreateReservationInput): Promise<Reservation> =>
  http.post<be.BeReservationDetail>('/admin/reservations', be.createReservationToBe(input)).then((r) => toReservation(r.data))

export const updateReservation = (code: string, input: UpdateReservationInput): Promise<Reservation> =>
  http.patch<be.BeReservationDetail>(`/admin/reservations/${encodeURIComponent(code)}`, input).then((r) => toReservation(r.data))

const action = (code: string, name: string, body?: unknown): Promise<Reservation> =>
  http.post<be.BeReservationDetail>(`/admin/reservations/${encodeURIComponent(code)}/${name}`, body).then((r) => toReservation(r.data))

export const confirmPayment = (code: string, input: ConfirmPaymentInput) => action(code, 'confirm-payment', input)
/** unitId = id phòng vật lý; bỏ trống = máy chủ tự chọn phòng trống, ưu tiên phòng đã dọn. */
export const checkIn = (code: string, unitId?: string) => action(code, 'check-in', unitId ? { roomId: be.toId(unitId) } : {})
export const moveRoom = (code: string, unitId: string) => action(code, 'move-room', { roomId: be.toId(unitId) })
export const checkOut = (code: string, input: CheckOutInput = {}) => action(code, 'check-out', input)
export const markNoShow = (code: string, input: NoShowInput) => action(code, 'no-show', input)
/** Bấm nhầm “Nhận phòng” (trong 24 giờ) → đơn về đã xác nhận, nhả phòng. */
export const undoCheckIn = (code: string, reason: string) => action(code, 'undo-check-in', { reason })
/** Khách tới muộn / bấm nhầm “Không đến” → mở lại đơn nếu còn phòng. */
export const undoNoShow = (code: string, reason: string) => action(code, 'undo-no-show', { reason })
/** Đánh dấu đơn website đã có người xem (tắt huy hiệu “Mới”). */
export const markReservationSeen = (code: string) => http.post(`/admin/reservations/${encodeURIComponent(code)}/seen`).then(none)
export const cancelReservation = (code: string, input: CancelReservationInput) => action(code, 'cancel', input)

// ---- Sửa đơn đang mở: thêm / huỷ dịch vụ, đổi ngày trả. `…/quote` chỉ tính thử, không ghi. ----
export const quoteAddonLine = (code: string, input: AddonLineInput): Promise<AddonLineQuote> =>
  http.post<AddonLineQuote>(`/admin/reservations/${encodeURIComponent(code)}/addons/quote`, be.addonLineToBe(input)).then(data)
export const addAddonLine = (code: string, input: AddAddonLineInput) =>
  action(code, 'addons', { ...be.addonLineToBe(input), expectedTotal: input.expectedTotal, note: input.note, requestId: input.requestId })
/** Quyền payment:void. Dòng giữ lại trong đơn, không tính tiền. */
export const voidAddonLine = (code: string, lineId: number, input: VoidAddonLineInput) => action(code, `addons/${lineId}/void`, input)
export const quoteStayChange = (code: string, checkOut: string): Promise<StayChangeQuote> =>
  http.post<StayChangeQuote>(`/admin/reservations/${encodeURIComponent(code)}/stay/quote`, { checkOut }).then(data)
export const changeStay = (code: string, input: StayChangeInput) => action(code, 'stay', input)

/** Đổi hạng phòng / dời ngày của đơn chưa đến; khách đang ở chỉ đổi hạng. */
const rebookToBe = (input: RebookQuoteInput) => ({
  roomTypeId: be.toId(input.roomId),
  checkIn: input.checkIn,
  checkOut: input.checkOut,
  keepPrice: input.keepPrice,
})
export const quoteRebook = (code: string, input: RebookQuoteInput): Promise<RebookQuote> =>
  http.post<RebookQuote>(`/admin/reservations/${encodeURIComponent(code)}/rebook/quote`, rebookToBe(input)).then(data)
export const rebook = (code: string, { unitId, reason, expectedTotal, ...input }: RebookInput) =>
  action(code, 'rebook', { ...rebookToBe(input), roomId: unitId ? be.toId(unitId) : undefined, reason, expectedTotal })

export const fetchQuote = (request: QuoteRequest): Promise<QuoteResult> =>
  http.post<be.BeQuote>('/admin/quote', be.quoteToBe(request)).then((r) => be.quoteFromBe(r.data))

export const fetchStats = (date?: string): Promise<ReservationStats> =>
  http.get<be.BeStats>('/admin/stats', { params: cleanParams({ date }) }).then((r) => be.statsFromBe(r.data))

export const fetchCalendar = (from: string, days: number): Promise<CalendarData> =>
  http.get<be.BeCalendar>('/admin/calendar', { params: { from, days } }).then((r) => be.calendarFromBe(r.data))

// ---- Sổ thu/hoàn tiền & hoá đơn ----
const reservationPath = (code: string) => `/admin/reservations/${encodeURIComponent(code)}`

export const fetchPayments = (code: string) => http.get<PaymentLedger>(`${reservationPath(code)}/payments`).then(data)
export const recordPayment = (code: string, input: RecordPaymentInput) =>
  http.post<PaymentLedger>(`${reservationPath(code)}/payments`, input).then(data)
/** Đảo một dòng ghi nhầm (quyền payment:void) — máy chủ thêm dòng ngược loại cùng số tiền, trỏ về dòng gốc. */
export const reversePayment = (code: string, paymentId: number, input: ReversePaymentInput) =>
  http.post<PaymentLedger>(`${reservationPath(code)}/payments/${paymentId}/reverse`, input).then(data)

// ---- Sổ quỹ & khách còn phải thu ----
export const fetchCashBook = (query: CashBookQuery) =>
  http.get<CashBook>('/admin/payments/ledger', { params: cleanParams(query) }).then(data)

/**
 * Tải CSV sổ quỹ: gọi qua http (kèm Authorization như mọi API, không đưa token lên URL) rồi tạo blob để trình duyệt lưu.
 * Giữ nguyên byte (có BOM UTF-8) để Excel mở đúng tiếng Việt.
 */
export async function downloadCashBookCsv(filter: CashBookFilter): Promise<string> {
  let response
  try {
    response = await http.get<Blob>('/admin/payments/ledger.csv', { params: cleanParams(filter), responseType: 'blob', timeout: 60_000 })
  } catch (error) {
    // Lỗi trả JSON {message} nhưng responseType blob → đọc lại để hiện đúng thông báo của máy chủ
    if (error instanceof ApiError && error.data instanceof Blob) {
      const blob = error.data
      const text = await blob.text().catch(() => '')
      let message = error.message
      try {
        message = (JSON.parse(text) as { message?: string }).message ?? message
      } catch {
        // không phải JSON
      }
      throw new ApiError(error.status, message)
    }
    throw error
  }
  const disposition = String(response.headers['content-disposition'] ?? '')
  const name = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `so-quy-${filter.from}_${filter.to}.csv`
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return name
}

export const fetchReceivables = () => http.get<Receivable[]>('/admin/payments/receivables').then(data)

export const fetchInvoices = (code: string) => http.get<Invoice[]>(`${reservationPath(code)}/invoices`).then(data)
/** Phát hành bản mới; bản đang hiệu lực trước đó bị huỷ "Phát hành lại". */
export const issueInvoice = (code: string, note?: string) =>
  http.post<Invoice>(`${reservationPath(code)}/invoices`, note ? { note } : {}).then(data)
export const fetchInvoice = (invoiceNo: string) => http.get<Invoice>(`/admin/invoices/${encodeURIComponent(invoiceNo)}`).then(data)
export const voidInvoice = (invoiceNo: string, reason: string) =>
  http.post<Invoice>(`/admin/invoices/${encodeURIComponent(invoiceNo)}/void`, { reason }).then(data)

// ---- Thanh toán online (payOS) & đối soát ----
/** be_admin có thể bỏ trạng thái chưa có việc nào khỏi `counts` → điền 0. */
export const fetchPaymentIssues = (query: PaymentIssueQuery): Promise<PaymentIssuePage> =>
  http
    .get<Omit<PaymentIssuePage, 'counts'> & { counts: Partial<PaymentIssuePage['counts']> }>('/admin/payments/issues', {
      params: cleanParams(query),
    })
    .then((r) => ({ ...r.data, counts: { open: 0, resolved: 0, ...r.data.counts } }))
/** Đóng việc sau khi đã xử lý ngoài hệ thống; 409 nếu việc đã được đóng. */
export const resolvePaymentIssue = (id: number, note: string) =>
  http.post<PaymentIssue>(`/admin/payments/issues/${id}/resolve`, { note }).then(data)
/** Hoàn tiền theo việc; hoàn đủ số của việc → việc tự đóng. */
export const refundPaymentIssue = (id: number, input: IssueRefundInput) =>
  http.post<PaymentIssue>(`/admin/payments/issues/${id}/refund`, input).then(data)
/** Gắn giao dịch "Không khớp đơn" vào đơn (tiền ghi vào sổ đơn đích, method payOS). */
export const assignPaymentIssue = (id: number, input: IssueAssignInput) =>
  http.post<PaymentIssue>(`/admin/payments/issues/${id}/assign`, input).then(data)
export const fetchBankTransactions = (query: BankTransactionQuery) =>
  http.get<PagedResult<BankTransaction>>('/admin/payments/transactions', { params: cleanParams(query) }).then(data)
export const fetchOnlinePayments = (code: string) =>
  http.get<ReservationOnlinePayments>(`${reservationPath(code)}/online-payments`).then(data)
