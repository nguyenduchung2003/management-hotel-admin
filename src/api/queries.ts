import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import type { InquiryQuery, SubscriberQuery } from '@/types/admin'
import type { ContentCollection } from '@/types/content'
import type { HistoryType, PriceLogQuery, PricedModule } from '@/types/homestay'
import type { AddonLineInput, BankTransactionQuery, CashBookQuery, PaymentIssueQuery, QuoteRequest, RebookQuoteInput, ReservationListQuery } from '@/types/reservation'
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
  floors: ['floors'] as const,
  amenities: ['amenities'] as const,
  amenityPrices: (id: number) => ['amenities', id, 'prices'] as const,
  priceLogs: ['price-logs'] as const,
  /** Bảng giá theo ngày của một hạng phòng / gói giá / dịch vụ. */
  catalogPrices: (module: PricedModule, id: string) => ['catalog-prices', module, id] as const,
  priceCalendar: ['price-calendar'] as const,
  priceSeasons: ['price-seasons'] as const,
  quote: (request: QuoteRequest | null) => ['quote', request] as const,
  /** Tính thử khi sửa đơn — ngoài nhánh `reservations` để lưu xong không gọi lại báo giá của lần vừa lưu. */
  addonLineQuote: (code: string, input: AddonLineInput | null) => ['folio-quote', 'addon', code, input] as const,
  stayQuote: (code: string, checkOut: string | null) => ['folio-quote', 'stay', code, checkOut] as const,
  rebookQuote: (code: string, input: RebookQuoteInput | null) => ['folio-quote', 'rebook', code, input] as const,
  payments: (code: string) => ['reservations', 'payments', code] as const,
  invoices: (code: string) => ['reservations', 'invoices', code] as const,
  onlinePayments: (code: string) => ['reservations', 'online-payments', code] as const,
  /** Việc cần xử lý & giao dịch ngân hàng payOS (trang Đối soát thanh toán + huy hiệu menu). */
  paymentIssues: ['payment-issues'] as const,
  bankTransactions: ['bank-transactions'] as const,
  /** Sổ quỹ (mọi dòng thu/hoàn) và danh sách khách còn phải thu. */
  cashBook: ['cash-book'] as const,
  receivables: ['receivables'] as const,
  promotions: ['promotions'] as const,
  settings: ['settings'] as const,
  siteImages: ['site-images'] as const,
  content: (collection: ContentCollection) => ['content', collection] as const,
  ratePlans: ['rate-plans'] as const,
  addons: ['addons'] as const,
  users: ['users'] as const,
  roles: ['roles'] as const,
  permissions: ['permissions'] as const,
  inquiries: ['inquiries'] as const,
  subscribers: ['subscribers'] as const,
  history: (type: HistoryType) => ['history', type] as const,
}

const CATALOG_KEYS: Record<HistoryType, readonly (readonly unknown[])[]> = {
  'room-type': [keys.rooms, keys.units, keys.floors, keys.amenities, keys.board, keys.calendar, keys.stats, keys.priceCalendar],
  'price-season': [keys.priceSeasons, keys.priceCalendar],
  amenity: [keys.amenities, keys.rooms],
  addon: [keys.addons],
  'rate-plan': [keys.ratePlans],
  promotion: [keys.promotions],
}
/** Mọi nơi cần làm mới khi một mục được phát hành, xoá, cất, khôi phục hoặc xoá vĩnh viễn. */
export const historyKeys = (type: HistoryType) => [...CATALOG_KEYS[type], keys.history(type), keys.priceLogs, ['quote']]

/** Danh sách đơn — làm mới mỗi 30 giây để thấy đơn mới và thao tác từ máy khác. */
export function useReservationList(query: ReservationListQuery) {
  return useQuery({
    queryKey: keys.list(query),
    queryFn: () => api.fetchReservations(query),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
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

export function useCalendar(from: string, days: number, enabled = true) {
  return useQuery({
    queryKey: [...keys.calendar, from, days],
    queryFn: () => api.fetchCalendar(from, days),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Sơ đồ phòng — làm mới mỗi 30 giây để lễ tân thấy thay đổi từ máy khác. */
export function useRoomBoard() {
  return useQuery({ queryKey: keys.board, queryFn: api.fetchRoomBoard, refetchInterval: 30_000 })
}

// Danh mục ít đổi; khi sửa ở trang quản trị thì mutation tự làm mới.
const catalog = { staleTime: 5 * 60_000 } as const

export const useRooms = () => useQuery({ queryKey: keys.rooms, queryFn: api.fetchRooms, ...catalog })
export const useAmenities = () => useQuery({ queryKey: keys.amenities, queryFn: api.fetchAmenities, ...catalog })
export const useFloors = () => useQuery({ queryKey: keys.floors, queryFn: api.fetchFloors, ...catalog })
export const useUnits = () => useQuery({ queryKey: keys.units, queryFn: api.fetchUnits, ...catalog })
export const usePromotions = () => useQuery({ queryKey: keys.promotions, queryFn: api.fetchPromotions })
export const useSettings = () => useQuery({ queryKey: keys.settings, queryFn: api.fetchSettings })
/** Thông tin hiển thị (tên, địa chỉ, giờ nhận/trả phòng) — khoá nằm dưới `settings` để lưu Cài đặt là làm mới luôn. */
export const useHomestayInfo = () =>
  useQuery({
    queryKey: [...keys.settings, 'public'],
    queryFn: api.fetchHomestayInfo,
    staleTime: 5 * 60_000,
  })
export const useSiteImages = () => useQuery({ queryKey: keys.siteImages, queryFn: api.fetchSiteImages })
export const useContent = <C extends ContentCollection>(collection: C) =>
  useQuery({ queryKey: keys.content(collection), queryFn: () => api.fetchContent(collection) })
export const useRatePlans = () => useQuery({ queryKey: keys.ratePlans, queryFn: api.fetchRatePlans, ...catalog })
export const useAddons = () => useQuery({ queryKey: keys.addons, queryFn: api.fetchAddons, ...catalog })
export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: api.fetchUsers })
export const useRoles = (enabled = true) => useQuery({ queryKey: keys.roles, queryFn: api.fetchRoles, enabled })
export const usePermissions = (enabled = true) =>
  useQuery({
    queryKey: keys.permissions,
    queryFn: api.fetchPermissions,
    staleTime: Infinity,
    enabled,
  })
export const useInquiries = (query: InquiryQuery) =>
  useQuery({
    queryKey: [...keys.inquiries, query],
    queryFn: () => api.fetchInquiries(query),
    placeholderData: keepPreviousData,
  })
/** Số thư liên hệ chưa ai xử lý — huy hiệu ở menu. */
export const useNewInquiryCount = () =>
  useQuery({
    queryKey: [...keys.inquiries, 'new-count'],
    queryFn: () => api.fetchInquiries({ page: 1, pageSize: 1 }),
    select: (page) => page.counts.new,
    refetchInterval: 60_000,
  })
export const useSubscribers = (query: SubscriberQuery) =>
  useQuery({
    queryKey: [...keys.subscribers, query],
    queryFn: () => api.fetchSubscribers(query),
    placeholderData: keepPreviousData,
  })

/** `request = null` → chưa đủ thông tin, không gọi API. */
export function useQuote(request: QuoteRequest | null) {
  return useQuery({
    queryKey: keys.quote(request),
    queryFn: request ? () => api.fetchQuote(request) : skipToken,
    placeholderData: keepPreviousData,
  })
}

/** Tính thử việc thêm dịch vụ vào đơn; `input = null` → chưa đủ thông tin. */
export const useAddonLineQuote = (code: string, input: AddonLineInput | null) =>
  useQuery({
    queryKey: keys.addonLineQuote(code, input),
    queryFn: input ? () => api.quoteAddonLine(code, input) : skipToken,
    gcTime: 0,
  })

/** Tính thử việc đổi ngày trả phòng; `checkOut = null` → chưa chọn ngày. */
export const useStayQuote = (code: string, checkOut: string | null) =>
  useQuery({
    queryKey: keys.stayQuote(code, checkOut),
    queryFn: checkOut ? () => api.quoteStayChange(code, checkOut) : skipToken,
    gcTime: 0,
  })

/** Tính thử việc đổi hạng / dời ngày; `input = null` → chưa có gì khác đơn hiện tại. */
export const useRebookQuote = (code: string, input: RebookQuoteInput | null) =>
  useQuery({
    queryKey: keys.rebookQuote(code, input),
    queryFn: input ? () => api.quoteRebook(code, input) : skipToken,
    gcTime: 0,
  })

export const useAmenityPrices = (id: number | null) =>
  useQuery({
    queryKey: keys.amenityPrices(id ?? 0),
    queryFn: id === null ? skipToken : () => api.fetchAmenityPrices(id),
  })

export const useCatalogPrices = (module: PricedModule, id: string) =>
  useQuery({ queryKey: keys.catalogPrices(module, id), queryFn: () => api.fetchCatalogPrices(module, id) })

export const usePriceSeasons = () => useQuery({ queryKey: keys.priceSeasons, queryFn: api.fetchPriceSeasons })

export const usePriceCalendar = (from: string, days: number) =>
  useQuery({
    queryKey: [...keys.priceCalendar, from, days],
    queryFn: () => api.fetchPriceCalendar(from, days),
    placeholderData: keepPreviousData,
  })

export const useHistory = (type: HistoryType, page: number, pageSize: number) =>
  useQuery({
    queryKey: [...keys.history(type), page, pageSize],
    queryFn: () => api.fetchHistory(type, page, pageSize),
    placeholderData: keepPreviousData,
  })

export function usePriceLogs(query: PriceLogQuery) {
  return useQuery({
    queryKey: [...keys.priceLogs, query],
    queryFn: () => api.fetchPriceLogs(query),
    placeholderData: keepPreviousData,
  })
}

/** `code` rỗng → chưa gọi API (hộp thoại chưa mở). */
export const usePayments = (code: string) =>
  useQuery({ queryKey: keys.payments(code), queryFn: () => api.fetchPayments(code), enabled: code !== '' })
export const useInvoices = (code: string) => useQuery({ queryKey: keys.invoices(code), queryFn: () => api.fetchInvoices(code) })

export const useOnlinePayments = (code: string, enabled = true) =>
  useQuery({ queryKey: keys.onlinePayments(code), queryFn: () => api.fetchOnlinePayments(code), enabled })

export const usePaymentIssues = (query: PaymentIssueQuery) =>
  useQuery({
    queryKey: [...keys.paymentIssues, query],
    queryFn: () => api.fetchPaymentIssues(query),
    placeholderData: keepPreviousData,
  })

/** Số việc tiền đang mở — huy hiệu ở menu; làm mới mỗi phút vì webhook/đối soát tạo việc ở nền. */
export const useOpenPaymentIssueCount = () =>
  useQuery({
    queryKey: [...keys.paymentIssues, 'open-count'],
    queryFn: () => api.fetchPaymentIssues({ resolution: 'open', page: 1, pageSize: 1 }),
    select: (page) => page.counts.open,
    refetchInterval: 60_000,
  })

export const useBankTransactions = (query: BankTransactionQuery) =>
  useQuery({
    queryKey: [...keys.bankTransactions, query],
    queryFn: () => api.fetchBankTransactions(query),
    placeholderData: keepPreviousData,
  })

export const useCashBook = (query: CashBookQuery) =>
  useQuery({
    queryKey: [...keys.cashBook, query],
    queryFn: () => api.fetchCashBook(query),
    placeholderData: keepPreviousData,
  })

/** Khách còn phải thu — làm mới mỗi phút vì lễ tân khác cũng thu tiền. */
export const useReceivables = () =>
  useQuery({ queryKey: keys.receivables, queryFn: api.fetchReceivables, refetchInterval: 60_000 })
