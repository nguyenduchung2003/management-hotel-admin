import {
  CheckOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  LogoutOutlined,
  PlusOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Button, Modal } from 'antd'
import dayjs from 'dayjs'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { PaymentTag, StatusTag } from '@/components/Tags'
import { useGridNav } from '@/hooks/useGridNav'
import type { CalendarRoomBlock, CalendarRoomLine, CalendarStay, CalendarTypeRows, RoomCalendarData } from '@/types/roomPlan'
import { cn } from '@/utils/cn'
import { pickNight, type NightRow, type NightSelection } from '@/utils/newStay'
import { STATUS_LABELS } from '@/utils/reservationLabels'
import { blockRange } from '@/utils/roomBlocks'
import { addDays, formatDate, formatStayDate, guestLabel, nightsBetween } from '@/utils/stay'
import { DateHeader } from './DateHeader'

const LANE = 34
const HATCH = 'repeating-linear-gradient(135deg, transparent 0 5px, rgba(29,41,37,0.13) 5px 6px)'

type Kind = 'pending_payment' | 'confirmed' | 'checked_in' | 'checked_out' | 'overdue' | 'block'

/** Mỗi loại khác nhau cả ở viền, nền và biểu tượng, không chỉ ở màu. */
const KINDS: Record<Kind, { label: string; icon: ReactNode; className: string; hatch?: boolean }> = {
  pending_payment: { label: 'Chờ thanh toán', icon: <ClockCircleOutlined />, className: 'border-dashed border-gold-ink bg-white text-ink' },
  confirmed: { label: 'Đã xác nhận', icon: <CheckOutlined />, className: 'border-[#C9A050] bg-gold-tint-strong text-ink' },
  checked_in: { label: 'Đang lưu trú', icon: <UserOutlined />, className: 'border-forest bg-forest text-white' },
  overdue: { label: 'Quá ngày trả, chưa đi', icon: <ExclamationCircleOutlined />, className: 'border-2 border-danger bg-[#FBEAE7] text-[#8F2A1F]' },
  checked_out: { label: 'Đã trả phòng', icon: <LogoutOutlined />, className: 'border-[#C9C6BC] bg-mist text-body' },
  block: { label: 'Phòng bị khoá', icon: <LockOutlined />, className: 'border-[#8B8F8A] bg-white text-body', hatch: true },
}

type Bar =
  | { key: string; from: string; until: string; kind: Kind; stay: CalendarStay; block?: undefined }
  | { key: string; from: string; until: string; kind: 'block'; block: CalendarRoomBlock; stay?: undefined }

function barsOf(stays: CalendarStay[], blocks: CalendarRoomBlock[] = []): Bar[] {
  return [
    ...stays.map((stay): Bar => ({
      key: stay.code,
      from: stay.checkIn,
      until: stay.heldUntil,
      kind: stay.overdueNights > 0 ? 'overdue' : (stay.status as Kind),
      stay,
    })),
    ...blocks.map((block): Bar => ({ key: `k${block.id}`, from: block.startDate, until: addDays(block.endDate, 1), kind: 'block', block })),
  ].sort((a, b) => a.from.localeCompare(b.from) || a.until.localeCompare(b.until))
}

/** Xếp thanh vào làn: trùng đêm (khách quá hạn, đơn chưa xếp phòng…) thì xuống làn dưới, không bao giờ đè nhau. */
function inLanes(bars: Bar[]) {
  const ends: string[] = []
  const placed = bars.map((bar) => {
    const free = ends.findIndex((end) => end <= bar.from)
    const lane = free === -1 ? ends.length : free
    ends[lane] = bar.until
    return { bar, lane }
  })
  return { placed, lanes: Math.max(1, ends.length) }
}

const covers = (bar: Bar, date: string) => bar.from <= date && date < bar.until

function describe(bar: Bar): string {
  if (bar.block) return `Khoá ${blockRange(bar.block)}: ${bar.block.reason}`
  const { stay } = bar
  return [
    stay.guestName,
    KINDS[bar.kind].label.toLowerCase(),
    `nhận ${formatDate(stay.checkIn)}, trả ${formatDate(stay.checkOut)}`,
    stay.overdueNights > 0 && `quá ngày trả ${stay.overdueNights} đêm`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Một thanh, đi từ giữa ngày nhận tới giữa ngày trả nên hai đơn nối nhau cùng ngày nằm cạnh nhau trong một ô. */
function BarButton({ bar, lane, dates, onOpen }: { bar: Bar; lane: number; dates: string[]; onOpen: () => void }) {
  const kind = KINDS[bar.kind]
  const { left, width, clippedStart, clippedEnd } = span(bar, dates)
  const text = bar.block ? bar.block.reason : bar.stay.guestName
  return (
    <button
      type="button"
      data-nav
      tabIndex={-1}
      onClick={onOpen}
      title={describe(bar)}
      aria-label={describe(bar)}
      className={cn(
        'absolute z-1 flex h-7 cursor-pointer items-center gap-1 overflow-hidden rounded-[4px] border px-1.5 text-left text-[13px] font-medium whitespace-nowrap hover:brightness-95',
        kind.className,
        clippedStart && 'rounded-l-none border-l-0!',
        clippedEnd && 'rounded-r-none border-r-0!',
      )}
      style={{
        left: `calc(${left * 100}% + 1px)`,
        width: `calc(${width * 100}% - 2px)`,
        top: 5 + lane * LANE,
        backgroundImage: kind.hatch ? HATCH : undefined,
      }}
    >
      <span aria-hidden="true" className="shrink-0 text-xs">
        {kind.icon}
      </span>
      <span className="truncate">
        {bar.kind === 'overdue' && `Quá ${bar.stay?.overdueNights} đêm · `}
        {text}
      </span>
    </button>
  )
}

/** Vị trí theo cột ngày; `left` tính từ ô ngày chứa đầu thanh. */
function span(bar: Pick<Bar, 'from' | 'until'>, dates: string[]) {
  const at = (date: string) => dayjs(date).diff(dayjs(dates[0]), 'day') + 0.5
  const start = Math.max(0, at(bar.from))
  const end = Math.min(dates.length, at(bar.until))
  const cell = Math.floor(start)
  return { cell, left: start - cell, width: end - start, clippedStart: at(bar.from) < 0, clippedEnd: at(bar.until) > dates.length }
}

interface LineProps {
  header: ReactNode
  bars: Bar[]
  dates: string[]
  today: string
  style: CSSProperties
  onOpen: (bar: Bar) => void
  /** Có thì ô trống từ hôm nay bấm được. */
  pick?: { row: NightRow; free: number[]; selection: NightSelection | null; onSelect: (selection: NightSelection) => void }
  stopped?: boolean
}

function Line({ header, bars, dates, today, style, onOpen, pick, stopped }: LineProps) {
  const { placed, lanes } = inLanes(bars)
  const openNight = (date: string) =>
    date >= today && !stopped && pick !== undefined && (pick.free[dates.indexOf(date)] ?? 0) > 0 && !bars.some((bar) => covers(bar, date))
  const chosen = pick?.selection?.row.key === pick?.row.key ? pick?.selection : null
  return (
    <div role="row" className="grid" style={{ ...style, height: lanes * LANE + 6 }}>
      <div role="rowheader" className="sticky left-0 z-10 flex flex-col justify-center border-b border-line bg-white px-3 leading-tight">
        {header}
      </div>
      {dates.map((date, index) => {
        const weekday = dayjs(date).day()
        const vacant = !bars.some((bar) => covers(bar, date))
        const soldOut = vacant && !stopped && date >= today && pick !== undefined && (pick.free[index] ?? 0) <= 0
        return (
          <div
            key={date}
            role="gridcell"
            className={cn(
              'relative border-b border-line shadow-[inset_1px_0_0_var(--color-line)]',
              date === today ? 'bg-[#FFF8E8]' : weekday === 0 || weekday === 6 ? 'bg-[#FAF7F0]' : 'bg-white',
              date < today && vacant && 'bg-[#F7F5F0]',
            )}
            style={stopped ? { backgroundImage: HATCH } : undefined}
          >
            {placed
              .filter(({ bar }) => span(bar, dates).cell === index)
              .map(({ bar, lane }) => (
                <BarButton key={bar.key} bar={bar} lane={lane} dates={dates} onOpen={() => onOpen(bar)} />
              ))}
            {pick && openNight(date) && (
              <button
                type="button"
                data-nav
                tabIndex={-1}
                aria-pressed={chosen ? chosen.start <= date && date <= chosen.end : false}
                aria-label={`${pick.row.label}, ${formatStayDate(date)}: trống, ${chosen?.open && date >= chosen.start ? 'chọn làm đêm cuối' : 'chọn để tạo đơn'}`}
                onClick={() => pick.onSelect(pickNight(pick.selection, pick.row, date, openNight))}
                className="group absolute inset-0 cursor-pointer border-0 bg-transparent p-0 text-gold-ink outline-offset-[-2px]! hover:bg-gold-tint focus-visible:bg-gold-tint"
              >
                <PlusOutlined aria-hidden="true" className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </button>
            )}
            {soldOut && (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-muted" title="Phòng này trống nhưng hạng đã bán hết: đơn chưa xếp phòng đang cần nó">
                hết
              </span>
            )}
            {chosen?.start === date && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[5px] z-1 h-7 rounded-[4px] border-2 border-gold-ink bg-gold-tint/70"
                style={ghost(chosen, dates)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

function ghost(selection: NightSelection, dates: string[]): CSSProperties {
  const { left, width } = span({ from: selection.start, until: addDays(selection.end, 1) }, dates)
  return { left: `${left * 100}%`, width: `${width * 100}%` }
}

interface RoomCalendarProps {
  data: RoomCalendarData
  busy: boolean
  canCreate: boolean
  selection: NightSelection | null
  onSelect: (selection: NightSelection | null) => void
}

export function RoomCalendar({ data, busy, canCreate, selection, onSelect }: RoomCalendarProps) {
  const [opened, setOpened] = useState<{ bar: Bar; room?: CalendarRoomLine; type: CalendarTypeRows } | null>(null)
  const nav = useGridNav(() => onSelect(null))
  const { dates, today } = data
  const min = data.days <= 7 ? 84 : data.days <= 14 ? 62 : 46
  const style: CSSProperties = {
    gridTemplateColumns: `var(--name) repeat(${data.days}, minmax(${min}px, 1fr))`,
    minWidth: `calc(var(--name) + ${data.days * min}px)`,
  }
  const kinds = new Set<Kind>(data.roomTypes.flatMap((t) => [...barsOf(t.unassigned), ...t.rooms.flatMap((r) => barsOf(r.stays, r.blocks))]).map((b) => b.kind))

  return (
    <>
      <div
        {...nav}
        role="grid"
        aria-label="Lịch theo phòng. Dùng phím mũi tên để đi giữa các đơn và ô trống."
        className={cn(
          'max-h-[72dvh] overflow-auto rounded-[4px] border border-line bg-white text-sm transition-opacity [--name:104px] md:max-h-[calc(100dvh-250px)] md:min-h-90 md:[--name:148px]',
          busy && 'opacity-60',
        )}
        style={{ scrollPaddingLeft: 'var(--name)', scrollPaddingTop: 48 }}
      >
        <div role="row" className="sticky top-0 z-15 grid" style={style}>
          <DateHeader title="Phòng" dates={dates} today={today} />
        </div>
        {data.roomTypes.map((type) => (
          <div key={type.roomTypeId} role="rowgroup" aria-label={type.roomTypeName}>
            <div role="row" className="grid" style={style}>
              <div role="rowheader" className="sticky left-0 z-10 flex items-center border-b border-line bg-mist px-3 py-1.5 leading-tight font-semibold text-ink">
                {type.roomTypeName}
              </div>
              {type.free.map((free, i) => (
                <div
                  key={dates[i]}
                  role="gridcell"
                  className={cn('flex items-center justify-center border-b border-line bg-mist text-xs', free < 0 ? 'font-semibold text-danger' : 'text-muted')}
                >
                  {dates[i] >= today && (free < 0 ? `thiếu ${-free}` : free === 0 ? 'hết' : `còn ${free}`)}
                </div>
              ))}
            </div>
            {type.unassigned.length > 0 && (
              <Line
                header={
                  <>
                    <span className="font-semibold text-[#8A4F06] max-md:text-xs">Chưa xếp phòng</span>
                    <span className="text-xs text-muted max-md:hidden">{type.unassigned.length} đơn</span>
                  </>
                }
                bars={barsOf(type.unassigned)}
                dates={dates}
                today={today}
                style={style}
                onOpen={(bar) => setOpened({ bar, type })}
              />
            )}
            {type.rooms.map((room) => (
              <Line
                key={room.roomId}
                header={
                  <span className="flex items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">{room.number}</span>
                    <span className="truncate text-xs text-muted">{room.outOfService ? 'Ngừng phục vụ' : room.floorName}</span>
                  </span>
                }
                bars={barsOf(room.stays, room.blocks)}
                dates={dates}
                today={today}
                style={style}
                stopped={room.outOfService}
                onOpen={(bar) => setOpened({ bar, room, type })}
                pick={
                  canCreate
                    ? {
                        row: { key: `u${room.roomId}`, label: `Phòng ${room.number}`, roomTypeId: type.roomTypeId, unitId: room.roomId },
                        free: type.free,
                        selection,
                        onSelect,
                      }
                    : undefined
                }
              />
            ))}
          </div>
        ))}
      </div>

      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-xs text-muted" aria-label="Chú thích">
        {(Object.keys(KINDS) as Kind[])
          .filter((kind) => kinds.has(kind))
          .map((kind) => (
            <li key={kind} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn('inline-flex h-5 w-8 items-center justify-center rounded-[3px] border', KINDS[kind].className)}
                style={KINDS[kind].hatch ? { backgroundImage: HATCH } : undefined}
              >
                {KINDS[kind].icon}
              </span>
              {KINDS[kind].label}
            </li>
          ))}
        <li>Thanh đi từ giữa ngày nhận tới giữa ngày trả. “còn / hết” là số phòng còn bán của hạng đêm đó.</li>
      </ul>

      <BarModal opened={opened} onClose={() => setOpened(null)} />
    </>
  )
}

function BarModal({
  opened,
  onClose,
}: {
  opened: { bar: Bar; room?: CalendarRoomLine; type: CalendarTypeRows } | null
  onClose: () => void
}) {
  const navigate = useNavigate()
  const stay = opened?.bar.stay
  const block = opened?.bar.block
  const where = opened?.room ? `Phòng ${opened.room.number}` : 'Chưa xếp phòng'
  return (
    <Modal
      open={opened !== null}
      onCancel={onClose}
      destroyOnHidden
      width={440}
      title={stay ? stay.guestName : `${where} bị khoá`}
      footer={
        stay ? (
          <Button
            type="primary"
            onClick={() => {
              // Đóng trước: bấm Quay lại khi trang đơn còn đang tải thì hộp không nằm lại trên lịch
              onClose()
              void navigate(`/dat-phong/${stay.code}`)
            }}
          >
            Mở chi tiết đơn
          </Button>
        ) : (
          <Link to="/so-do-phong">Sửa hoặc gỡ khoá ở Sơ đồ phòng</Link>
        )
      }
    >
      {stay && (
        <dl className="m-0 grid grid-cols-[104px_1fr] gap-y-2 text-sm">
          <dt className="text-muted">Mã đơn</dt>
          <dd className="m-0">
            {stay.code}
            {stay.groupCode && ` · đoàn ${stay.groupCode}`}
          </dd>
          <dt className="text-muted">Phòng</dt>
          <dd className="m-0">
            {where} · {opened?.type.roomTypeName}
            {!opened?.room && stay.roomNumber && ` (trước ở phòng ${stay.roomNumber}, phòng đã xoá)`}
          </dd>
          <dt className="text-muted">Nhận phòng</dt>
          <dd className="m-0">{formatStayDate(stay.checkIn)}</dd>
          <dt className="text-muted">Trả phòng</dt>
          <dd className="m-0">
            {formatStayDate(stay.checkOut)} · {nightsBetween(stay.checkIn, stay.checkOut)} đêm
            {stay.overdueNights > 0 && <div className="font-semibold text-danger">Quá ngày trả {stay.overdueNights} đêm, khách chưa đi</div>}
          </dd>
          <dt className="text-muted">Số khách</dt>
          <dd className="m-0">{guestLabel(stay.adults, stay.children)}</dd>
          <dt className="text-muted">Trạng thái</dt>
          <dd className="m-0 flex flex-wrap gap-y-1" aria-label={STATUS_LABELS[stay.status].label}>
            <StatusTag status={stay.status} />
            <PaymentTag status={stay.paymentStatus} />
          </dd>
        </dl>
      )}
      {block && (
        <p className="m-0">
          <span className="inline-block first-letter:uppercase">{blockRange(block)}</span>. {block.reason}
        </p>
      )}
    </Modal>
  )
}
