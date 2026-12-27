import { Button, Skeleton, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { useCurrentShift, useShifts } from '@/api/cashShift'
import { CloseShiftModal, MovementModal, OpenShiftModal, ShiftDetailModal } from '@/components/cash/ShiftModals'
import { OpeningGap, ShiftFormula, ShiftLines, ShiftMethods } from '@/components/cash/ShiftView'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { CashShift, CurrentShift, ShiftDetail } from '@/types/cashShift'
import { differenceText, signedVND } from '@/utils/cashShift'
import { formatVND } from '@/utils/money'
import { formatDateTime } from '@/utils/stay'

const PAGE_SIZE = 10

/** Mỗi lần mở hộp thoại đổi key → mã chống ghi trùng mới, form trắng. */
function useDialog() {
  const [state, setState] = useState({ open: false, key: 0 })
  return {
    ...state,
    show: () => setState((s) => ({ open: true, key: s.key + 1 })),
    hide: () => setState((s) => ({ ...s, open: false })),
  }
}

function NoShift({ current }: { current: CurrentShift }) {
  const can = useCan()
  const dialog = useDialog()
  const { outsideLines, outsideCash, openingExpected } = current
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div className="max-w-2xl">
          <h2 className="m-0 text-lg font-semibold text-ink">Chưa mở ca</h2>
          <p className="mt-1 mb-0 text-sm text-body">
            Vẫn thu chi được khi chưa mở ca. Các khoản đó ghi là ngoài ca và được nhận vào ca mở sau.
            {current.lastClosedAt && ` Ca trước do ${current.lastClosedBy} chốt lúc ${formatDateTime(current.lastClosedAt)}.`}
          </p>
          {openingExpected !== null && (
            <p className="mt-3 mb-0 text-sm text-body">
              Két đang phải có <strong className="text-base text-ink lining-nums tabular-nums">{formatVND(openingExpected)}</strong>
              {outsideLines.length > 0 && `, gồm ${outsideLines.length} khoản ngoài ca (tiền mặt ${signedVND(outsideCash)})`}.
            </p>
          )}
        </div>
        {can('cash-shift:manage') && (
          <Button type="primary" onClick={dialog.show}>
            Mở ca
          </Button>
        )}
      </div>
      {outsideLines.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <h3 className="mt-0 mb-2 text-sm font-semibold text-ink">Khoản ngoài ca từ lần chốt trước</h3>
          <ShiftLines lines={outsideLines} empty="" />
        </div>
      )}
      {dialog.key > 0 && <OpenShiftModal key={dialog.key} open={dialog.open} current={current} onClose={dialog.hide} />}
    </>
  )
}

function OpenShift({ detail, onClosed }: { detail: ShiftDetail; onClosed: (id: number) => void }) {
  const can = useCan()
  const closing = useDialog()
  const movement = useDialog()
  const { shift } = detail
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div>
          <div className="text-sm font-medium text-body">Tiền mặt phải có trong két</div>
          <div className={`mt-1 text-[34px] leading-tight font-bold lining-nums tabular-nums ${shift.expectedCash < 0 ? 'text-danger' : 'text-ink'}`}>
            {formatVND(shift.expectedCash)}
          </div>
          <p className="mt-1 mb-0 text-sm text-muted">
            Ca #{shift.id} · {shift.openedBy} mở lúc {formatDateTime(shift.openedAt)}
          </p>
        </div>
        {can('cash-shift:manage') && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={movement.show}>Ghi chi / nộp quỹ</Button>
            <Button type="primary" onClick={closing.show}>
              Chốt ca
            </Button>
          </div>
        )}
      </div>
      <div className="grid border-t border-line md:grid-cols-2">
        <div className="border-b border-line px-4 py-3 md:border-r md:border-b-0">
          <h3 className="mt-0 mb-1 text-sm font-semibold text-ink">Cách tính</h3>
          <ShiftFormula shift={shift} />
          <OpeningGap shift={shift} />
        </div>
        <div className="px-4 py-3">
          <h3 className="mt-0 mb-1 text-sm font-semibold text-ink">Thu / hoàn của đơn trong ca</h3>
          <ShiftMethods detail={detail} />
        </div>
      </div>
      <div className="border-t border-line px-4 py-3">
        <h3 className="mt-0 mb-2 text-sm font-semibold text-ink">Các khoản trong ca</h3>
        <ShiftLines lines={detail.lines} empty="Chưa có khoản nào từ lúc mở ca." />
      </div>
      {detail.outsideLines.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <h3 className="mt-0 mb-2 text-sm font-semibold text-ink">Khoản ngoài ca, đã nằm trong tiền đầu ca</h3>
          <ShiftLines lines={detail.outsideLines} empty="" />
        </div>
      )}
      {closing.key > 0 && <CloseShiftModal key={`close-${closing.key}`} open={closing.open} shift={shift} onClose={closing.hide} onClosed={onClosed} />}
      {movement.key > 0 && <MovementModal key={`move-${movement.key}`} open={movement.open} noShift={false} onClose={movement.hide} />}
    </>
  )
}

function History({ onView }: { onView: (id: number) => void }) {
  const [page, setPage] = useState(1)
  const query = useShifts(page, PAGE_SIZE)
  const money = (v: number) => <span className="whitespace-nowrap lining-nums tabular-nums">{formatVND(v)}</span>
  const columns: ColumnsType<CashShift> = [
    { title: 'Ca', dataIndex: 'id', key: 'id', render: (id: number) => `#${id}` },
    {
      title: 'Mở',
      key: 'opened',
      render: (_, s) => (
        <span className="whitespace-nowrap">
          {formatDateTime(s.openedAt)}
          <span className="block text-xs text-muted">{s.openedBy}</span>
        </span>
      ),
    },
    {
      title: 'Chốt',
      key: 'closed',
      render: (_, s) =>
        s.closedAt ? (
          <span className="whitespace-nowrap">
            {formatDateTime(s.closedAt)}
            <span className="block text-xs text-muted">{s.closedBy}</span>
          </span>
        ) : (
          'Đang mở'
        ),
    },
    { title: 'Đầu ca', dataIndex: 'openingCash', key: 'opening', align: 'right', render: money },
    { title: 'Phải có', dataIndex: 'expectedCash', key: 'expected', align: 'right', render: money },
    { title: 'Đếm được', dataIndex: 'countedCash', key: 'counted', align: 'right', render: (v: number | null) => (v === null ? '—' : money(v)) },
    {
      title: 'Chênh lệch',
      key: 'difference',
      render: (_, s) =>
        s.difference === null ? '—' : <span className={`whitespace-nowrap ${s.difference === 0 ? 'text-body' : 'font-semibold text-danger'}`}>{differenceText(s.difference)}</span>,
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      key: 'view',
      align: 'right',
      render: (_, s) =>
        s.status === 'closed' && (
          <Button size="small" onClick={() => onView(s.id)} aria-label={`Xem ca #${s.id}`}>
            Xem
          </Button>
        ),
    },
  ]
  return (
    <div className="border-t border-line px-4 py-3">
      <h2 className="mt-0 mb-2 text-sm font-semibold text-ink">Lịch sử ca</h2>
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Table<CashShift>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={query.data?.items}
          loading={query.isPending}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Chưa có ca nào.' }}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: query.data?.total, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        />
      )}
    </div>
  )
}

export function ShiftTab() {
  const query = useCurrentShift()
  const [viewing, setViewing] = useState<number | null>(null)
  return (
    <>
      {query.isError ? (
        <div className="p-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : !query.data ? (
        <div className="p-4">
          <Skeleton active paragraph={{ rows: 5 }} />
        </div>
      ) : query.data.shift ? (
        <OpenShift key={query.data.shift.shift.id} detail={query.data.shift} onClosed={setViewing} />
      ) : (
        <NoShift current={query.data} />
      )}
      <History onView={setViewing} />
      <ShiftDetailModal id={viewing} onClose={() => setViewing(null)} />
    </>
  )
}
