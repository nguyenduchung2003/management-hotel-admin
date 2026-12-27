import { Button, DatePicker, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useCashMovements, useCurrentShift } from '@/api/cashShift'
import { MovementModal, VoidMovementModal } from '@/components/cash/ShiftModals'
import { LookupLabel } from '@/components/LookupSelect'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { MOVEMENT_KIND_LABELS, type CashMovement } from '@/types/cashShift'
import { signedVND } from '@/utils/cashShift'
import { formatVND } from '@/utils/money'
import { DATE_FORMAT, formatDate, formatDateTime } from '@/utils/stay'

const MAX_DAYS = 92

export function MovementsTab({ from, to, onRange }: { from: string; to: string; onRange: (from: string, to: string) => void }) {
  const query = useCashMovements(from, to)
  const shift = useCurrentShift()
  const can = useCan()
  const [adding, setAdding] = useState({ open: false, key: 0 })
  const [voiding, setVoiding] = useState<{ open: boolean; key: number; movement: CashMovement } | null>(null)
  const data = query.data
  const canVoid = can('cash-movement:void')

  const columns: ColumnsType<CashMovement> = [
    {
      title: 'Ngày',
      key: 'date',
      render: (_, m) => (
        <span className="whitespace-nowrap lining-nums tabular-nums">
          {formatDate(m.date)}
          <span className="block text-xs text-muted">ghi {formatDateTime(m.createdAt)}</span>
        </span>
      ),
    },
    {
      title: 'Loại',
      key: 'kind',
      render: (_, m) => (
        <span className="whitespace-nowrap">
          {MOVEMENT_KIND_LABELS[m.kind]}
          {m.category && <span className="block text-xs text-muted"><LookupLabel type="expense_category" code={m.category} /></span>}
        </span>
      ),
    },
    {
      title: 'Nội dung',
      key: 'content',
      render: (_, m) => (
        <span className="block max-w-80 min-w-40">
          {m.content}
          {m.voidedAt && (
            <span className="block text-xs text-muted">
              {m.voidedBy} huỷ {formatDateTime(m.voidedAt)}: {m.voidReason}
            </span>
          )}
        </span>
      ),
    },
    {
      title: 'Số tiền',
      key: 'amount',
      align: 'right',
      render: (_, m) => (
        <span className={`font-semibold whitespace-nowrap lining-nums tabular-nums ${m.voidedAt ? 'text-muted line-through' : 'text-ink'}`}>
          {signedVND(m.kind === 'deposit' ? m.amount : -m.amount)}
        </span>
      ),
    },
    {
      title: 'Ca',
      key: 'shift',
      render: (_, m) =>
        m.shiftId ? (
          <span className="whitespace-nowrap">
            #{m.shiftId}
            {m.outsideShift && <Tag className="ml-1.5!">Ngoài ca</Tag>}
          </span>
        ) : shift.data && !shift.data.shift ? (
          <Tag>Ngoài ca</Tag>
        ) : (
          <span className="whitespace-nowrap">Ca đang mở</span>
        ),
    },
    { title: 'Người chi', dataIndex: 'actor', key: 'actor', render: (v: string) => <span className="whitespace-nowrap">{v}</span> },
    ...(canVoid
      ? [
          {
            title: <span className="sr-only">Thao tác</span>,
            key: 'void',
            align: 'right' as const,
            render: (_: unknown, m: CashMovement) => {
              if (m.voidedAt) return <Tag>Đã huỷ</Tag>
              const button = (
                <Button
                  size="small"
                  disabled={!m.voidable}
                  aria-label={`Huỷ khoản ${formatVND(m.amount)}: ${m.content}`}
                  onClick={() => setVoiding((v) => ({ open: true, key: (v?.key ?? 0) + 1, movement: m }))}
                >
                  Huỷ
                </Button>
              )
              return m.voidable ? (
                button
              ) : (
                <Tooltip title="Đã tính vào ca, không huỷ được. Ghi một khoản ngược lại để điều chỉnh.">
                  <span>{button}</span>
                </Tooltip>
              )
            },
          },
        ]
      : []),
  ]

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="w-full sm:w-auto">
          <label htmlFor="mv-range" className="mb-1 block text-xs font-medium text-muted">
            Khoảng ngày
          </label>
          <DatePicker.RangePicker
            id={{ start: 'mv-range' }}
            format="DD/MM/YYYY"
            allowClear={false}
            value={[dayjs(from), dayjs(to)]}
            disabledDate={(date, info) => date.isAfter(dayjs(), 'day') || (!!info.from && Math.abs(date.diff(info.from, 'day')) >= MAX_DAYS)}
            onChange={(range) => {
              if (range?.[0] && range[1]) onRange(range[0].format(DATE_FORMAT), range[1].format(DATE_FORMAT))
            }}
            className="w-full sm:w-[260px]"
          />
        </div>
        {can('cash-shift:manage') && (
          <Button type="primary" onClick={() => setAdding((s) => ({ open: true, key: s.key + 1 }))}>
            Ghi chi / nộp quỹ
          </Button>
        )}
      </div>
      {data && (
        <dl className="m-0 flex flex-wrap gap-x-8 gap-y-1 border-t border-line px-4 py-3 text-sm">
          {(
            [
              ['Chi vặt', data.expense],
              ['Nộp quỹ / rút', data.withdraw],
              ['Bỏ thêm', data.deposit],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-2">
              <dt className="text-muted">{label}</dt>
              <dd className="m-0 text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <Table<CashMovement>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={data?.items}
          loading={query.isPending}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }}
          locale={{ emptyText: 'Chưa có khoản chi, nộp quỹ nào trong khoảng ngày này.' }}
        />
      )}
      {adding.key > 0 && (
        <MovementModal
          key={`add-${adding.key}`}
          open={adding.open}
          noShift={shift.data?.shift === null}
          onClose={() => setAdding((s) => ({ ...s, open: false }))}
        />
      )}
      {voiding && (
        <VoidMovementModal
          key={`void-${voiding.key}`}
          open={voiding.open}
          movement={voiding.movement}
          onClose={() => setVoiding((v) => v && { ...v, open: false })}
        />
      )}
    </>
  )
}
