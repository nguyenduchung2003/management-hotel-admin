import { Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Link } from 'react-router'
import type { CashShift, ShiftDetail, ShiftLine } from '@/types/cashShift'
import { LookupLabel } from '@/components/LookupSelect'
import { differenceText, lineLabel, signedVND } from '@/utils/cashShift'
import { formatVND } from '@/utils/money'
import { LEDGER_METHOD_LABELS } from '@/utils/reservationLabels'
import { formatDateTime } from '@/utils/stay'

const NUM = 'text-right whitespace-nowrap lining-nums tabular-nums'
const MAX_LINES = 1000

/** Phép tính tiền phải có trong két: từng dòng cộng trừ, dòng cuối là kết quả. */
export function ShiftFormula({ shift }: { shift: CashShift }) {
  const f = shift.figures
  const rows: [string, number][] = [
    ['Thu tiền mặt', f.cashIn],
    ['Hoàn tiền mặt', -f.cashRefund],
    ['Chi vặt', -f.expense],
    ['Nộp quỹ / rút tiền', -f.withdraw],
    ['Bỏ thêm tiền vào két', f.deposit],
  ]
  return (
    <table className="w-full border-collapse text-sm">
      <caption className="sr-only">Cách tính tiền mặt phải có của ca #{shift.id}</caption>
      <tbody>
        <tr>
          <th scope="row" className="py-1 text-left font-normal text-body">
            Tiền đầu ca
          </th>
          <td className={NUM}>{formatVND(shift.openingCash)}</td>
        </tr>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <th scope="row" className="py-1 text-left font-normal text-body">
              {label}
            </th>
            <td className={`${NUM} ${value === 0 ? 'text-muted' : 'text-ink'}`}>{signedVND(value)}</td>
          </tr>
        ))}
        <tr className="border-t border-line font-semibold text-ink">
          <th scope="row" className="py-1.5 text-left font-semibold">
            Phải có trong két
          </th>
          <td className={NUM}>{formatVND(shift.expectedCash)}</td>
        </tr>
        {shift.countedCash !== null && shift.difference !== null && (
          <>
            <tr>
              <th scope="row" className="py-1 text-left font-normal text-body">
                Đếm được
              </th>
              <td className={NUM}>{formatVND(shift.countedCash)}</td>
            </tr>
            <tr className="font-semibold">
              <th scope="row" className="py-1 text-left font-semibold text-ink">
                Chênh lệch
              </th>
              <td className={`${NUM} ${shift.difference === 0 ? 'text-ink' : 'text-danger'}`}>{differenceText(shift.difference)}</td>
            </tr>
          </>
        )}
      </tbody>
    </table>
  )
}

export function ShiftMethods({ detail }: { detail: ShiftDetail }) {
  if (detail.byMethod.length === 0) return <p className="m-0 text-sm text-muted">Chưa có khoản thu / hoàn nào của đơn trong ca.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Thu / hoàn của đơn theo hình thức</caption>
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="py-1 pr-3 text-left font-normal">
              Hình thức
            </th>
            <th scope="col" className="py-1 pr-3 text-right font-normal">
              Thu
            </th>
            <th scope="col" className="py-1 pr-3 text-right font-normal">
              Hoàn
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              Ròng
            </th>
          </tr>
        </thead>
        <tbody>
          {detail.byMethod.map((m) => (
            <tr key={m.method} className="border-t border-line">
              <th scope="row" className={`py-1.5 pr-3 text-left ${m.method === 'cash' ? 'font-semibold text-ink' : 'font-normal text-body'}`}>
                {LEDGER_METHOD_LABELS[m.method] ?? m.method}
              </th>
              <td className={`${NUM} pr-3`}>{formatVND(m.moneyIn)}</td>
              <td className={`${NUM} pr-3`}>{formatVND(m.moneyOut)}</td>
              <td className={`${NUM} font-semibold text-ink`}>{signedVND(m.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Đếm tiền lệch lúc mở ca: nêu ở ca mới, vì phần lệch nằm giữa hai ca. */
export function OpeningGap({ shift }: { shift: CashShift }) {
  if (shift.openingExpected === null || shift.openingExpected === shift.openingCash) return null
  return (
    <p className="m-0 text-sm text-body">
      Lúc mở ca: phải có {formatVND(shift.openingExpected)}, đếm được {formatVND(shift.openingCash)} (
      {differenceText(shift.openingCash - shift.openingExpected).toLowerCase()}). Lý do: {shift.openingNote}
    </p>
  )
}

const columns: ColumnsType<ShiftLine> = [
  { title: 'Lúc ghi', dataIndex: 'at', key: 'at', render: (at: string) => <span className="whitespace-nowrap lining-nums tabular-nums">{formatDateTime(at)}</span> },
  {
    title: 'Loại',
    key: 'type',
    render: (_, l) => (
      <span className="flex flex-wrap items-center gap-1">
        <span className="whitespace-nowrap">{lineLabel(l)}{l.type === 'expense' && l.category && <> – <LookupLabel type="expense_category" code={l.category} /></>}</span>
        {l.voided && <Tag>{l.type === 'payment' || l.type === 'refund' ? 'Đã đảo' : 'Đã huỷ'}</Tag>}
        {l.adjustment && <Tag color="orange">Sửa sổ ca trước, không đổi tiền két</Tag>}
      </span>
    ),
  },
  { title: 'Hình thức', dataIndex: 'method', key: 'method', render: (m: ShiftLine['method']) => <span className="whitespace-nowrap">{LEDGER_METHOD_LABELS[m] ?? m}</span> },
  {
    title: 'Số tiền',
    key: 'amount',
    align: 'right',
    render: (_, l) => (
      <span className={`font-semibold whitespace-nowrap lining-nums tabular-nums ${l.voided || l.adjustment ? 'text-muted line-through' : 'text-ink'}`}>
        {signedVND(l.signedAmount)}
      </span>
    ),
  },
  {
    title: 'Đơn',
    dataIndex: 'reservationCode',
    key: 'code',
    render: (code: string | null) =>
      code ? (
        <Link to={`/dat-phong/${encodeURIComponent(code)}`} className="whitespace-nowrap">
          {code}
        </Link>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  { title: 'Nội dung', dataIndex: 'note', key: 'note', render: (v: string | null) => <span className="block max-w-72 min-w-32">{v || '—'}</span> },
  { title: 'Người ghi', dataIndex: 'actor', key: 'actor', render: (v: string) => <span className="whitespace-nowrap">{v}</span> },
]

export function ShiftLines({ lines, empty }: { lines: ShiftLine[]; empty: string }) {
  return (
    <>
      <Table<ShiftLine>
        rowKey={(l) => `${l.at}-${l.type}-${l.signedAmount}-${l.reservationCode ?? ''}-${l.note ?? ''}`}
        size="small"
        columns={columns}
        dataSource={lines}
        scroll={{ x: 'max-content' }}
        pagination={lines.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
        locale={{ emptyText: empty }}
      />
      {lines.length >= MAX_LINES && (
        <p className="mt-2 mb-0 text-sm text-muted">Chỉ hiện {MAX_LINES.toLocaleString('vi-VN')} dòng mới nhất. Số tổng vẫn tính đủ mọi dòng.</p>
      )}
    </>
  )
}
