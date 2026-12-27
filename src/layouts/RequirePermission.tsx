import { Button, Result } from 'antd'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { homePath } from '@/app/permissions'
import { useCan, useCurrentUser } from '@/hooks/useCan'

/** Chặn trang khi thiếu quyền (có MỘT trong các quyền là đủ). Máy chủ vẫn kiểm tra ở từng API. */
export function RequirePermission({ any }: { any: string[] }) {
  const can = useCan()
  const home = homePath(useCurrentUser()?.permissions ?? [])
  const { pathname } = useLocation()
  if (can(...any)) return <Outlet />
  // Người không xem được Tổng quan (vd. nhân viên dọn phòng) vào thẳng trang của họ
  if (pathname === '/') return <Navigate to={home} replace />
  return (
    <Result
      status="403"
      title="Bạn không có quyền xem trang này"
      subTitle="Liên hệ quản trị viên nếu bạn cần được cấp quyền."
      extra={
        <Link to={home}>
          <Button type="primary">Về trang của tôi</Button>
        </Link>
      }
    />
  )
}
