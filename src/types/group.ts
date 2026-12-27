import type { CounterCollectMethod, GuestDetails, PaymentStatus, QuoteRequest, ReservationSource, ReservationStatus } from '@/types/reservation'

/** Một phòng của đoàn = một đơn riêng. `due` = 0 khi đơn đã huỷ / không đến. */
export interface GroupOrder {
  code: string
  reservationStatus: ReservationStatus
  paymentStatus: PaymentStatus
  roomTypeName: string
  roomNumber: string | null
  checkIn: string
  checkOut: string
  adults: number
  children: number
  total: number
  netPaid: number
  due: number
}

/** Tổng chỉ cộng các đơn chưa huỷ. `collectBlocked` = vì sao chưa thu chung được; null = thu được. */
export interface ReservationGroup {
  groupCode: string
  orders: GroupOrder[]
  total: number
  netPaid: number
  due: number
  collectBlocked: string | null
}

export interface CreateGroupInput {
  /** Mỗi phần tử là một phòng (2–20), cùng ngày nhận và ngày trả. */
  rooms: QuoteRequest[]
  guest: GuestDetails
  paymentStatus: Extract<PaymentStatus, 'unpaid' | 'paid'>
  source: ReservationSource
  internalNote?: string
  collectMethod?: CounterCollectMethod
  paymentReference?: string
  sharedReference?: boolean
  holdHours?: number
  requestId: string
  /** Tổng cả đoàn đang hiện trên màn hình; lệch thì máy chủ từ chối. */
  expectedTotal: number
}

export interface CollectGroupInput {
  method: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
  requestId: string
  /** Số còn thiếu đang hiện trên màn hình; lệch với sổ thì máy chủ từ chối. */
  expectedAmount: number
}
