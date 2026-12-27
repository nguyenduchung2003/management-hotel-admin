import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons'
import { App, Button, Card, DatePicker, Empty, Input, Select, Skeleton, Table, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { downloadCashBookCsv } from '@/api/admin'
import { useCashBook, useReceivables } from '@/api/queries'
import { MovementsTab } from '@/components/cash/MovementsTab'
import { ShiftTab } from '@/components/cash/ShiftTab'
import { PageHeader } from '@/components/PageHeader'
import { ReversalTags } from '@/components/PaymentLedgerCard'
import { QueryError } from '@/components/QueryError'
import { StatusTag } from '@/components/Tags'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { CashBook, CashBookFilter, CashEntry, LedgerMethod, PaymentKind, Receivable } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { LEDGER_METHOD_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_KIND_LABELS, toOptions } from '@/utils/reservationLabels'
import { DATE_FORMAT, formatDate, formatDateTime } from '@/utils/stay'

// Câu hỏi của màn hình: "Két phải có bao nhiêu tiền mặt, và tiền vào/ra trong ca có khớp không?"
// → số lớn nhất là Tiền mặt ròng; tổng và từng dòng do máy chủ tính (không cộng lại ở trình duyệt).

const MAX_DAYS = 92
const PAGE_SIZES = [50, 100, 200]
const METHODS = Object.keys(LEDGER_METHOD_LABELS) as LedgerMethod[]
const KINDS: PaymentKind[] = ['payment', 'refund']
const TABS = ['dong-tien', 'con-phai-thu', 'ca', 'chi'] as const

/** +1.500.000đ / −200.000đ / 0đ — dấu nằm trong chữ, không chỉ ở màu. */
function signed(amount: number) {
  if (amount === 0) return formatVND(0)
  return `${amount > 0 ? '+' : '−'}${formatVND(Math.abs(amount))}`
}

const today = () => dayjs().format(DATE_FORMAT)

const QUICK_RANGES: { key: string; label: string; range: () => [string, string] }[] = [
  { key: 'today', label: 'Hôm nay', range: () => [today(), today()] },
  {
    key: 'yesterday',
    label: 'Hôm qua',
    range: () => {
      const d = dayjs().subtract(1, 'day').format(DATE_FORMAT)
      return [d, d]
    },
  },
  { key: '7d', label: '7 ngày', range: () => [dayjs().subtract(6, 'day').format(DATE_FORMAT), today()] },
]

function useCashBookParams() {
  const [params, setParams] = useSearchParams()
  const isDate = (v: string | null): v is string => !!v && dayjs(v, DATE_FORMAT, true).isValid()
  const from = isDate(params.get('from')) ? params.get('from')! : today()
  const toRaw = isDate(params.get('to')) ? params.get('to')! : from
  const to = toRaw < from ? from : toRaw
  const method = METHODS.find((m) => m === params.get('method'))
  const kind = KINDS.find((k) => k === params.get('kind'))
  const actor = params.get('actor') || undefined
  const keyword = params.get('q') || undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const pageSize = PAGE_SIZES.find((s) => s === Number(params.get('size'))) ?? PAGE_SIZES[0]
  const tab = TABS.find((t) => t === params.get('tab')) ?? TABS[0]

  /** Đổi bộ lọc → về trang 1. Giá trị rỗng = xoá khỏi URL. */
  const update = (next: Record<string, string | undefined>, resetPage = true) => {
    const merged = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === '') merged.delete(key)
      else merged.set(key, value)
    }
    if (resetPage) merged.delete('page')
    setParams(merged, { replace: true })
  }

  const filter: CashBookFilter = { from, to, method, kind, actor, keyword }
  return { filter, page, pageSize, tab, update }
}

/** Nhãn hiển thị cho một ô lọc (mọi ô đều có nhãn thấy được). */
function FieldLabel({ htmlFor, children }: { htmlFor: string; children: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-muted">
      {children}
    </label>
  )
}

function Filters({ filter, update, actors }: { filter: CashBookFilter; update: ReturnType<typeof useCashBookParams>['update']; actors: string[] }) {
  const [keyword, setKeyword] = useState(filter.keyword ?? '')
  const activeQuick = QUICK_RANGES.find((q) => {
    const [f, t] = q.range()
    return f === filter.from && t === filter.to
  })?.key

  return (
    <div className="grid grid-cols-2 items-end gap-x-3 gap-y-3 p-4 sm:flex sm:flex-wrap">
      <div className="col-span-2">
        <FieldLabel htmlFor="cb-range">Khoảng ngày</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <DatePicker.RangePicker
            id={{ start: 'cb-range' }}
            format="DD/MM/YYYY"
            allowClear={false}
            value={[dayjs(filter.from), dayjs(filter.to)]}
            disabledDate={(date: Dayjs, info) => {
              if (date.isAfter(dayjs(), 'day')) return true
              const picked = info.from
              return picked ? Math.abs(date.diff(picked, 'day')) >= MAX_DAYS : false
            }}
            onChange={(range) => {
              if (range?.[0] && range[1]) update({ from: range[0].format(DATE_FORMAT), to: range[1].format(DATE_FORMAT) })
            }}
            className="w-full sm:w-[260px]"
          />
          <div role="group" aria-label="Chọn nhanh khoảng ngày" className="flex gap-1">
            {QUICK_RANGES.map((q) => (
              <Button
                key={q.key}
                type={activeQuick === q.key ? 'primary' : 'default'}
                aria-pressed={activeQuick === q.key}
                onClick={() => {
                  const [from, to] = q.range()
                  update({ from, to })
                }}
              >
                {q.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
      <div>
        <FieldLabel htmlFor="cb-method">Phương thức</FieldLabel>
        <Select<LedgerMethod>
          id="cb-method"
          allowClear
          placeholder="Tất cả"
          className="w-full sm:w-40"
          value={filter.method}
          onChange={(value) => update({ method: value })}
          options={toOptions(LEDGER_METHOD_LABELS)}
        />
      </div>
      <div>
        <FieldLabel htmlFor="cb-kind">Loại</FieldLabel>
        <Select<PaymentKind>
          id="cb-kind"
          allowClear
          placeholder="Thu và hoàn"
          className="w-full sm:w-32"
          value={filter.kind}
          onChange={(value) => update({ kind: value })}
          options={KINDS.map((value) => ({ value, label: PAYMENT_KIND_LABELS[value] }))}
        />
      </div>
      <div>
        <FieldLabel htmlFor="cb-actor">Người ghi</FieldLabel>
        <Select<string>
          id="cb-actor"
          allowClear
          showSearch
          placeholder="Mọi người"
          className="w-full sm:w-44"
          value={filter.actor}
          onChange={(value) => update({ actor: value })}
          options={actors.map((value) => ({ value, label: value }))}
        />
      </div>
      <div className="col-span-2 sm:w-auto">
        <FieldLabel htmlFor="cb-q">Tìm</FieldLabel>
        <Input.Search
          id="cb-q"
          allowClear
          placeholder="Mã đơn, tên khách, mã GD…"
          className="w-full sm:w-64"
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value)
            if (e.target.value === '') update({ q: undefined })
          }}
          onSearch={(value) => update({ q: value.trim() || undefined })}
        />
      </div>
    </div>
  )
}

/** Dải tổng: một khối chia bằng vạch mảnh; Tiền mặt ròng là số lớn nhất (dùng khi chốt ca). */
function Totals({ book, loading, filtered }: { book: CashBook | undefined; loading: boolean; filtered: boolean }) {
  const cell = (label: string, value: number | undefined, sub?: string) => (
    <div className="flex min-w-0 items-baseline justify-between gap-3 px-4 py-3 sm:block">
      <div className="text-sm text-muted">{label}</div>
      {loading || value === undefined ? (
        <Skeleton.Input active size="small" className="mt-1 w-28!" />
      ) : (
        <div className={`text-right text-xl leading-tight font-semibold sm:mt-0.5 sm:text-left sm:text-[22px] lining-nums tabular-nums ${value === 0 ? 'text-muted' : 'text-ink'}`}>
          {sub === 'signed' ? signed(value) : formatVND(value)}
        </div>
      )}
    </div>
  )
  const range = book ? (book.from === book.to ? formatDate(book.from) : `${formatDate(book.from)} – ${formatDate(book.to)}`) : ''

  return (
    <section aria-label="Tổng sổ quỹ" className="grid border-b border-line md:grid-cols-[minmax(280px,1.3fr)_2fr]">
      <div className="border-b border-line px-4 py-4 md:border-r md:border-b-0">
        <div className="text-sm font-medium text-body">Tiền mặt ròng (thu trừ hoàn)</div>
        {loading || !book ? (
          <Skeleton.Input active className="mt-2 w-40!" />
        ) : (
          <div className={`mt-1 text-[34px] leading-tight font-bold lining-nums tabular-nums ${book.cashNet < 0 ? 'text-danger' : 'text-ink'}`}>
            {signed(book.cashNet)}
          </div>
        )}
        {book?.drawer.included && (book.drawer.expense > 0 || book.drawer.withdraw > 0 || book.drawer.deposit > 0) && (
          <dl className="mt-2 mb-0 grid max-w-xs grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm">
            {(
              [
                ['Chi vặt', -book.drawer.expense],
                ['Nộp quỹ / rút tiền', -book.drawer.withdraw],
                ['Bỏ thêm vào két', book.drawer.deposit],
              ] as const
            )
              .filter(([, value]) => value !== 0)
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-body">{label}</dt>
                  <dd className="m-0 text-right text-ink lining-nums tabular-nums">{signed(value)}</dd>
                </div>
              ))}
            <div className="contents font-semibold text-ink">
              <dt>Còn lại sau chi</dt>
              <dd className="m-0 text-right lining-nums tabular-nums">{signed(book.drawer.cashAfter)}</dd>
            </div>
          </dl>
        )}
        <p className="mt-1 mb-0 text-xs text-muted">
          {range && `${range}. `}Chưa gồm tiền đầu ca; tiền đang phải có trong két xem ở thẻ “Ca làm việc”.
          {filtered ? ' Đang tính theo bộ lọc.' : ''}
        </p>
      </div>
      <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {cell('Tiền vào', book?.moneyIn)}
        {cell('Tiền ra', book?.moneyOut)}
        {cell('Ròng', book?.net, 'signed')}
      </div>
    </section>
  )
}

function ByMethod({ book }: { book: CashBook }) {
  if (book.byMethod.length === 0) return null
  return (
    <div className="border-b border-line px-4 py-3">
      <h2 className="m-0 mb-2 text-sm font-semibold text-ink">Theo phương thức</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-1 pr-4 font-normal">Phương thức</th>
              <th className="py-1 pr-4 text-right font-normal">Vào</th>
              <th className="py-1 pr-4 text-right font-normal">Ra</th>
              <th className="py-1 pr-4 text-right font-normal">Ròng</th>
              <th className="py-1 text-right font-normal">Số dòng</th>
            </tr>
          </thead>
          <tbody>
            {book.byMethod.map((m) => (
              <tr key={m.method} className="border-t border-line">
                <td className={`py-1.5 pr-4 ${m.method === 'cash' ? 'font-semibold text-ink' : 'text-body'}`}>
                  {LEDGER_METHOD_LABELS[m.method] ?? m.method}
                </td>
                <td className="py-1.5 pr-4 text-right lining-nums tabular-nums">{formatVND(m.moneyIn)}</td>
                <td className="py-1.5 pr-4 text-right lining-nums tabular-nums">{formatVND(m.moneyOut)}</td>
                <td className="py-1.5 pr-4 text-right font-semibold text-ink lining-nums tabular-nums">{signed(m.net)}</td>
                <td className="py-1.5 text-right text-muted lining-nums tabular-nums">{m.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CashFlowTab() {
  const { filter, page, pageSize, update } = useCashBookParams()
  const query = useCashBook({ ...filter, page, pageSize })
  const { message } = App.useApp()
  const [downloading, setDownloading] = useState(false)
  const book = query.data
  const filtered = Boolean(filter.method || filter.kind || filter.actor || filter.keyword)

  const columns: ColumnsType<CashEntry> = [
    {
      title: 'Thời điểm',
      dataIndex: 'paidAt',
      key: 'paidAt',
      render: (at: string) => <span className="whitespace-nowrap lining-nums tabular-nums">{formatDateTime(at)}</span>,
    },
    {
      title: 'Mã đơn',
      key: 'code',
      render: (_, e) => (
        <Link to={`/dat-phong/${encodeURIComponent(e.reservationCode)}`} className="font-medium whitespace-nowrap">
          {e.reservationCode}
        </Link>
      ),
    },
    { title: 'Khách', dataIndex: 'guestName', key: 'guest', render: (v: string) => <span className="block max-w-48 truncate" title={v}>{v}</span> },
    {
      title: 'Loại',
      key: 'kind',
      render: (_, e) => (
        <span className="flex flex-wrap gap-y-1">
          <Tag color={e.kind === 'payment' ? 'green' : 'purple'}>{PAYMENT_KIND_LABELS[e.kind]}</Tag>
          <ReversalTags entry={e} />
        </span>
      ),
    },
    { title: 'Phương thức', dataIndex: 'method', key: 'method', render: (m: LedgerMethod) => <span className="whitespace-nowrap">{LEDGER_METHOD_LABELS[m] ?? m}</span> },
    {
      title: 'Số tiền',
      key: 'amount',
      align: 'right',
      render: (_, e) => (
        <span
          className={[
            'font-semibold whitespace-nowrap lining-nums tabular-nums',
            e.signedAmount < 0 ? 'text-[#6B3FA0]' : 'text-ink',
            e.reversedById !== null ? 'line-through decoration-1' : '',
          ].join(' ')}
        >
          {signed(e.signedAmount)}
        </span>
      ),
    },
    {
      title: 'Mã GD',
      dataIndex: 'reference',
      key: 'reference',
      render: (v: string | null) => (v ? <span className="break-all">{v}</span> : <span className="text-muted">—</span>),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      render: (v: string | null) => (v ? <span className="block max-w-64 min-w-40 text-sm text-body">{v}</span> : <span className="text-muted">—</span>),
    },
    { title: 'Người ghi', dataIndex: 'actor', key: 'actor', render: (v: string) => <span className="whitespace-nowrap">{v}</span> },
  ]

  async function exportCsv() {
    setDownloading(true)
    try {
      const name = await downloadCashBookCsv(filter)
      void message.success(`Đã tải ${name}.`)
    } catch (error) {
      void message.error((error as Error).message)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <Filters key={filter.keyword ?? ''} filter={filter} update={update} actors={book?.actors ?? []} />
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <>
          <div className="border-t border-line">
            <Totals book={book} loading={query.isPending} filtered={filtered} />
            {book && <ByMethod book={book} />}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <h2 className="m-0 text-sm font-semibold text-ink">
              Dòng sổ{book ? <span className="font-normal text-muted"> · {book.total.toLocaleString('vi-VN')} dòng</span> : null}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button icon={<ReloadOutlined aria-hidden="true" />} onClick={() => query.refetch()} loading={query.isFetching && !query.isPending}>
                Làm mới
              </Button>
              <Button icon={<DownloadOutlined aria-hidden="true" />} onClick={() => void exportCsv()} loading={downloading} disabled={!book || (book.total === 0 && !(book.drawer.expense || book.drawer.withdraw || book.drawer.deposit))}>
                Xuất CSV
              </Button>
            </div>
          </div>
          <Table<CashEntry>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={book?.items}
            loading={query.isFetching}
            scroll={{ x: 'max-content' }}
            rowClassName={(e) => (e.reversedById !== null ? 'text-muted' : '')}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={filtered ? 'Không có dòng nào khớp bộ lọc.' : 'Chưa có khoản thu/hoàn nào trong khoảng ngày này.'}
                />
              ),
            }}
            pagination={{
              current: page,
              pageSize,
              total: book?.total,
              showSizeChanger: true,
              pageSizeOptions: PAGE_SIZES,
              hideOnSinglePage: false,
              showTotal: (total, [start, end]) => `${start}–${end} / ${total} dòng`,
              onChange: (nextPage, nextSize) =>
                update({ page: nextPage > 1 ? String(nextPage) : undefined, size: nextSize !== PAGE_SIZES[0] ? String(nextSize) : undefined }, false),
            }}
          />
        </>
      )}
    </>
  )
}

function ReceivablesTab() {
  const query = useReceivables()
  const rows = query.data
  const totalDue = rows?.reduce((sum, r) => sum + r.due, 0) ?? 0

  const columns: ColumnsType<Receivable> = [
    {
      title: 'Khách',
      key: 'guest',
      render: (_, r) => (
        <div className="min-w-44">
          <Link to={`/dat-phong/${encodeURIComponent(r.code)}`} className="font-medium">
            {r.guestName}
          </Link>
          <div className="text-xs text-muted">
            {r.code}
            {r.guestPhone && (
              <>
                {' · '}
                <a href={`tel:${r.guestPhone}`}>{r.guestPhone}</a>
              </>
            )}
          </div>
        </div>
      ),
    },
    { title: 'Trạng thái', key: 'status', render: (_, r) => <StatusTag status={r.reservationStatus} /> },
    {
      title: 'Phòng',
      dataIndex: 'roomNumber',
      key: 'room',
      render: (v: string | null) => (v ? <span className="font-serif font-semibold">{v}</span> : <span className="text-muted">—</span>),
    },
    {
      title: 'Ngày ở',
      key: 'dates',
      render: (_, r) => (
        <span className="whitespace-nowrap lining-nums tabular-nums">
          {dayjs(r.checkIn).format('DD/MM')} – {dayjs(r.checkOut).format('DD/MM/YYYY')}
        </span>
      ),
    },
    {
      title: 'Thanh toán',
      dataIndex: 'paymentMethod',
      key: 'pm',
      render: (v: Receivable['paymentMethod']) => <span className="whitespace-nowrap text-body">{PAYMENT_METHOD_LABELS[v] ?? v}</span>,
    },
    { title: 'Tổng', dataIndex: 'total', key: 'total', align: 'right', render: (v: number) => <span className="lining-nums tabular-nums">{formatVND(v)}</span> },
    {
      title: 'Đã thu',
      dataIndex: 'net',
      key: 'net',
      align: 'right',
      render: (v: number) => <span className={`lining-nums tabular-nums ${v === 0 ? 'text-muted' : ''}`}>{formatVND(v)}</span>,
    },
    {
      title: 'Còn thiếu',
      dataIndex: 'due',
      key: 'due',
      align: 'right',
      render: (v: number) => <span className="font-semibold text-gold-dark lining-nums tabular-nums">{formatVND(v)}</span>,
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      key: 'open',
      align: 'right',
      render: (_, r) => (
        <Link to={`/dat-phong/${encodeURIComponent(r.code)}`} aria-label={`Mở đơn ${r.code} để thu tiền`}>
          <Button size="small">Mở đơn</Button>
        </Link>
      ),
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2 p-4">
        <p className="m-0 max-w-2xl text-sm text-body">
          Khách đang ở lên đầu, rồi khách đã trả phòng còn nợ, rồi đơn đã xác nhận nhận phòng tới ngày mai. Mở đơn để ghi thu.
        </p>
        {rows && (
          <div className="text-sm text-muted">
            {rows.length} đơn · còn thiếu <span className="text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(totalDue)}</span>
          </div>
        )}
      </div>
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <Table<Receivable>
          rowKey="code"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không còn khách nào nợ tiền." /> }}
        />
      )}
    </>
  )
}

export default function CashBookPage() {
  useDocumentTitle('Sổ quỹ')
  const { filter, tab, update } = useCashBookParams()
  const receivables = useReceivables()
  const count = receivables.data?.length

  return (
    <>
      <PageHeader
        title="Sổ quỹ"
        subtitle="Thu, hoàn của mọi đơn, chi vặt và chốt ca tiền mặt."
      />
      <Card styles={{ body: { padding: 0 } }}>
        <Tabs
          activeKey={tab}
          onChange={(key) => update({ tab: key === TABS[0] ? undefined : key }, false)}
          tabBarStyle={{ padding: '0 16px', marginBottom: 0 }}
          destroyOnHidden
          items={[
            { key: TABS[0], label: 'Dòng tiền', children: <CashFlowTab /> },
            {
              key: TABS[1],
              label: (
                <span>
                  Khách còn phải thu
                  {count ? <span className="ml-1.5 rounded-[3px] bg-gold-tint-strong px-1.5 text-xs font-semibold text-[#6E4C17]">{count}</span> : null}
                </span>
              ),
              children: <ReceivablesTab />,
            },
            { key: TABS[2], label: 'Ca làm việc', children: <ShiftTab /> },
            {
              key: TABS[3],
              label: 'Chi & nộp quỹ',
              children: <MovementsTab from={filter.from} to={filter.to} onRange={(from, to) => update({ from, to })} />,
            },
          ]}
        />
      </Card>
    </>
  )
}
