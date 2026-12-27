import { Link, useLocation } from 'react-router'
import { useSyncAttention } from '@/api/calendarSync'

/** Trùng phòng từ OTA phải thấy ở mọi trang: khách có thể tới mà không còn phòng. */
export function ConflictBanner() {
  const { pathname } = useLocation()
  const conflicts = useSyncAttention().data?.conflicts
  if (!conflicts || pathname === '/dong-bo-lich') return null
  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[4px] border border-danger bg-[#FBEAE7] px-4 py-2.5 text-sm text-ink">
      <span>
        <strong>{conflicts} đặt phòng từ OTA bị trùng,</strong> không còn phòng để giữ.
      </span>
      <Link to="/dong-bo-lich" className="font-semibold underline">
        Xem và xử lý
      </Link>
    </div>
  )
}
