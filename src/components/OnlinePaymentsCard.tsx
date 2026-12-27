import { Alert, Card, Skeleton, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useOnlinePayments } from '@/api/queries'
import { BankTransactionTable } from '@/components/BankTransactionTable'
import { PaymentIssueTable } from '@/components/PaymentIssues'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { PaymentLink, Reservation } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { LINK_STATUS_LABELS } from '@/utils/reservationLabels'
import { formatDateTime } from '@/utils/stay'

const linkColumns: ColumnsType<PaymentLink> = [
  {
    title: 'Mã nội dung',
    key: 'description',
    render: (_, l) => (
      <div>
        <div className="font-medium break-all text-ink">{l.description}</div>
        <div className="text-xs text-muted">
          Mã đơn payOS {l.orderCode} · tạo {formatDateTime(l.createdAt)}
        </div>
      </div>
    ),
  },
  {
    title: 'Số tiền',
    dataIndex: 'amount',
    key: 'amount',
    align: 'right',
    render: (amount: number) => <span className="tabular-nums">{formatVND(amount)}</span>,
  },
  {
    title: 'Đã nhận',
    dataIndex: 'amountPaid',
    key: 'amountPaid',
    align: 'right',
    render: (paid: number, l) => (
      <span className={`font-medium tabular-nums ${paid > 0 && paid < l.amount ? 'text-warning' : 'text-ink'}`}>
        {formatVND(paid)}
      </span>
    ),
  },
  {
    title: 'Trạng thái',
    key: 'status',
    render: (_, l) => {
      const meta = LINK_STATUS_LABELS[l.status]
      const at = l.paidAt ?? l.cancelledAt
      return (
        <div className="max-w-xs text-sm">
          <Tag color={meta?.color}>{meta?.label ?? l.status}</Tag>
          {at && <div className="mt-1 text-xs text-muted">{formatDateTime(at)}</div>}
          {l.cancelReason && <div className="text-xs text-muted">{l.cancelReason}</div>}
        </div>
      )
    },
  },
  {
    title: 'Hạn',
    dataIndex: 'expiresAt',
    key: 'expiresAt',
    render: (at: string | null) => (at ? formatDateTime(at) : '—'),
  },
  {
    title: 'Gia hạn đã dùng',
    dataIndex: 'graceUsed',
    key: 'graceUsed',
    render: (used: boolean) => (used ? 'Đã dùng' : 'Chưa'),
  },
]

function HoldNotice({ holdExpiresAt }: { holdExpiresAt: string }) {
  const at = dayjs(holdExpiresAt)
  const minutes = at.diff(dayjs(), 'minute')
  return minutes >= 0 ? (
    <Alert
      type="warning"
      showIcon
      className="mb-4"
      title={`Đang giữ phòng chờ chuyển khoản đến ${formatDateTime(holdExpiresAt)} (còn khoảng ${minutes} phút).`}
      description="Hết hạn mà chưa nhận đủ tiền, hệ thống tự huỷ đơn và nhả phòng. Tiền về sau đó sẽ tự khôi phục đơn nếu còn phòng, không thì tạo việc hoàn tiền."
    />
  ) : (
    <Alert
      type="error"
      showIcon
      className="mb-4"
      title={`Đã quá hạn giữ phòng (${formatDateTime(holdExpiresAt)}).`}
      description="Hệ thống sẽ huỷ đơn trong ít phút tới."
    />
  )
}

/** Link VietQR, giao dịch ngân hàng và việc cần xử lý của một đơn — chỉ hiện khi đơn dùng payOS hoặc đã có dữ liệu. */
export function OnlinePaymentsCard({ reservation }: { reservation: Reservation }) {
  const can = useCan()
  const allowed = can('invoice:view')
  const query = useOnlinePayments(reservation.code, allowed)
  const data = query.data
  const isPayos = reservation.paymentMethod === 'payos'
  const hasData = Boolean(data && (data.links.length || data.transactions.length || data.issues.length))

  if (!allowed || (!isPayos && !hasData)) return null
  const openIssues = data?.issues.filter((i) => i.resolution === 'open').length ?? 0

  return (
    <Card
      title="Thanh toán online"
      extra={
        openIssues > 0 ? <Tag color="gold">{openIssues} việc chưa xử lý</Tag> : <span className="text-xs text-muted">payOS · VietQR</span>
      }
    >
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : (
        <div className="flex flex-col gap-5">
          {reservation.status === 'pending_payment' && data.holdExpiresAt && <HoldNotice holdExpiresAt={data.holdExpiresAt} />}
          {isPayos && (
            <p className="m-0 text-sm text-muted">
              Đơn tự xác nhận khi ngân hàng báo tiền về, không xác nhận thanh toán bằng tay. Khách chuyển ngoài mã QR thì ghi ở Sổ
              thu/hoàn tiền (Chuyển khoản) kèm mã giao dịch ngân hàng.
              {reservation.groupCode &&
                ' Cả đoàn dùng chung một mã QR: các phòng cùng xác nhận khi đủ tiền, tiền về tự chia cho từng đơn.'}
            </p>
          )}
          <section aria-labelledby="online-links">
            <h3 id="online-links" className="mt-0 mb-2 text-sm font-semibold text-ink">
              Mã chuyển khoản (VietQR)
            </h3>
            <Table<PaymentLink>
              rowKey="id"
              size="small"
              columns={linkColumns}
              dataSource={data.links}
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{ emptyText: 'Khách chưa mở trang thanh toán nên chưa có mã chuyển khoản.' }}
            />
          </section>
          <section aria-labelledby="online-tx">
            <h3 id="online-tx" className="mt-0 mb-2 text-sm font-semibold text-ink">
              Giao dịch ngân hàng
            </h3>
            <BankTransactionTable
              size="small"
              showReservation={false}
              transactions={data.transactions}
              emptyText="Chưa có tiền chuyển về cho đơn này."
            />
          </section>
          <section aria-labelledby="online-issues">
            <h3 id="online-issues" className="mt-0 mb-2 text-sm font-semibold text-ink">
              Việc cần xử lý
            </h3>
            <PaymentIssueTable size="small" showReservation={false} issues={data.issues} emptyText="Không có việc nào." />
          </section>
        </div>
      )}
    </Card>
  )
}
