import type { Housekeeping } from './homestay'
import type { PaymentStatus, ReservationStatus } from './reservation'

/** Khớp RoomCalendarDtos của be_admin. */
export interface CalendarStay {
  code: string
  guestName: string
  status: ReservationStatus
  paymentStatus: PaymentStatus
  checkIn: string
  checkOut: string
  /** Phòng bị giữ tới ngày này (không gồm); khác `checkOut` khi khách ở quá ngày trả. */
  heldUntil: string
  overdueNights: number
  adults: number
  children: number
  /** Có giá trị ở hàng "Chưa xếp phòng" nghĩa là phòng cũ đã bị xoá. */
  roomNumber: string | null
  groupCode: string | null
}

export interface CalendarRoomBlock {
  id: number
  startDate: string
  /** Đêm cuối, tính cả đêm này. */
  endDate: string
  reason: string
}

export interface CalendarRoomLine {
  roomId: number
  number: string
  floorName: string
  outOfService: boolean
  note: string | null
  stays: CalendarStay[]
  blocks: CalendarRoomBlock[]
}

export interface CalendarTypeRows {
  roomTypeId: number
  roomTypeName: string
  sellable: number
  /** Số phòng còn bán từng đêm, cùng thứ tự với `dates`; âm = đang thiếu phòng. */
  free: number[]
  rooms: CalendarRoomLine[]
  unassigned: CalendarStay[]
}

export interface RoomCalendarData {
  from: string
  days: number
  today: string
  dates: string[]
  roomTypes: CalendarTypeRows[]
}

/** Khớp HousekeepingDtos của be_admin. */
export interface HousekeepingItem {
  roomId: number
  number: string
  floorId: number
  floorName: string
  roomTypeName: string
  status: Housekeeping
  /** none = phòng trống; staying = còn ở tiếp; leaving = trả hôm nay, chưa đi; overdue = quá ngày trả, chưa đi. */
  guest: 'none' | 'staying' | 'leaving' | 'overdue'
  leftToday: boolean
  /** Khách đến hôm nay cần phòng này. */
  neededToday: boolean
  outOfService: boolean
  cleanedAt: string | null
  cleanedBy: string | null
}

export interface HousekeepingBoard {
  date: string
  rooms: HousekeepingItem[]
}

export interface HousekeepingChange {
  roomId: number
  status: Housekeeping
  /** Trạng thái đang thấy trên màn hình; người khác vừa đổi thì máy chủ bỏ qua phòng này. */
  expected: Housekeeping
}

export interface HousekeepingResult {
  updated: { roomId: number; number: string; status: Housekeeping; previous: Housekeeping }[]
  skipped: { roomId: number; number: string | null; reason: string }[]
}
