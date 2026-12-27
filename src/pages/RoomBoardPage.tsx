import { ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Drawer, Empty, Segmented, Skeleton, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { setHousekeeping } from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useRoomBoard } from '@/api/queries'
import { CreateStayButton } from '@/components/calendar/CreateStayButton'
import { CheckInModal, type CheckInTarget } from '@/components/CheckInModal'
import type { ConfirmPaymentTarget } from '@/components/ConfirmPaymentModal'
import { ArrivalAction, DepartureAction } from '@/components/DeskActions'
import type { CheckOutTarget } from '@/components/CheckOutModal'
import { useCheckOut } from '@/hooks/useCheckOut'
import { useConfirmPayment } from '@/hooks/useConfirmPayment'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { RoomBlocks } from '@/components/RoomBlocks'
import { PaymentTag, StatusTag } from '@/components/Tags'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Housekeeping } from '@/types/homestay'
import type { BoardArrival, BoardRoomType, BoardUnit, RoomBoard } from '@/types/reservation'
import { cn } from '@/utils/cn'
import { formatVND } from '@/utils/money'
import { blockRange } from '@/utils/roomBlocks'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { earlyNights } from '@/utils/reservationRules'
import { formatDate, formatDateTime, formatStayDate, guestLabel } from '@/utils/stay'

type Filter = 'all' | 'occupied' | 'vacant' | 'dirty' | 'departing'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'occupied', label: 'Đang có khách' },
  { value: 'vacant', label: 'Trống' },
  { value: 'dirty', label: 'Cần dọn' },
  { value: 'departing', label: 'Đi hôm nay' },
]

function matches(u: BoardUnit, filter: Filter): boolean {
  switch (filter) {
    case 'occupied':
      return u.state === 'occupied'
    case 'vacant':
      return u.state === 'vacant'
    case 'dirty':
      return u.unit.housekeeping !== 'clean' && u.state !== 'occupied'
    case 'departing':
      return Boolean(u.stay?.departingToday || u.stay?.overdue)
    default:
      return true
  }
}

function summary(board: RoomBoard) {
  const occupied = board.units.filter((u) => u.state === 'occupied')
  const vacant = board.units.filter((u) => u.state === 'vacant')
  return {
    total: board.units.length,
    occupied: occupied.length,
    vacantClean: vacant.filter((u) => u.unit.housekeeping === 'clean').length,
    vacantDirty: vacant.filter((u) => u.unit.housekeeping !== 'clean').length,
    outOfService: board.units.filter((u) => u.state === 'out_of_service').length,
    blocked: board.units.filter((u) => u.state === 'blocked').length,
    availableTonight: board.roomTypes.reduce((n, t) => n + t.availableTonight, 0),
    departing: occupied.filter((u) => u.stay?.departingToday || u.stay?.overdue).length,
    overdue: occupied.filter((u) => u.stay?.overdue).length,
    arrivals: board.arrivals.length,
  }
}

/** Ô một phòng trên sơ đồ. Màu nền theo trạng thái; chữ luôn ở màu mực đủ tương phản. */
function UnitTile({ item, onOpen }: { item: BoardUnit; onOpen: () => void }) {
  const { unit, stay, state } = item
  const dirty = state === 'vacant' && unit.housekeeping !== 'clean'
  const off = state === 'out_of_service' || state === 'blocked'
  // Khoá đêm nay, hoặc khoá sắp tới để lễ tân biết phòng chỉ trống tới hôm đó
  const block = item.blocks[0]
  let line1 = 'Trống'
  let line2 = HOUSEKEEPING_LABELS[unit.housekeeping]
  if (state === 'occupied' && stay) {
    line1 = stay.guestName
    line2 = stay.overdue
      ? stay.overdueNights > 0
        ? `Quá ngày trả ${stay.overdueNights} đêm`
        : `Quá giờ trả · ${formatDate(stay.checkOut)}`
      : stay.departingToday
        ? 'Trả phòng hôm nay'
        : `Đến ${formatDate(stay.checkOut).slice(0, 5)}`
  } else if (state === 'out_of_service') {
    line1 = 'Ngừng phục vụ'
    line2 = unit.note ?? 'Bảo trì'
  } else if (state === 'blocked' && block) {
    line1 = `Khoá ${formatDate(block.startDate).slice(0, 5)} – ${formatDate(block.endDate).slice(0, 5)}`
    line2 = block.reason
  }
  const upcoming = block && !off ? `Khoá từ đêm ${formatDate(block.startDate).slice(0, 5)}` : null

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={[`Phòng ${unit.number}: ${line1}, ${line2}`, upcoming].filter(Boolean).join(', ')}
      className={cn(
        'group flex min-h-[104px] cursor-pointer flex-col items-start gap-1 rounded-[4px] border px-3.5 py-3 text-left transition-colors',
        state === 'occupied' && 'border-[#C9D9D2] bg-forest-tint hover:border-forest',
        state === 'vacant' && !dirty && 'border-line bg-white hover:border-gold',
        dirty && 'border-[#E7CFA3] bg-gold-tint hover:border-gold',
        off && 'border-line bg-mist text-muted hover:border-muted',
        stay?.overdue && 'border-danger! bg-[#FBEAE7]',
      )}
      style={
        off
          ? { backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 7px, rgba(100,106,102,0.12) 7px 8px)' }
          : undefined
      }
    >
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="font-serif text-[26px] leading-none font-semibold text-ink">{unit.number}</span>
        {stay?.departingToday && !stay.overdue && <span className="text-xs font-semibold text-[#6E4C17]">Đi hôm nay</span>}
        {stay?.overdue && <span className="text-xs font-semibold text-danger">Trả muộn</span>}
      </span>
      <span className={cn('w-full text-sm font-semibold', state !== 'blocked' && 'truncate', state === 'occupied' ? 'text-ink' : 'text-body')}>
        {line1}
      </span>
      <span className={cn('w-full truncate text-xs', dirty ? 'font-semibold text-warning' : stay?.overdue ? 'text-danger' : off ? 'text-body' : 'text-muted')}>
        {line2}
      </span>
      {upcoming && <span className="text-xs text-body">{upcoming}</span>}
    </button>
  )
}

/** Ghi chú của một khách chưa nhận phòng: trễ hẹn, chờ thanh toán, còn thiếu bao nhiêu. */
function ArrivalNotes({ arrival: a }: { arrival: BoardArrival }) {
  return (
    <>
      {a.late && <div className="text-xs font-semibold text-danger">Trễ hẹn từ {formatDate(a.checkIn).slice(0, 5)}</div>}
      <div className="mt-1 flex flex-wrap gap-y-1">
        {a.status === 'pending_payment' && <StatusTag status={a.status} />}
        {(a.status !== 'pending_payment' || a.netPaid > 0) && <PaymentTag status={a.paymentStatus} net={a.netPaid} total={a.total} />}
      </div>
    </>
  )
}

function UnitDrawer({
  item,
  board,
  onClose,
  onCheckIn,
  onMove,
  onConfirmPayment,
  onCheckOut,
}: {
  item: BoardUnit | null
  board: RoomBoard
  onClose: () => void
  onCheckIn: (arrival: BoardArrival) => void
  onMove: (target: CheckInTarget) => void
  onConfirmPayment: (target: ConfirmPaymentTarget) => void
  onCheckOut: (target: CheckOutTarget) => void
}) {
  const navigate = useNavigate()
  const can = useCan()
  const housekeeping = useSaveMutation({
    mutationFn: (vars: { id: string; value: Housekeeping }) => setHousekeeping(vars.id, vars.value),
    invalidate: [keys.board, keys.units],
    success: 'Đã cập nhật tình trạng phòng.',
  })
  if (!item) return <Drawer open={false} onClose={onClose} />

  const { unit, stay } = item
  const waiting = board.arrivals.filter((a) => a.roomId === unit.roomId)
  const sellable = (board.roomTypes.find((t) => t.roomId === unit.roomId)?.availableTonight ?? 0) > 0
  const early = stay ? earlyNights({ status: 'checked_in', checkIn: stay.checkIn, checkOut: stay.checkOut }, board.date) : 0

  return (
    <Drawer
      open
      onClose={onClose}
      size={420}
      title={
        <span className="flex items-baseline gap-3">
          <span className="font-serif text-2xl">Phòng {unit.number}</span>
          <span className="text-sm font-normal text-muted">
            {unit.floorName} · {item.roomName}
          </span>
        </span>
      }
    >
      {stay ? (
        <section className="mb-6">
          <h3 className="mt-0 mb-3 text-[15px] font-semibold text-ink">Khách đang ở</h3>
          <Link to={`/dat-phong/${stay.code}`} className="text-base font-semibold">
            {stay.guestName}
          </Link>
          <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Mã đặt phòng</dt>
            <dd className="m-0">{stay.code}</dd>
            <dt className="text-muted">Số khách</dt>
            <dd className="m-0">{guestLabel(stay.adults, stay.children)}</dd>
            <dt className="text-muted">Điện thoại</dt>
            <dd className="m-0">
              <a href={`tel:${stay.phone}`}>{stay.phone}</a>
            </dd>
            <dt className="text-muted">Nhận phòng</dt>
            <dd className="m-0">{stay.checkedInAt ? formatDateTime(stay.checkedInAt) : formatStayDate(stay.checkIn)}</dd>
            <dt className="text-muted">Trả phòng</dt>
            <dd className={cn('m-0', stay.overdue && 'font-semibold text-danger')}>
              {formatStayDate(stay.checkOut)}, trước {board.checkOutTime}
              {stay.overdue && (stay.overdueNights > 0 ? ` · quá ${stay.overdueNights} đêm` : ' · đã quá giờ')}
            </dd>
            <dt className="text-muted">Thanh toán</dt>
            <dd className="m-0">
              <PaymentTag status={stay.paymentStatus} net={stay.netPaid} total={stay.total} />
              {stay.paymentStatus === 'unpaid' && stay.netPaid <= 0 && (
                <span className="lining-nums tabular-nums">cần thu {formatVND(stay.total)}</span>
              )}
            </dd>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {early > 0 && (
              // Về sớm: phải chọn cách tính phần chưa ở ở chi tiết đơn trước khi trả phòng
              <Button onClick={() => navigate(`/dat-phong/${stay.code}?tra-som=1`)}>Trả phòng sớm {early} đêm</Button>
            )}
            {(early === 0 || stay.paymentStatus === 'unpaid') && (
              <DepartureAction
                stay={stay}
                size="middle"
                onCollect={() => onConfirmPayment({ code: stay.code, guestName: stay.guestName })}
                onCheckOut={() => onCheckOut({ code: stay.code, guestName: stay.guestName, checkOut: stay.checkOut, roomNumber: unit.number })}
              />
            )}
            <Button
              onClick={() =>
                onMove({ code: stay.code, roomId: unit.roomId, roomName: item.roomName, guestName: stay.guestName, checkOut: stay.checkOut, currentUnitId: unit.id })
              }
            >
              Đổi phòng
            </Button>
          </div>
        </section>
      ) : item.state === 'out_of_service' ? (
        <Alert
          className="mb-6"
          type="warning"
          showIcon
          title="Phòng đang ngừng phục vụ"
          description={
            <>
              {unit.note ?? 'Không tính vào số phòng bán.'} Mở lại ở{' '}
              <Link to="/hang-phong">Hạng phòng &amp; số phòng</Link>.
            </>
          }
        />
      ) : item.state === 'blocked' ? (
        <Alert
          className="mb-6"
          type="warning"
          showIcon
          title={`Phòng đang bị khoá ${blockRange(item.blocks[0])}`}
          description={`${item.blocks[0].reason}. Không bán và không xếp khách tới khi hết khoá hoặc gỡ khoá.`}
        />
      ) : (
        <section className="mb-6">
          <h3 className="mt-0 mb-3 text-[15px] font-semibold text-ink">Khách chờ nhận phòng · {item.roomName}</h3>
          {waiting.length === 0 ? (
            <p className="m-0 text-sm text-muted">Không có khách nào của hạng này đang chờ nhận phòng.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
              {waiting.map((a) => (
                <li key={a.code} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{a.guestName}</div>
                    <div className="text-xs text-muted">
                      {a.code} · đến {a.arrivalTime || 'chưa rõ giờ'}
                    </div>
                    <ArrivalNotes arrival={a} />
                  </div>
                  <ArrivalAction
                    arrival={a}
                    onCheckIn={() => onCheckIn(a)}
                    onCollect={() => onConfirmPayment({ code: a.code, guestName: a.guestName })}
                  />
                </li>
              ))}
            </ul>
          )}
          {can('reservation:create') && (
            <div className="mt-4">
              {sellable ? (
                <CreateStayButton stay={{ start: board.date, end: board.date, roomTypeId: unit.roomId, unitId: unit.id }}>Tạo đơn cho phòng này</CreateStayButton>
              ) : (
                <p className="m-0 text-sm text-muted">Hạng này đã bán hết đêm nay, phòng trống đang dành cho khách chờ nhận nên không tạo thêm đơn được.</p>
              )}
            </div>
          )}
        </section>
      )}

      <RoomBlocks key={unit.id} item={item} />

      {item.state !== 'occupied' && (
        <section>
          <h3 className="mt-0 mb-3 text-[15px] font-semibold text-ink">Dọn phòng</h3>
          <Segmented<Housekeeping>
            value={unit.housekeeping}
            disabled={housekeeping.isPending}
            onChange={(value) => housekeeping.mutate({ id: unit.id, value })}
            options={(Object.keys(HOUSEKEEPING_LABELS) as Housekeeping[]).map((value) => ({
              value,
              label: HOUSEKEEPING_LABELS[value],
            }))}
          />
        </section>
      )}
    </Drawer>
  )
}

function Kpi({ label, value, of, note, tone }: { label: string; value: number; of?: number; note: string; tone?: 'danger' | 'warning' }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      <span className="text-sm text-muted">{label}</span>
      <span
        className={cn(
          'text-[26px] leading-tight font-semibold text-ink',
          tone === 'danger' && value > 0 && 'text-danger',
          tone === 'warning' && value > 0 && 'text-warning',
        )}
      >
        {value}
        {of !== undefined && <span className="text-base font-normal text-muted"> / {of}</span>}
      </span>
      <span className="text-xs text-muted">{note}</span>
    </div>
  )
}

export default function RoomBoardPage() {
  useDocumentTitle('Sơ đồ phòng')
  const board = useRoomBoard()
  const confirmPayment = useConfirmPayment()
  const checkOut = useCheckOut({ onDone: () => setOpenId(null) })
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [checkIn, setCheckIn] = useState<CheckInTarget | null>(null)
  const [move, setMove] = useState<CheckInTarget | null>(null)

  if (board.isError) {
    return (
      <>
        <PageHeader title="Sơ đồ phòng" />
        <QueryError error={board.error} onRetry={() => board.refetch()} />
      </>
    )
  }
  if (!board.data) {
    return (
      <>
        <PageHeader title="Sơ đồ phòng" />
        <Skeleton active paragraph={{ rows: 10 }} />
      </>
    )
  }

  const data = board.data
  const s = summary(data)
  // Máy chủ đã sắp tầng theo thứ tự (level) rồi tên; gồm cả tầng chưa có phòng.
  const floors = data.floors
  const openItem = data.units.find((u) => u.unit.id === openId) ?? null
  const departing = data.units.filter((u) => u.stay?.departingToday || u.stay?.overdue)

  const finding = [
    `${s.vacantClean} phòng sạch sẵn sàng`,
    s.arrivals ? `${s.arrivals} khách chưa nhận phòng` : 'không còn khách chờ nhận phòng',
    s.vacantDirty ? `${s.vacantDirty} phòng cần dọn` : null,
    data.arrivals.some((a) => a.late) ? `${data.arrivals.filter((a) => a.late).length} khách trễ hẹn` : null,
    s.overdue ? `${s.overdue} phòng quá giờ trả (${data.checkOutTime})` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const typeColumns: ColumnsType<BoardRoomType> = [
    { title: 'Hạng phòng', dataIndex: 'roomName', key: 'name', render: (name: string) => <span className="font-medium text-ink">{name}</span> },
    {
      title: <Tooltip title="Không gồm phòng ngừng phục vụ và phòng bị khoá đêm nay">Số phòng</Tooltip>,
      dataIndex: 'totalUnits',
      key: 'total',
      align: 'right',
    },
    { title: 'Đang có khách', dataIndex: 'inHouse', key: 'inHouse', align: 'right' },
    { title: 'Trống ngay', dataIndex: 'vacantNow', key: 'vacant', align: 'right' },
    {
      title: <Tooltip title="Số phòng còn bán được cho đêm nay, đã trừ đặt phòng giữ chỗ">Còn bán tối nay</Tooltip>,
      dataIndex: 'availableTonight',
      key: 'tonight',
      align: 'right',
      render: (n: number) => <span className={cn('font-semibold', n === 0 ? 'text-danger' : 'text-ink')}>{n === 0 ? 'Hết phòng' : n}</span>,
    },
    { title: 'Khách chờ nhận', dataIndex: 'arrivalsPending', key: 'arrivals', align: 'right', render: (n: number) => (n ? n : <span className="text-muted">0</span>) },
  ]

  return (
    <>
      <PageHeader
        title="Sơ đồ phòng"
        subtitle={<span className="text-[15px] text-body">{formatStayDate(data.date)} — {finding}</span>}
        extra={
          <Button icon={<ReloadOutlined />} loading={board.isFetching} onClick={() => board.refetch()}>
            Cập nhật
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 overflow-hidden rounded-[4px] border border-line bg-white sm:grid-cols-3 xl:grid-cols-5 [&>*]:outline [&>*]:outline-1 [&>*]:outline-line">
        <Kpi label="Đang có khách" value={s.occupied} of={s.total} note={`${Math.round((s.occupied / Math.max(1, s.total)) * 100)}% số phòng`} />
        <Kpi label="Trống ngay" value={s.vacantClean + s.vacantDirty} note={`${s.vacantClean} đã dọn · ${s.vacantDirty} cần dọn`} />
        <Kpi label="Còn bán tối nay" value={s.availableTonight} note="Đã trừ đặt phòng giữ chỗ" />
        <Kpi label="Khách đến chưa nhận" value={s.arrivals} note={`Nhận phòng từ ${data.checkInTime}`} tone="warning" />
        <Kpi label="Khách đi hôm nay" value={s.departing} note={s.overdue ? `${s.overdue} quá giờ ${data.checkOutTime}` : `Trả phòng trước ${data.checkOutTime}`} tone={s.overdue ? 'danger' : undefined} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Phòng theo tầng">
            <div className="-mx-1 mb-5 overflow-x-auto px-1">
              <Segmented<Filter> value={filter} onChange={setFilter} options={FILTERS} aria-label="Lọc phòng" />
            </div>
            <div className="flex flex-col gap-5">
              {floors.length === 0 && (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có tầng nào">
                  <Link to="/hang-phong">Thêm tầng và số phòng</Link>
                </Empty>
              )}
              {floors.map((floor) => {
                const units = data.units.filter((u) => u.unit.floorId === floor.id)
                const visible = units.filter((u) => matches(u, filter))
                const names = [...new Set(units.map((u) => u.roomName))].join(', ')
                return (
                  <section key={floor.id} aria-label={floor.name}>
                    <h3 className="mt-0 mb-2 text-sm font-semibold text-ink">
                      {floor.name} {names && <span className="font-normal text-muted">· {names}</span>}
                    </h3>
                    {units.length === 0 ? (
                      <p className="m-0 text-sm text-muted">
                        Tầng chưa có phòng. <Link to="/hang-phong">Thêm số phòng</Link>
                      </p>
                    ) : visible.length === 0 ? (
                      <p className="m-0 text-sm text-muted">Không có phòng phù hợp bộ lọc.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                        {visible.map((item) => (
                          <UnitTile key={item.unit.id} item={item} onOpen={() => setOpenId(item.unit.id)} />
                        ))}
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
            <ul className="m-0 mt-5 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-xs text-muted">
              <li className="flex items-center gap-2"><span className="size-3 rounded-[2px] border border-[#C9D9D2] bg-forest-tint" /> Đang có khách</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded-[2px] border border-line bg-white" /> Trống, đã dọn</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded-[2px] border border-[#E7CFA3] bg-gold-tint" /> Trống, cần dọn</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded-[2px] border border-danger bg-[#FBEAE7]" /> Quá giờ trả phòng</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded-[2px] border border-line bg-mist" /> Ngừng phục vụ hoặc đang khoá</li>
            </ul>
          </Card>

          <Card title="Theo hạng phòng" styles={{ body: { padding: 0 } }} extra={<Link to="/hang-phong">Quản lý hạng phòng</Link>}>
            <Table<BoardRoomType>
              rowKey="roomId"
              size="middle"
              columns={typeColumns}
              dataSource={data.roomTypes}
              pagination={false}
              scroll={{ x: 'max-content' }}
              summary={(rows) => (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0}><b>Tổng</b></Table.Summary.Cell>
                  {(['totalUnits', 'inHouse', 'vacantNow', 'availableTonight', 'arrivalsPending'] as const).map((key, i) => (
                    <Table.Summary.Cell key={key} index={i + 1} align="right">
                      <b>{rows.reduce((n, r) => n + r[key], 0)}</b>
                    </Table.Summary.Cell>
                  ))}
                </Table.Summary.Row>
              )}
            />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {data.unassigned.length > 0 && (
            <Alert
              type="warning"
              showIcon
              title={`${data.unassigned.length} khách đang ở chưa gán số phòng`}
              description={
                <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                  {data.unassigned.map((a) => (
                    <li key={a.code} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <Link to={`/dat-phong/${a.code}`}>{a.guestName}</Link> · {a.roomName}
                      </span>
                      <Button size="small" onClick={() => setMove({ code: a.code, roomId: a.roomId, roomName: a.roomName, guestName: a.guestName, checkOut: a.checkOut })}>
                        Gán phòng
                      </Button>
                    </li>
                  ))}
                </ul>
              }
            />
          )}
          <Card title={`Khách đến chưa nhận phòng (${data.arrivals.length})`} styles={{ body: { padding: '4px 20px 12px' } }}>
            {data.arrivals.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Đã nhận phòng cho tất cả khách đến" />
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                {data.arrivals.map((a) => {
                  const type = data.roomTypes.find((t) => t.roomId === a.roomId)
                  return (
                    <li key={a.code} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link to={`/dat-phong/${a.code}`} className="block truncate font-medium">
                          {a.guestName}
                        </Link>
                        <div className="text-xs text-muted">
                          {a.roomName} · {a.nights} đêm · đến {a.arrivalTime || 'chưa rõ giờ'}
                        </div>
                        <ArrivalNotes arrival={a} />
                      </div>
                      <ArrivalAction
                        arrival={a}
                        blocked={!type || type.vacantNow === 0 ? 'Hạng này chưa có phòng trống' : undefined}
                        onCheckIn={() => setCheckIn({ code: a.code, roomId: a.roomId, roomName: a.roomName, guestName: a.guestName, checkOut: a.checkOut })}
                        onCollect={() => confirmPayment.open({ code: a.code, guestName: a.guestName })}
                      />
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card title={`Khách đi hôm nay (${departing.length})`} styles={{ body: { padding: '4px 20px 12px' } }}>
            {departing.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không còn khách nào cần trả phòng" />
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                {departing.map(({ unit, stay }) =>
                  stay ? (
                    <li key={unit.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-ink">
                          <span className="font-serif">{unit.number}</span> · {stay.guestName}
                        </span>
                        <div className={cn('text-xs', stay.overdue ? 'font-semibold text-danger' : 'text-muted')}>
                          {stay.overdueNights > 0
                            ? `Quá ngày trả ${stay.overdueNights} đêm`
                            : stay.overdue
                              ? `Quá giờ trả phòng (${data.checkOutTime})`
                              : `Trả trước ${data.checkOutTime}`}
                          {stay.paymentStatus === 'unpaid' && ` · còn thiếu ${formatVND(Math.max(0, stay.total - stay.netPaid))}`}
                        </div>
                      </div>
                      <DepartureAction
                        stay={stay}
                        onCollect={() => confirmPayment.open({ code: stay.code, guestName: stay.guestName })}
                        onCheckOut={() =>
                          checkOut.open({ code: stay.code, guestName: stay.guestName, checkOut: stay.checkOut, roomNumber: unit.number })
                        }
                      />
                    </li>
                  ) : null,
                )}
              </ul>
            )}
          </Card>

          {s.blocked > 0 && (
            <p className="m-0 text-sm text-muted">
              <Tag className="mr-1">{s.blocked}</Tag> phòng bị khoá đêm nay, không tính vào số phòng bán đêm nay.
            </p>
          )}
          {s.outOfService > 0 && (
            <p className="m-0 text-sm text-muted">
              <Tag className="mr-1">{s.outOfService}</Tag> phòng ngừng phục vụ, không tính vào số phòng bán.
            </p>
          )}
        </div>
      </div>

      <UnitDrawer
        item={openItem}
        board={data}
        onClose={() => setOpenId(null)}
        onCheckIn={(a) =>
          setCheckIn({ code: a.code, roomId: a.roomId, roomName: a.roomName, guestName: a.guestName, checkOut: a.checkOut, preferredUnitId: openItem?.unit.id })
        }
        onMove={setMove}
        onConfirmPayment={confirmPayment.open}
        onCheckOut={checkOut.open}
      />
      {confirmPayment.modal}
      {checkOut.modal}
      <CheckInModal target={checkIn} mode="check_in" onClose={() => setCheckIn(null)} />
      <CheckInModal target={move} mode="move" onClose={() => setMove(null)} />
    </>
  )
}
