import type { Housekeeping } from '@/types/homestay'
import type { GalleryCategory, OfferCategory, Schedule } from '@/types/content'
import { todayISO } from './stay'

export const HOUSEKEEPING_LABELS: Record<Housekeeping, string> = {
  clean: 'Đã dọn',
  dirty: 'Cần dọn',
  inspecting: 'Đang kiểm tra',
}

export const OFFER_CATEGORY_LABELS: Record<OfferCategory, string> = {
  package: 'Gói trải nghiệm',
  seasonal: 'Theo mùa / dịp lễ',
  'long-stay': 'Lưu trú dài ngày',
  couple: 'Cặp đôi',
}

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory, string> = {
  rooms: 'Phòng nghỉ',
  common: 'Không gian chung',
  dining: 'Ẩm thực',
  spa: 'Spa',
  'old-quarter': 'Phố cổ',
}

export type ScheduleState = 'live' | 'scheduled' | 'ended' | 'off'

export const SCHEDULE_LABELS: Record<ScheduleState, { label: string; color: string }> = {
  live: { label: 'Đang hiển thị', color: 'green' },
  scheduled: { label: 'Đã lên lịch', color: 'blue' },
  ended: { label: 'Hết lịch', color: 'default' },
  off: { label: 'Đang ẩn', color: 'default' },
}

/** Trạng thái hiển thị trên site khách hôm nay. `validUntil` (ưu đãi) cũng làm mục hết hạn. */
export function scheduleState(item: Schedule & { validUntil?: string }, today = todayISO()): ScheduleState {
  if (!item.active) return 'off'
  if (item.startsAt && today < item.startsAt) return 'scheduled'
  if ((item.endsAt && today > item.endsAt) || (item.validUntil && today > item.validUntil)) return 'ended'
  return 'live'
}
