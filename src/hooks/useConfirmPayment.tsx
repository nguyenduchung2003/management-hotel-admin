import { useState } from 'react'
import { ConfirmPaymentModal, type ConfirmPaymentTarget } from '@/components/ConfirmPaymentModal'

/** Mở hộp thoại xác nhận thanh toán từ bất kỳ đâu (chi tiết đơn, tổng quan, sơ đồ phòng). */
export function useConfirmPayment() {
  const [state, setState] = useState<{ target: ConfirmPaymentTarget; open: boolean; key: number } | null>(null)
  const open = (target: ConfirmPaymentTarget) => setState((prev) => ({ target, open: true, key: (prev?.key ?? 0) + 1 }))
  const modal = state ? (
    <ConfirmPaymentModal
      key={state.key}
      target={state.target}
      open={state.open}
      onClose={() => setState((prev) => (prev ? { ...prev, open: false } : prev))}
    />
  ) : null
  return { open, modal }
}
