import dayjs from 'dayjs'
import { NIGHT_ENDS_HOUR } from '@/utils/reservationRules'
import { addDays, DATE_FORMAT, nowHour, todayISO } from '@/utils/stay'

/** Điền sẵn form tạo đơn từ link của lịch phòng / sơ đồ phòng. */
export interface CreatePrefill {
  checkIn: string
  checkOut: string
  roomId?: string
  unitId?: string
}

const isoDate = (raw: string | null) =>
  raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && dayjs(raw).isValid() && dayjs(raw).format(DATE_FORMAT) === raw ? raw : null

const id = (raw: string | null) => (raw && /^\d{1,18}$/.test(raw) ? raw : undefined)

/** Mọi tham số đều tuỳ chọn; tham số sai (ngày quá khứ, ngày trả trước ngày nhận, id lạ) thì bỏ qua như không có. */
export function readCreateParams(params: URLSearchParams): CreatePrefill {
  const today = todayISO()
  const earliest = nowHour() < NIGHT_ENDS_HOUR ? addDays(today, -1) : today
  const from = isoDate(params.get('checkIn'))
  const checkIn = from && from >= earliest ? from : today
  const to = from === checkIn ? isoDate(params.get('checkOut')) : null
  const checkOut = to && to > checkIn && dayjs(to).diff(dayjs(checkIn), 'day') <= 365 ? to : addDays(checkIn, 1)
  return { checkIn, checkOut, roomId: id(params.get('roomId')), unitId: id(params.get('unitId')) }
}
