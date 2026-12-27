import { addDays, formatDate, nightsBetween } from './stay'

export interface NewStay {
  /** Đêm đầu. */
  start: string
  /** Đêm cuối, tính cả đêm này. */
  end: string
  roomTypeId: string | number
  /** Phòng vật lý; bỏ trống = chỉ chọn hạng. */
  unitId?: string | number
}

/** Link mở form tạo đơn đã điền sẵn ngày, hạng, phòng. */
export function newStayPath({ start, end, roomTypeId, unitId }: NewStay): string {
  const params = new URLSearchParams({ checkIn: start, checkOut: addDays(end, 1), roomId: String(roomTypeId) })
  if (unitId !== undefined) params.set('unitId', String(unitId))
  return `/dat-phong/moi?${params}`
}

/** "nhận 27/12, trả 29/12 · 2 đêm" */
export const stayText = (start: string, end: string) =>
  `nhận ${formatDate(start).slice(0, 5)}, trả ${formatDate(addDays(end, 1)).slice(0, 5)} · ${nightsBetween(start, addDays(end, 1))} đêm`

export interface NightRow {
  key: string
  label: string
  roomTypeId: string | number
  unitId?: string | number
}

/** Khoảng đêm đang chọn trên một hàng của lịch. `open` = mới bấm ngày đầu, bấm tiếp là chọn ngày cuối. */
export interface NightSelection extends NewStay {
  row: NightRow
  open: boolean
}

/** Bấm ngày đầu, bấm tiếp ngày cuối cùng hàng. Giữa hai ngày có đêm không trống thì tính là chọn lại từ đầu. */
export function pickNight(current: NightSelection | null, row: NightRow, date: string, isFree: (date: string) => boolean): NightSelection {
  const fresh = { row, roomTypeId: row.roomTypeId, unitId: row.unitId, start: date, end: date, open: true }
  if (!current?.open || current.row.key !== row.key || date < current.start) return fresh
  for (let day = current.start; day <= date; day = addDays(day, 1)) if (!isFree(day)) return fresh
  return { ...current, end: date, open: false }
}
