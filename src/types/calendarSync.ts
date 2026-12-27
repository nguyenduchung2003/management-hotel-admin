import type { GuestDetails } from './reservation'

/** Đồng bộ lịch OTA qua iCal (be_admin: CalendarSyncDtos). */

export interface SyncChannel {
  id: number
  roomTypeId: number
  otaChannel: string
  channelName: string
  /** Tên gợi nhớ do nhân viên đặt. */
  name: string | null
  /** Đường dẫn đã che mã bí mật; máy chủ không trả đường dẫn đầy đủ. */
  maskedUrl: string
  active: boolean
  syncing: boolean
  lastAttemptAt: string | null
  lastSuccessAt: string | null
  lastError: string | null
  lastWarning: string | null
  /** Kênh trả lịch trống trong khi đang giữ chỗ: chỗ cũ vẫn giữ tới khi có người xác nhận. */
  suspiciousEmpty: boolean
  held: number
  conflicts: number
}

export interface SyncRoomType {
  id: number
  name: string
  units: number
  hasExport: boolean
  /** Chỉ có khi người xem có quyền channel:manage. */
  exportUrl: string | null
  channels: SyncChannel[]
}

/** held: đang giữ phòng · paired: đã có đơn · conflict: trùng phòng · ignored: bỏ qua · gone: kênh đã bỏ lịch nhưng đơn còn. */
export type SyncOutcome = 'held' | 'paired' | 'conflict' | 'ignored' | 'gone'

export interface SyncEvent {
  id: number
  channelId: number
  channelName: string
  otaChannel: string
  roomTypeId: number
  roomTypeName: string
  checkIn: string
  checkOut: string
  outcome: SyncOutcome
  rooms: string[]
  missingNights: string[]
  reservationCode: string | null
  datesDiffer: boolean
  reference: string | null
  firstSeenAt: string
  resolvedBy: string | null
}

export interface SyncOverview {
  /** 0 = không tự tải. */
  intervalMinutes: number
  otaChannels: { code: string; label: string }[]
  roomTypes: SyncRoomType[]
  events: SyncEvent[]
}

export interface SyncAttention {
  conflicts: number
  gone: number
  failing: number
}

export interface SyncResult {
  added: number
  changed: number
  removed: number
  skipped: number
  conflicts: number
}

export interface SyncOrderInput {
  ratePlanId: number
  adults: number
  children: number
  guest: GuestDetails
  reference: string
  total: number
  collected: boolean
  commission?: number
  allowDuplicate: boolean
  requestId: string
}
