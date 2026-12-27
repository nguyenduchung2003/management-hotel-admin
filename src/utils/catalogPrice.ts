import type { PricedModule, PriceUnit, Room } from '@/types/homestay'
import { formatVND } from './money'

/** Sàn / trần giá phòng một đêm (khớp be_admin). */
export const ROOM_PRICE = { min: 10_000, max: 100_000_000 } as const
export const MAX_SERVICE_PRICE = 100_000_000

export const UNIT_LABELS: Record<PriceUnit, string> = {
  per_night: 'Mỗi đêm',
  per_stay: 'Mỗi lượt lưu trú',
}
export const UNIT_SHORT: Record<PriceUnit, string> = { per_night: '/đêm', per_stay: '/lượt' }
export const UNIT_OPTIONS = (Object.keys(UNIT_LABELS) as PriceUnit[]).map((value) => ({ value, label: UNIT_LABELS[value] }))

/** 70000 + per_night → "70.000đ/đêm"; 0 → "Miễn phí". */
export const unitPriceText = (price: number, unit: PriceUnit) => (price > 0 ? `${formatVND(price)}${UNIT_SHORT[unit]}` : 'Miễn phí')

/** 0.9 → "−10% (×0,9)" */
export function factorText(factor: number): string {
  if (factor === 1) return 'Giá gốc (×1)'
  const percent = Math.round((factor - 1) * 100)
  return `${percent > 0 ? '+' : '−'}${Math.abs(percent)}% (×${factor.toLocaleString('vi-VN', { maximumFractionDigits: 2 })})`
}

/** Hệ số gói giá: 0,10 – 3,00, tối đa 2 chữ số thập phân (khớp be_admin). */
export const factorRules = [
  { required: true, message: 'Nhập hệ số giá' },
  {
    validator: (_: unknown, value?: number | null) => {
      if (value === undefined || value === null) return Promise.resolve()
      if (value < 0.1) return Promise.reject(new Error('Hệ số tối thiểu 0,1'))
      if (value > 3) return Promise.reject(new Error('Hệ số tối đa 3'))
      return Number(value.toFixed(2)) === value ? Promise.resolve() : Promise.reject(new Error('Tối đa 2 chữ số thập phân'))
    },
  },
]

/** Một mức giá viết gọn theo loại danh mục (giá ngày thường với hạng phòng). */
export function catalogPriceText(module: PricedModule, price: { value: number; unit: PriceUnit | null }): string {
  if (module === 'rate-plans') return factorText(price.value)
  if (module === 'addons') return unitPriceText(price.value, price.unit ?? 'per_stay')
  return formatVND(price.value)
}

/** Giá ngày thường của hạng phòng tại `date`, tính cả giá hẹn gần nhất. */
export const weekdayPriceOn = (room: Room, date: string) =>
  room.nextPrice && room.nextPrice.effectiveFrom <= date ? room.nextPrice.value : room.basePrice

export const roundThousand = (amount: number) => Math.round(amount / 1000) * 1000

/** Thứ trong tuần theo ISO (1 = thứ Hai … 7 = Chủ nhật). */
export const ISO_WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: 'thứ Hai' },
  { value: 2, label: 'thứ Ba' },
  { value: 3, label: 'thứ Tư' },
  { value: 4, label: 'thứ Năm' },
  { value: 5, label: 'thứ Sáu' },
  { value: 6, label: 'thứ Bảy' },
  { value: 7, label: 'Chủ nhật' },
]

/** [5, 6] → "đêm thứ Sáu, thứ Bảy"; rỗng → null. */
export function weekendText(days: number[]): string | null {
  const names = ISO_WEEKDAYS.filter((d) => days.includes(d.value)).map((d) => d.label)
  return names.length ? `đêm ${names.join(', ')}` : null
}

export const WEEKEND_OPTIONS = ISO_WEEKDAYS.map((d) => ({ value: d.value, label: `Đêm ${d.label}` }))

/** Checkbox.Group trả theo thứ tự bấm, máy chủ và màn hình dùng thứ tự trong tuần. */
export const sortDays = (days: number[]) => [...days].sort((a, b) => a - b)
