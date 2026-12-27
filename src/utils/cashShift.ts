import { MOVEMENT_KIND_LABELS, type ShiftLine } from '@/types/cashShift'
import { formatVND } from '@/utils/money'
import { PAYMENT_KIND_LABELS } from '@/utils/reservationLabels'

/** +1.500.000đ / −200.000đ / 0đ — dấu nằm trong chữ, không chỉ ở màu. */
export function signedVND(amount: number) {
  if (amount === 0) return formatVND(0)
  return `${amount > 0 ? '+' : '−'}${formatVND(Math.abs(amount))}`
}

/** "Đủ" / "Thừa 10.000đ" / "Thiếu 10.000đ". */
export function differenceText(difference: number) {
  if (difference === 0) return 'Đủ, không lệch'
  return `${difference > 0 ? 'Thừa' : 'Thiếu'} ${formatVND(Math.abs(difference))}`
}

export function lineLabel(line: ShiftLine) {
  if (line.type === 'payment' || line.type === 'refund') return PAYMENT_KIND_LABELS[line.type]
  return MOVEMENT_KIND_LABELS[line.type]
}
