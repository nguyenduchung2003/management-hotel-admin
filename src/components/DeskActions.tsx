import { Button, Tooltip } from 'antd'
import { Link } from 'react-router'
import type { Reservation } from '@/types/reservation'
import { actionError, earlyNights, isAwaitingTransfer } from '@/utils/reservationRules'

type Arrival = Pick<Reservation, 'code' | 'status' | 'paymentStatus' | 'paymentMethod' | 'checkIn' | 'checkOut'>
type Departure = Pick<Reservation, 'code' | 'paymentStatus' | 'checkIn' | 'checkOut'>

const detailPath = (code: string) => `/dat-phong/${encodeURIComponent(code)}`

/** Việc tiếp theo với một khách đến: nhận phòng, thu tiền, chờ chuyển khoản, hoặc xử lý đơn đã hết ngày ở. */
export function ArrivalAction({
  arrival,
  blocked,
  onCheckIn,
  onCollect,
}: {
  arrival: Arrival
  /** Lý do chưa nhận phòng được từ phía phòng (hết phòng trống…). */
  blocked?: string
  onCheckIn: () => void
  onCollect: () => void
}) {
  // Tiền payOS tự xác nhận khi ngân hàng báo có: không cho bấm "đã thu" tay
  if (isAwaitingTransfer(arrival)) return <Link to={detailPath(arrival.code)}>Chờ chuyển khoản</Link>
  if (arrival.status === 'pending_payment') {
    return (
      <Button size="small" onClick={onCollect}>
        Thu tiền
      </Button>
    )
  }
  const late = actionError('check_in', arrival)
  if (late) {
    return (
      <Tooltip title={`${late} Mở đơn để đánh dấu không đến hoặc huỷ.`}>
        <Link to={detailPath(arrival.code)}>Xử lý đơn</Link>
      </Tooltip>
    )
  }
  return (
    <Tooltip title={blocked}>
      <span>
        <Button size="small" type="primary" disabled={Boolean(blocked)} onClick={onCheckIn}>
          Nhận phòng
        </Button>
      </span>
    </Tooltip>
  )
}

/** Việc tiếp theo với một khách đi: trả phòng, còn thiếu tiền thì hộp thoại trả phòng thu luôn. Chưa tới ngày trả thì chỉ thu tiền. */
export function DepartureAction({
  stay,
  size = 'small',
  onCheckOut,
  onCollect,
}: {
  stay: Departure
  size?: 'small' | 'middle'
  onCheckOut: () => void
  onCollect: () => void
}) {
  const early = earlyNights({ status: 'checked_in', checkIn: stay.checkIn, checkOut: stay.checkOut }) > 0
  return early && stay.paymentStatus === 'unpaid' ? (
    <Button size={size} type={size === 'middle' ? 'primary' : 'default'} onClick={onCollect}>
      Thu tiền
    </Button>
  ) : (
    <Button size={size} type="primary" onClick={onCheckOut}>
      Trả phòng
    </Button>
  )
}
