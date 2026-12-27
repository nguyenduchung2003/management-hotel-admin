import type { AdminCreateReservationInput } from '@/types/reservation'

export interface OtaValues {
  channel?: string
  reference?: string
  total?: number
  /** Phần trăm hoa hồng, chỉ để tính ra số tiền gửi máy chủ. */
  commissionRate?: number
  collected?: boolean
}

export const commissionOf = (total?: number, rate?: number) => (total && rate ? Math.round((total * rate) / 100) : undefined)

/** Đủ thông tin thì ra phần `ota` gửi máy chủ; thiếu thì undefined (form tự báo lỗi). */
export function toOtaInput(v?: OtaValues): AdminCreateReservationInput['ota'] {
  if (!v?.channel || !v.reference?.trim() || !v.total) return undefined
  return {
    channel: v.channel,
    reference: v.reference.trim(),
    total: v.total,
    collected: v.collected === true,
    commission: commissionOf(v.total, v.commissionRate),
  }
}
