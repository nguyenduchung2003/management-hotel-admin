import { Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Link } from 'react-router'
import type { BankTransaction } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { TX_OUTCOME_LABELS, TX_SOURCE_LABELS } from '@/utils/reservationLabels'
import { formatDateTime } from '@/utils/stay'

/** Giao dịch ngân hàng payOS báo về — trang Đối soát thanh toán và thẻ Thanh toán online của đơn. */
export function BankTransactionTable({
  transactions,
  loading,
  showReservation = true,
  emptyText,
  pagination = false,
  size,
}: {
  transactions: BankTransaction[] | undefined
  loading?: boolean
  showReservation?: boolean
  emptyText: string
  pagination?: false | { current: number; pageSize: number; total?: number; onChange: (page: number) => void }
  size?: 'small' | 'middle'
}) {
  const columns: ColumnsType<BankTransaction> = [
    {
      title: 'Thời điểm',
      key: 'at',
      render: (_, t) => (
        <div>
          <div>{formatDateTime(t.transactionAt ?? t.receivedAt)}</div>
          {t.transactionAt && <div className="text-xs text-muted">Nhận lúc {formatDateTime(t.receivedAt)}</div>}
        </div>
      ),
    },
    {
      title: 'Mã GD ngân hàng',
      key: 'reference',
      render: (_, t) => (
        <div>
          <div className="font-medium break-all text-ink">{t.reference || '—'}</div>
          {t.orderCode !== null && <div className="text-xs text-muted">Mã đơn payOS: {t.orderCode}</div>}
        </div>
      ),
    },
    {
      title: 'Nội dung',
      key: 'description',
      render: (_, t) => (
        <div className="max-w-xs text-sm">
          <div className="break-words text-body">{t.description || '—'}</div>
          {t.counterAccount && <div className="text-xs text-muted">TK chuyển: {t.counterAccount}</div>}
        </div>
      ),
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (amount: number) => <span className="font-medium text-ink tabular-nums">{formatVND(amount)}</span>,
    },
    ...(showReservation
      ? [
          {
            title: 'Đơn',
            key: 'reservation',
            render: (_: unknown, t: BankTransaction) =>
              t.reservationCode ? (
                <Link to={`/dat-phong/${encodeURIComponent(t.reservationCode)}`} className="font-medium">
                  {t.reservationCode}
                </Link>
              ) : (
                <span className="text-muted">Không khớp đơn</span>
              ),
          },
        ]
      : []),
    {
      title: 'Nguồn',
      dataIndex: 'source',
      key: 'source',
      render: (source: BankTransaction['source']) => TX_SOURCE_LABELS[source] ?? source,
    },
    {
      title: 'Kết quả',
      key: 'outcome',
      render: (_, t) => {
        const meta = TX_OUTCOME_LABELS[t.outcome]
        return (
          <div className="max-w-xs text-sm">
            <Tag color={meta?.color}>{meta?.label ?? t.outcome}</Tag>
            {t.outcomeNote && <div className="mt-1 text-xs text-muted">{t.outcomeNote}</div>}
          </div>
        )
      },
    },
  ]

  return (
    <Table<BankTransaction>
      rowKey="txKey"
      size={size}
      columns={columns}
      dataSource={transactions}
      loading={loading}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText }}
      pagination={pagination && { ...pagination, hideOnSinglePage: true, showSizeChanger: false }}
    />
  )
}
