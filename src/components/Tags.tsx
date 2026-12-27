import { Tag } from 'antd'
import type { PaymentStatus, ReservationStatus } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { PAYMENT_STATUS_LABELS, STATUS_LABELS } from '@/utils/reservationLabels'

export function StatusTag({ status }: { status: ReservationStatus }) {
  const { label, color } = STATUS_LABELS[status]
  return <Tag color={color}>{label}</Tag>
}

/**
 * Trạng thái thanh toán. Truyền `net` (thực thu) và `total` thì đơn mới thu một phần hiện rõ “Đã thu X, còn Y”
 * thay cho “Chưa thanh toán”; đơn khách chọn đặt cọc online (`deposit`) ghi “Đã cọc X, còn Y trả tại homestay”. Đơn đã huỷ / không đến không còn khoản phải thu: đừng truyền `net`.
 */
export function PaymentTag({ status, net, total, deposit }: { status: PaymentStatus; net?: number; total?: number; deposit?: number }) {
  const { label, color } = PAYMENT_STATUS_LABELS[status]
  if (status === 'unpaid' && net !== undefined && total !== undefined && net > 0 && total > net) {
    return (
      <Tag color="gold" className="whitespace-normal! lining-nums tabular-nums">
        {deposit !== undefined && net >= deposit
          ? `Đã cọc ${formatVND(net)}, còn ${formatVND(total - net)} trả tại homestay`
          : `Đã thu ${formatVND(net)}, còn ${formatVND(total - net)}`}
      </Tag>
    )
  }
  return <Tag color={color}>{label}</Tag>
}
