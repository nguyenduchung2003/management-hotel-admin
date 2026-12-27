import { DownloadOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons'
import { App, Button, Card, DatePicker, Segmented, Skeleton } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { downloadReportCsv, useReport } from '@/api/report'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { ColumnChart } from '@/components/report/ColumnChart'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Report, ReportPoint, ReportTotals } from '@/types/report'
import { formatPercent, formatVND } from '@/utils/money'
import { DATE_FORMAT, formatDate } from '@/utils/stay'

// Câu hỏi của màn hình: "Kỳ này homestay thu về bao nhiêu, phòng bán được đến đâu, hơn hay kém kỳ trước?"
// Hai con số tiền đặt cạnh nhau vì hay bị nhầm: tiền thu về theo ngày thu, doanh thu lưu trú theo đêm khách ở.

const GREEN = '#0a7a5e'
const GOLD = '#bf882e'
const MAX_DAYS = 366

type Mode = 'thang' | 'quy' | 'nam' | 'khoang'
const MODES: { value: Mode; label: string }[] = [
  { value: 'thang', label: 'Tháng' },
  { value: 'quy', label: 'Quý' },
  { value: 'nam', label: 'Năm' },
  { value: 'khoang', label: 'Khoảng ngày' },
]
const PICKERS = { thang: 'month', quy: 'quarter', nam: 'year' } as const
const MONTHS = { thang: 1, quy: 3, nam: 12 } as const

const quarterStart = (day: Dayjs) => day.month(Math.floor(day.month() / 3) * 3).startOf('month')

/** Kỳ lịch chứa {@code day}. */
function periodOf(mode: Exclude<Mode, 'khoang'>, day: Dayjs): [Dayjs, Dayjs] {
  const start = mode === 'thang' ? day.startOf('month') : mode === 'nam' ? day.startOf('year') : quarterStart(day)
  return [start, start.add(MONTHS[mode], 'month').subtract(1, 'day')]
}

function useReportParams() {
  const [params, setParams] = useSearchParams()
  const mode = MODES.find((m) => m.value === params.get('ky'))?.value ?? 'thang'
  const read = (key: string) => {
    const day = dayjs(params.get(key) ?? '', DATE_FORMAT, true)
    return day.isValid() ? day : null
  }
  const [monthStart, monthEnd] = periodOf('thang', dayjs())
  const from = read('from') ?? monthStart
  const given = read('to') ?? (read('from') ? from : monthEnd)
  const to = given.isBefore(from) ? from : given
  const set = (nextMode: Mode, [start, end]: [Dayjs, Dayjs]) =>
    setParams({ ky: nextMode, from: start.format(DATE_FORMAT), to: end.format(DATE_FORMAT) }, { replace: true })
  return { mode, from, to, set }
}

// ---------------------------------------------------------------- Mảnh nhỏ

const dash = <span className="text-muted">–</span>
const vnd = (value: number | null) => (value === null ? dash : value < 0 ? `−${formatVND(-value)}` : formatVND(value || 0))
const count = (value: number) => value.toLocaleString('vi-VN')

/** Trục tiền: 0, 500k, 1,5 tr, 2 tỷ. */
function tickVND(value: number): string {
  const size = Math.abs(value)
  const text = (n: number, unit: string) => `${n.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}${unit}`
  return size >= 1e9 ? text(value / 1e9, ' tỷ') : size >= 1e6 ? text(value / 1e6, ' tr') : size >= 1e3 ? text(value / 1e3, 'k') : text(value, '')
}

/** So với kỳ trước. Màu theo tốt / xấu; dấu và chữ đã đủ nghĩa khi không thấy màu. */
function Delta({ now, before, points = false, lowerIsBetter = false }: { now: number | null; before: number | null; points?: boolean; lowerIsBetter?: boolean }) {
  if (now === null || before === null) return <span className="text-xs text-muted">Kỳ trước chưa có số để so</span>
  const base = points ? formatPercent(before) : before < 0 ? `−${formatVND(-before)}` : formatVND(before)
  const diff = points ? now - before : before > 0 ? ((now - before) / before) * 100 : null
  const rounded = diff === null ? null : Math.round(diff * 10) / 10
  const tone = !rounded ? 'text-muted' : rounded > 0 !== lowerIsBetter ? 'text-success' : 'text-danger'
  return (
    <span className="text-xs text-muted">
      {rounded !== null && (
        <b className={`font-semibold ${tone}`}>
          {rounded === 0 ? 'Bằng' : `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toLocaleString('vi-VN')}${points ? ' điểm %' : '%'}`}
        </b>
      )}
      {rounded !== null && rounded !== 0 ? ' so với ' : ' '}
      {rounded === null ? 'Kỳ trước' : 'kỳ trước'} {base}
    </span>
  )
}

function Lines({ rows }: { rows: { label: string; value: ReactNode; strong?: boolean; hint?: string }[] }) {
  return (
    <dl className="mt-4 mb-0">
      {rows.map((row) => (
        <div key={row.label} className={`flex items-baseline justify-between gap-4 border-t border-line py-2 text-sm ${row.strong ? 'font-semibold text-ink' : 'text-body'}`}>
          <dt>
            {row.label}
            {row.hint && <span className="block text-xs font-normal text-muted">{row.hint}</span>}
          </dt>
          <dd className="m-0 whitespace-nowrap text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Headline({ title, note, value, delta, rows }: { title: string; note: string; value: number; delta: ReactNode; rows: Parameters<typeof Lines>[0]['rows'] }) {
  return (
    <section className="min-w-0 p-4 md:p-5">
      <h2 className="m-0 text-[15px] font-semibold text-ink">{title}</h2>
      <p className="m-0 mt-0.5 text-xs text-muted">{note}</p>
      <div className={`mt-2 text-[30px] leading-tight font-bold ${value < 0 ? 'text-danger' : 'text-ink'}`}>{vnd(value)}</div>
      {delta}
      <Lines rows={rows} />
    </section>
  )
}

interface Column<T> {
  title: string
  render: (row: T) => ReactNode
}

/** Bảng số thuần: cột đầu là tên dòng, các cột sau canh phải. Cuộn ngang trong khung khi hẹp. */
function DataTable<T>({ label, columns, rows, rowKey, empty, footer }: { label: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty: string; footer?: ReactNode[] }) {
  if (rows.length === 0) return <p className="m-0 text-sm text-muted">{empty}</p>
  const cell = (i: number) => (i === 0 ? 'sticky left-0 bg-white pr-4 text-left' : 'pl-4 text-right whitespace-nowrap')
  return (
    <div className="overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-xs text-muted">
            {columns.map((c, i) => (
              <th key={c.title} scope="col" className={`py-2 font-normal ${cell(i)}`}>
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-line">
              {columns.map((c, i) =>
                i === 0 ? (
                  <th key={c.title} scope="row" className={`py-2 font-medium text-ink ${cell(i)}`}>
                    {c.render(row)}
                  </th>
                ) : (
                  <td key={c.title} className={`py-2 text-body ${cell(i)}`}>
                    {c.render(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t border-muted font-semibold text-ink">
              {footer.map((value, i) => (
                <td key={columns[i].title} className={`py-2 ${cell(i)}`}>
                  {value}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card className="min-w-0">
      <h2 className="m-0 text-[15px] font-semibold text-ink">{title}</h2>
      {note && <p className="m-0 mt-0.5 text-xs text-muted">{note}</p>}
      <div className="mt-3">{children}</div>
    </Card>
  )
}

// ---------------------------------------------------------------- Bộ chọn kỳ

function PeriodPicker({ mode, from, to, set }: ReturnType<typeof useReportParams>) {
  const today = dayjs()
  const step = (direction: 1 | -1) => {
    if (mode !== 'khoang') set(mode, periodOf(mode, from.add(direction * MONTHS[mode], 'month')))
  }
  const last = mode !== 'khoang' && !periodOf(mode, from)[1].isBefore(today, 'day')
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <Segmented<Mode>
        aria-label="Kiểu kỳ báo cáo"
        options={MODES}
        value={mode}
        onChange={(next) => set(next, next === 'khoang' ? [from, to.isAfter(today) ? today : to] : periodOf(next, to.isAfter(today) ? today : to))}
      />
      {mode === 'khoang' ? (
        <DatePicker.RangePicker
          aria-label="Khoảng ngày"
          format="DD/MM/YYYY"
          allowClear={false}
          className="w-full sm:w-[260px]"
          value={[from, to]}
          disabledDate={(day: Dayjs, { from: picked }) => day.isAfter(today, 'day') || (picked ? Math.abs(day.diff(picked, 'day')) >= MAX_DAYS : false)}
          onChange={(range) => range?.[0] && range[1] && set('khoang', [range[0], range[1]])}
        />
      ) : (
        <div className="flex items-center gap-1">
          <Button icon={<LeftOutlined />} aria-label="Kỳ trước" onClick={() => step(-1)} />
          <DatePicker
            aria-label="Chọn kỳ"
            picker={PICKERS[mode]}
            format={mode === 'thang' ? '[Tháng] MM/YYYY' : mode === 'nam' ? '[Năm] YYYY' : (day) => `Quý ${Math.floor(day.month() / 3) + 1}/${day.year()}`}
            allowClear={false}
            inputReadOnly
            className="w-40"
            value={from}
            disabledDate={(day: Dayjs) => day.isAfter(today, 'day')}
            onChange={(day: Dayjs | null) => day && set(mode, periodOf(mode, day))}
          />
          <Button icon={<RightOutlined />} aria-label="Kỳ sau" disabled={last} onClick={() => step(1)} />
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Nội dung

function Rates({ now, before }: { now: ReportTotals; before: ReportTotals }) {
  const cells = [
    {
      label: 'Công suất phòng',
      value: now.occupancy === null ? dash : formatPercent(now.occupancy),
      delta: <Delta points now={now.occupancy} before={before.occupancy} />,
      explain: `Bán được ${count(now.nightsSold)} đêm trong ${count(now.nightsAvailable)} đêm phòng có thể bán, đã trừ phòng bị khoá.`,
    },
    {
      label: 'Giá bán bình quân (ADR)',
      value: vnd(now.adr),
      delta: <Delta now={now.adr} before={before.adr} />,
      explain: 'Mỗi đêm có khách thu được bao nhiêu tiền phòng, sau giảm giá.',
    },
    {
      label: 'Doanh thu mỗi phòng mỗi đêm (RevPAR)',
      value: vnd(now.revpar),
      delta: <Delta now={now.revpar} before={before.revpar} />,
      explain: 'Chia đều cho cả đêm trống. Giá cao mà vắng khách thì số này vẫn thấp.',
    },
    {
      label: 'Đơn huỷ',
      value: now.outcomes.cancelRate === null ? dash : formatPercent(now.outcomes.cancelRate),
      delta: <Delta points lowerIsBetter now={now.outcomes.cancelRate} before={before.outcomes.cancelRate} />,
      explain: `${count(now.outcomes.cancelled)} đơn huỷ trong ${count(now.outcomes.total - now.outcomes.expired)} đơn có ngày nhận phòng trong kỳ.`,
    },
    {
      label: 'Khách không đến',
      value: now.outcomes.noShowRate === null ? dash : formatPercent(now.outcomes.noShowRate),
      delta: <Delta points lowerIsBetter now={now.outcomes.noShowRate} before={before.outcomes.noShowRate} />,
      explain: `${count(now.outcomes.noShow)} đơn. Đơn huỷ và không đến giữ lại được ${formatVND(now.outcomes.retained)}.`,
    },
  ]
  return (
    <div className="grid gap-px border border-line bg-line sm:grid-cols-2 xl:grid-cols-5">
      {cells.map((c) => (
        <div key={c.label} className="bg-white p-4 last:sm:col-span-2 last:xl:col-span-1">
          <div className="text-sm text-body">{c.label}</div>
          <div className="mt-1 text-[22px] leading-tight font-semibold text-ink">{c.value}</div>
          {c.delta}
          <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{c.explain}</p>
        </div>
      ))}
    </div>
  )
}

function Body({ report }: { report: Report }) {
  const { current: now, previous: before } = report
  const name = (p: ReportPoint) =>
    report.daily ? dayjs(p.from).format('DD/MM/YYYY') : `Tháng ${dayjs(p.from).format('M/YYYY')}`
  const label = (p: ReportPoint) => (report.daily ? dayjs(p.from).format('D/M') : `T${dayjs(p.from).format('M')}`)
  const columns = (values: (p: ReportPoint) => (number | null)[]) => report.series.map((p) => ({ label: label(p), title: name(p), values: values(p) }))
  const unit = report.daily ? 'ngày' : 'tháng'
  const missingRooms = report.series.some((p) => p.nightsAvailable === 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid border border-line bg-white lg:grid-cols-2 lg:divide-x lg:divide-line">
        <Headline
          title="Tiền thu về"
          note="Theo ngày tiền vào, tiền hoàn. Khớp với Sổ quỹ."
          value={now.net}
          delta={<Delta now={now.net} before={before.net} />}
          rows={[
            {
              label: 'Tiền vào',
              value: vnd(now.moneyIn),
              hint: now.netOta > 0 ? `Gồm ${formatVND(now.netOta)} OTA thu hộ, chuyển lại cho homestay sau.` : undefined,
            },
            { label: 'Tiền hoàn cho khách', value: vnd(-now.moneyOut) },
            { label: 'Chi vặt từ két', value: vnd(-now.expenses) },
            { label: 'Còn lại sau chi vặt', value: vnd(now.netAfterExpenses), strong: true },
          ]}
        />
        <div className="border-t border-line lg:border-t-0">
          <Headline
            title="Doanh thu lưu trú"
            note="Theo đêm khách ở, dù tiền trả trước hay trả sau."
            value={now.revenue}
            delta={<Delta now={now.revenue} before={before.revenue} />}
            rows={[
              { label: 'Tiền phòng, sau giảm giá', value: vnd(now.roomRevenue) },
              { label: 'Dịch vụ và phụ thu', value: vnd(now.serviceRevenue) },
              ...(now.earlyCheckoutFee > 0 ? [{ label: 'Phí trả phòng sớm', value: vnd(now.earlyCheckoutFee) }] : []),
              { label: 'Hoa hồng OTA', value: vnd(-now.commission) },
              { label: 'Còn lại sau hoa hồng', value: vnd(now.revenue - now.commission), strong: true },
            ]}
          />
        </div>
      </div>

      <details className="border border-line bg-white px-4 py-3 text-sm text-body md:px-5">
        <summary className="cursor-pointer font-medium text-ink">Vì sao hai con số trên khác nhau?</summary>
        <div className="mt-2 grid max-w-[75ch] gap-2 leading-relaxed">
          <p className="m-0">
            Khách cọc tháng này nhưng tháng sau mới ở: tiền thu về tính vào tháng này, doanh thu lưu trú tính vào tháng sau. Khách ở vắt qua hai
            tháng thì doanh thu chia theo số đêm của từng tháng.
          </p>
          <p className="m-0">
            Tiền giữ lại từ đơn huỷ hoặc không đến có trong tiền thu về, không có trong doanh thu lưu trú vì không có đêm nào khách ở.
          </p>
          <p className="m-0">
            Trang Tổng quan gộp tiền theo ngày nhận phòng của đơn. Tính theo cách đó, kỳ này là <b>{vnd(report.netByArrival)}</b>.
          </p>
          <p className="m-0">
            Phòng đang ngừng phục vụ chỉ bị trừ khỏi số đêm có thể bán từ hôm nay. Muốn trừ đúng những ngày đã nghỉ, hãy khoá phòng theo ngày ở Lịch
            phòng.
          </p>
        </div>
      </details>

      <Rates now={now} before={before} />

      <Card>
        <div className="grid grid-cols-1 gap-x-8 gap-y-8 xl:grid-cols-2">
          <ColumnChart
            title={`Tiền thu về theo ${unit}`}
            note="Tiền vào trừ tiền hoàn. Cột dưới vạch 0: hoàn nhiều hơn thu."
            series={[{ name: 'Thu về', color: GREEN }]}
            columns={columns((p) => [p.net])}
            format={(v) => (v < 0 ? `−${formatVND(-v)}` : formatVND(v))}
            formatTick={tickVND}
          />
          <ColumnChart
            title={`Doanh thu lưu trú theo ${unit}`}
            note="Theo đêm khách ở."
            series={[
              { name: 'Tiền phòng', color: GREEN },
              { name: 'Dịch vụ, phụ thu', color: GOLD },
            ]}
            columns={columns((p) => [p.roomRevenue, p.serviceRevenue])}
            format={formatVND}
            formatTick={tickVND}
          />
          <div className="min-w-0 xl:col-span-2">
            <ColumnChart
              title={`Công suất phòng theo ${unit}`}
              note="Số đêm bán được trên số đêm phòng có thể bán."
              series={[{ name: 'Công suất', color: GREEN }]}
              columns={columns((p) => [p.occupancy])}
              format={formatPercent}
              formatTick={(v) => `${v}%`}
              max={100}
            />
          </div>
        </div>
        <details className="mt-5 border-t border-line pt-3">
          <summary className="cursor-pointer text-sm font-medium text-ink">Xem bảng số theo {unit}</summary>
          <div className="mt-2">
            <DataTable
              label={`Bảng số theo ${unit}`}
              rows={report.series}
              rowKey={(p) => p.from}
              empty="Chưa có số liệu."
              columns={[
                { title: report.daily ? 'Ngày' : 'Tháng', render: name },
                { title: 'Tiền vào', render: (p) => vnd(p.moneyIn) },
                { title: 'Tiền hoàn', render: (p) => vnd(p.moneyOut) },
                { title: 'Thu về', render: (p) => vnd(p.net) },
                { title: 'Tiền phòng', render: (p) => vnd(p.roomRevenue) },
                { title: 'Dịch vụ, phụ thu', render: (p) => vnd(p.serviceRevenue) },
                { title: 'Đêm bán', render: (p) => `${count(p.nightsSold)}/${count(p.nightsAvailable)}` },
                { title: 'Công suất', render: (p) => (p.occupancy === null ? dash : formatPercent(p.occupancy)) },
                { title: 'Chi vặt', render: (p) => vnd(p.expenses) },
              ]}
              footer={[
                'Cộng',
                vnd(now.moneyIn),
                vnd(now.moneyOut),
                vnd(now.net),
                vnd(now.roomRevenue),
                vnd(now.serviceRevenue + now.earlyCheckoutFee),
                `${count(now.nightsSold)}/${count(now.nightsAvailable)}`,
                now.occupancy === null ? dash : formatPercent(now.occupancy),
                vnd(now.expenses),
              ]}
            />
          </div>
        </details>
        {missingRooms && now.nightsSold > 0 && (
          <p className="m-0 mt-3 text-xs text-muted">Có ngày chưa nhập phòng nào vào hệ thống nên chưa tính được công suất.</p>
        )}
      </Card>

      <Section title="Theo kênh bán" note="Doanh thu lưu trú và hoa hồng theo đêm ở; số đơn theo ngày nhận phòng.">
        <DataTable
          label="Theo kênh bán"
          rows={report.channels}
          rowKey={(c) => c.key}
          empty="Chưa có đơn nào trong kỳ này."
          columns={[
            { title: 'Kênh', render: (c) => c.label },
            { title: 'Đơn', render: (c) => count(c.orders) },
            { title: 'Huỷ', render: (c) => count(c.cancelled) },
            { title: 'Không đến', render: (c) => count(c.noShow) },
            { title: 'Đêm bán', render: (c) => count(c.nights) },
            { title: 'Doanh thu', render: (c) => vnd(c.revenue) },
            { title: 'Hoa hồng', render: (c) => vnd(c.commission) },
            { title: 'Sau hoa hồng', render: (c) => vnd(c.afterCommission) },
          ]}
        />
      </Section>

      <Section title="Theo hạng phòng" note="Tiền phòng sau giảm giá, không gồm dịch vụ.">
        <DataTable
          label="Theo hạng phòng"
          rows={report.roomTypes}
          rowKey={(t) => `${t.roomTypeId}-${t.name}`}
          empty="Chưa có hạng phòng nào."
          columns={[
            { title: 'Hạng', render: (t) => t.name },
            { title: 'Đêm bán', render: (t) => `${count(t.nightsSold)}/${count(t.nightsAvailable)}` },
            { title: 'Công suất', render: (t) => (t.occupancy === null ? dash : formatPercent(t.occupancy)) },
            { title: 'ADR', render: (t) => vnd(t.adr) },
            { title: 'RevPAR', render: (t) => vnd(t.revpar) },
            { title: 'Tiền phòng', render: (t) => vnd(t.roomRevenue) },
          ]}
        />
      </Section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="Tiền thu về theo hình thức">
          <DataTable
            label="Tiền thu về theo hình thức"
            rows={report.methods}
            rowKey={(m) => m.method}
            empty="Chưa thu hay hoàn khoản nào trong kỳ này."
            columns={[
              { title: 'Hình thức', render: (m) => m.label },
              { title: 'Vào', render: (m) => vnd(m.moneyIn) },
              { title: 'Hoàn', render: (m) => vnd(m.moneyOut) },
              { title: 'Thu về', render: (m) => vnd(m.net) },
            ]}
          />
        </Section>
        <Section title="Chi vặt từ két">
          <DataTable
            label="Chi vặt từ két"
            rows={report.expenses}
            rowKey={(e) => e.category}
            empty="Chưa chi khoản nào trong kỳ này."
            columns={[
              { title: 'Nhóm', render: (e) => e.label },
              { title: 'Số tiền', render: (e) => vnd(e.amount) },
            ]}
          />
        </Section>
      </div>
    </div>
  )
}

export default function ReportPage() {
  useDocumentTitle('Báo cáo')
  const { message } = App.useApp()
  const params = useReportParams()
  const range = { from: params.from.format(DATE_FORMAT), to: params.to.format(DATE_FORMAT) }
  const query = useReport(range)
  const [downloading, setDownloading] = useState(false)
  const report = query.data

  const download = async () => {
    setDownloading(true)
    try {
      await downloadReportCsv(range)
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Không tải được tệp.')
    } finally {
      setDownloading(false)
    }
  }

  const span = (from: string, to: string) => (from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`)
  return (
    <>
      <PageHeader
        title="Báo cáo"
        subtitle={
          report ? (
            <>
              {span(report.from, report.countedTo)}
              {report.countedTo !== report.to && ', kỳ chưa hết'}. So với {span(report.previousFrom, report.previousTo)}.
              {report.upcoming.nights > 0 &&
                ` Từ nay tới hết kỳ đã đặt thêm ${count(report.upcoming.nights)} đêm, ${formatVND(report.upcoming.roomRevenue)} tiền phòng.`}
            </>
          ) : (
            'Tiền thu về, doanh thu lưu trú và công suất phòng theo kỳ.'
          )
        }
        extra={
          <Button icon={<DownloadOutlined />} loading={downloading} disabled={!report || query.isError} onClick={download}>
            Tải CSV
          </Button>
        }
      />
      <PeriodPicker {...params} />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : report ? (
        <div aria-busy={query.isPlaceholderData} className={query.isPlaceholderData ? 'opacity-60' : undefined}>
          <Body report={report} />
        </div>
      ) : (
        <Card aria-busy="true" aria-label="Đang tải báo cáo">
          <Skeleton active paragraph={{ rows: 12 }} />
        </Card>
      )}
    </>
  )
}
