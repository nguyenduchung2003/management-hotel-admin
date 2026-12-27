import { Link } from 'react-router'
import { useCurrentShift } from '@/api/cashShift'
import { useCan } from '@/hooks/useCan'

/** Nhắc khi ghi tiền mặt mà chưa mở ca. Chỉ nhắc: khoản vẫn ghi được và được nhận vào ca mở sau. */
export function CashShiftHint() {
  const can = useCan()
  const current = useCurrentShift(can('invoice:view'))
  if (!current.data || current.data.shift) return null
  return (
    <p className="-mt-3 mb-4 text-sm text-warning" role="status">
      Chưa mở ca tiền mặt, khoản này sẽ ghi là ngoài ca.{' '}
      {can('cash-shift:manage') && (
        <Link to="/so-quy?tab=ca" className="underline">
          Mở ca
        </Link>
      )}
    </p>
  )
}
