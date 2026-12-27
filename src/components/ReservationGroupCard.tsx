import { Button, Card, Form, Table, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link } from 'react-router'
import { collectGroup, useReservationGroup } from '@/api/groups'
import { useMoneyMutation } from '@/api/mutations'
import { CounterMethodFields, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { StatusTag } from '@/components/Tags'
import { useCan } from '@/hooks/useCan'
import type { GroupOrder, ReservationGroup } from '@/types/group'
import type { CounterCollectMethod, Reservation } from '@/types/reservation'
import { COUNTER_METHOD_LABELS, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'
import { NO_NESTED_ROWS } from '@/utils/reservationLabels'
import { formatDate, guestLabel } from '@/utils/stay'

interface CollectValues {
  method: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
}

function CollectModal({ group, guestName, open, onClose }: { group: ReservationGroup; guestName: string; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<CollectValues>()
  const owing = group.orders.filter((order) => order.due > 0)
  const collect = useMoneyMutation({
    mutationFn: (vars: CollectValues & { requestId: string }) =>
      collectGroup(group.groupCode, {
        method: vars.method,
        reference: vars.reference?.trim() || undefined,
        sharedReference: sharedFlag(vars.method, vars.sharedReference),
        requestId: vars.requestId,
        expectedAmount: group.due,
      }),
    success: `Đã ghi thu ${formatVND(group.due)} cho ${owing.length} phòng của đoàn.`,
  })
  const split = (
    <ul className="m-0 list-none p-0">
      {owing.map((order) => (
        <li key={order.code} className="flex justify-between gap-4">
          <span className="break-all">{order.code}</span>
          <span className="whitespace-nowrap lining-nums tabular-nums">{formatVND(order.due)}</span>
        </li>
      ))}
    </ul>
  )

  return (
    <MoneyModal<CollectValues>
      open={open}
      title={`Thu tiền cả đoàn · ${group.groupCode}`}
      form={form}
      initialValues={{ method: 'cash' }}
      onClose={onClose}
      onSubmit={(values, requestId) => collect.mutateAsync({ ...values, requestId })}
      confirmText={`Xác nhận thu ${formatVND(group.due)}`}
      review={(v) => (
        <MoneyReview
          action={`Thu của khách · ${COUNTER_METHOD_LABELS[v.method]} · đoàn ${group.groupCode}`}
          amount={group.due}
          details={[
            { label: 'Khách', value: guestName },
            ...referenceDetail(v.method, v.reference, v.sharedReference),
            { label: 'Chia cho', value: split },
          ]}
          note="Sổ của mỗi đơn có một dòng thu đúng phần còn thiếu. Kiểm lại số tiền và hình thức trước khi xác nhận."
        />
      )}
    >
      <p className="mt-0 mb-1 text-sm text-body">Còn phải thu của cả đoàn</p>
      <p className="mt-0 mb-3 text-2xl font-bold text-ink lining-nums tabular-nums">{formatVND(group.due)}</p>
      <div className="mb-4 rounded-[4px] bg-mist px-4 py-3 text-sm">{split}</div>
      <p className="mt-0 mb-4 text-sm text-muted">Chỉ thu đủ một lần ở đây. Khách trả một phần thì mở từng đơn và bấm “Thu tiền”.</p>
      <CounterMethodFields kind="payment" />
    </MoneyModal>
  )
}

/** Các phòng đặt cùng lần với đơn này; mỗi phòng vẫn nhận / trả phòng, huỷ và xuất hoá đơn riêng. */
export function ReservationGroupCard({ reservation }: { reservation: Reservation }) {
  if (!reservation.groupCode) return null
  return <GroupCard groupCode={reservation.groupCode} reservation={reservation} />
}

function GroupCard({ groupCode, reservation }: { groupCode: string; reservation: Reservation }) {
  const query = useReservationGroup(groupCode)
  const can = useCan()
  const [collect, setCollect] = useState({ open: false, key: 0 })
  const group = query.data

  const columns: ColumnsType<GroupOrder> = [
    {
      title: 'Đơn',
      key: 'code',
      render: (_, o) =>
        o.code === reservation.code ? (
          <span className="whitespace-nowrap">
            <b className="text-ink">{o.code}</b>
            <span className="block text-xs text-muted">Đơn này</span>
          </span>
        ) : (
          <Link to={`/dat-phong/${o.code}`} className="font-medium whitespace-nowrap">
            {o.code}
          </Link>
        ),
    },
    {
      title: 'Phòng',
      key: 'room',
      render: (_, o) => (
        <div className="min-w-32">
          <div>
            {o.roomTypeName}
            {o.roomNumber && ` · ${o.roomNumber}`}
          </div>
          <div className="text-xs text-muted">
            {guestLabel(o.adults, o.children)}
            {(o.checkIn !== reservation.checkIn || o.checkOut !== reservation.checkOut) && ` · ${formatDate(o.checkIn)} → ${formatDate(o.checkOut)}`}
          </div>
        </div>
      ),
    },
    { title: 'Trạng thái', key: 'status', render: (_, o) => <StatusTag status={o.reservationStatus} /> },
    {
      title: 'Tổng tiền',
      key: 'total',
      align: 'right',
      render: (_, o) => (
        <div className="whitespace-nowrap lining-nums tabular-nums">
          <div>{formatVND(o.total)}</div>
          {o.due > 0 && <div className="text-xs font-semibold text-gold-dark">Còn thu {formatVND(o.due)}</div>}
        </div>
      ),
    },
  ]

  return (
    <Card
      title={`Đoàn ${groupCode}`}
      extra={
        group &&
        can('payment:record') && (
          <Tooltip title={group.collectBlocked ?? undefined}>
            <span>
              <Button
                size="small"
                type="primary"
                disabled={group.collectBlocked !== null}
                onClick={() => setCollect((prev) => ({ open: true, key: prev.key + 1 }))}
              >
                Thu tiền cả đoàn
              </Button>
            </span>
          </Tooltip>
        )
      }
    >
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <>
          <Table<GroupOrder>
            rowKey="code"
            size="small"
            childrenColumnName={NO_NESTED_ROWS}
            columns={columns}
            dataSource={group?.orders}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
          {group && (
            <p className="mt-3 mb-0 text-sm text-body lining-nums tabular-nums">
              {group.orders.length} phòng · Tổng {formatVND(group.total)} · Đã thu {formatVND(group.netPaid)} ·{' '}
              <b className={group.due > 0 ? 'text-gold-dark' : 'text-ink'}>Còn phải thu {formatVND(group.due)}</b>
            </p>
          )}
          {group?.collectBlocked && group.due > 0 && <p className="mt-1 mb-0 text-xs text-muted">{group.collectBlocked}</p>}
        </>
      )}
      {group && collect.key > 0 && (
        <CollectModal
          key={collect.key}
          group={group}
          guestName={reservation.guest.fullName}
          open={collect.open}
          onClose={() => setCollect((prev) => ({ ...prev, open: false }))}
        />
      )}
    </Card>
  )
}
