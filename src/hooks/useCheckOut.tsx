import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CheckOutModal, type CheckOutTarget } from '@/components/CheckOutModal'

/**
 * Mở hộp thoại trả phòng từ bất kỳ đâu. Khách ở quá ngày mà chọn tính tiền đêm thêm: gọi `onExtend` nếu có
 * (trang chi tiết đơn), không thì sang trang đơn với `?gia-han=1` để mở sẵn “Đổi ngày trả”.
 */
export function useCheckOut(options: { onExtend?: () => void; onDone?: () => void } = {}) {
  const navigate = useNavigate()
  const [state, setState] = useState<{ target: CheckOutTarget; open: boolean; key: number } | null>(null)
  const open = (target: CheckOutTarget) => setState((prev) => ({ target, open: true, key: (prev?.key ?? 0) + 1 }))
  const modal = state ? (
    <CheckOutModal
      key={state.key}
      target={state.target}
      open={state.open}
      onClose={() => setState((prev) => (prev ? { ...prev, open: false } : prev))}
      onExtend={(code) => (options.onExtend ? options.onExtend() : navigate(`/dat-phong/${encodeURIComponent(code)}?gia-han=1`))}
      onDone={options.onDone}
    />
  ) : null
  return { open, modal }
}
