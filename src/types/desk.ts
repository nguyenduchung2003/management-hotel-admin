import type { AdminCreateReservationInput, CounterCollectMethod, GuestDetails } from '@/types/reservation'

/** Khoản thu gửi kèm khi nhận / trả phòng. `requestId` sinh một lần mỗi lần mở hộp thoại. */
export interface DeskCollect {
  method: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
  amount: number
  requestId: string
}

export type DeskDeposit = Omit<DeskCollect, 'requestId'>

export interface DeskCheckOutInput {
  collect: DeskCollect
  /** Tính thêm các đêm ở quá hạn: tổng tiền đơn sau khi tính, lấy từ báo giá đổi ngày trả. */
  extendedTotal?: number
  /** Không tính các đêm ở quá hạn, kèm lý do. */
  waiveReason?: string
}

export interface DeskCreateInput {
  order: AdminCreateReservationInput
  deposit?: DeskDeposit
  /** Nhận phòng ngay sau khi tạo; `unitId` bỏ trống = máy chủ tự xếp phòng. */
  checkIn: boolean
  unitId?: string
}

/** Một hạng phòng trong bảng so sánh. `total` = tiền phòng + phụ thu tiện nghi; `reason` = vì sao không chọn được. */
export interface TypeAvailability {
  roomTypeId: number
  name: string
  maxAdults: number
  maxChildren: number
  available: number
  sellable: number
  pricePerNight: number | null
  total: number | null
  reason: string | null
}

export interface AvailabilityQuery {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  ratePlanId: string
}

export interface UsablePromotion {
  code: string
  label: string
  discount: number
  memberOnly: boolean
}

export interface ReturningGuest {
  title: GuestDetails['title'] | null
  fullName: string
  email: string | null
  country: string | null
  /** Số lần đã nhận phòng. */
  stays: number
  lastStay: string | null
}
