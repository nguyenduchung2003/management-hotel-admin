/** GET /api/admin/reports. Tiền tính bằng đồng, ngày YYYY-MM-DD gồm cả hai đầu. null = không có gì để chia. */
export interface ReportOutcomes {
  total: number
  stayed: number
  waiting: number
  cancelled: number
  noShow: number
  /** Tự huỷ vì quá hạn giữ phòng, không tính vào tỷ lệ huỷ. */
  expired: number
  cancelRate: number | null
  noShowRate: number | null
  /** Tiền giữ lại từ đơn huỷ / không đến, đã trừ phần đang chờ hoàn. */
  retained: number
}

export interface ReportTotals {
  moneyIn: number
  moneyOut: number
  net: number
  netOta: number
  expenses: number
  netAfterExpenses: number
  roomRevenue: number
  serviceRevenue: number
  earlyCheckoutFee: number
  revenue: number
  commission: number
  nightsSold: number
  nightsAvailable: number
  occupancy: number | null
  adr: number | null
  revpar: number | null
  outcomes: ReportOutcomes
}

export interface ReportPoint {
  from: string
  to: string
  moneyIn: number
  moneyOut: number
  net: number
  roomRevenue: number
  /** Dịch vụ + phụ thu + phí trả sớm. */
  serviceRevenue: number
  nightsSold: number
  nightsAvailable: number
  occupancy: number | null
  expenses: number
}

export interface ReportMethodRow {
  method: string
  label: string
  moneyIn: number
  moneyOut: number
  net: number
}

export interface ReportChannelRow {
  key: string
  label: string
  orders: number
  cancelled: number
  noShow: number
  nights: number
  revenue: number
  commission: number
  afterCommission: number
}

export interface ReportRoomTypeRow {
  roomTypeId: number | null
  name: string
  nightsSold: number
  nightsAvailable: number
  occupancy: number | null
  adr: number | null
  revpar: number | null
  roomRevenue: number
}

export interface Report {
  from: string
  to: string
  /** Số liệu tính tới hết ngày này: cuối kỳ, hoặc hôm nay nếu kỳ chưa hết. */
  countedTo: string
  previousFrom: string
  previousTo: string
  current: ReportTotals
  previous: ReportTotals
  /** Thực thu theo cách của trang Tổng quan (đơn nhận phòng trong kỳ). */
  netByArrival: number
  upcoming: { nights: number; roomRevenue: number }
  daily: boolean
  series: ReportPoint[]
  methods: ReportMethodRow[]
  channels: ReportChannelRow[]
  roomTypes: ReportRoomTypeRow[]
  expenses: { category: string; label: string; amount: number }[]
}

export interface ReportRange {
  from: string
  to: string
}
