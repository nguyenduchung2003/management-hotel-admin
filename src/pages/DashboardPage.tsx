import { LoginOutlined, LogoutOutlined, RightOutlined } from '@ant-design/icons'
import { Button, Card, Empty, Progress, Skeleton, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useReservationList, useRoomBoard, useStats } from '@/api/queries'
import { useSourceLabel } from '@/api/lookups'
import { useAppDispatch } from '@/app/hooks'
import { resetFilters, setFilters } from '@/app/slices/reservationFiltersSlice'
import { PageHeader } from '@/components/PageHeader'
import { CheckInModal, type CheckInTarget } from '@/components/CheckInModal'
import { ArrivalAction, DepartureAction } from '@/components/DeskActions'
import { useCheckOut } from '@/hooks/useCheckOut'
import { useConfirmPayment } from '@/hooks/useConfirmPayment'
import { QueryError } from '@/components/QueryError'
import { PaymentTag, StatusTag } from '@/components/Tags'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Reservation, ReservationStatus } from '@/types/reservation'
import { formatCompactVND, formatVND } from '@/utils/money'
import { overdueNights } from '@/utils/reservationRules'
import { NO_NESTED_ROWS, STATUS_LABELS, STATUS_ORDER } from '@/utils/reservationLabels'
import { formatDate, formatDateTime, formatStayDate, guestLabel, todayISO } from '@/utils/stay'

const BAR_COLOR: Record<ReservationStatus, string> = {
  pending_payment: '#D98A1F',
  confirmed: '#2F6F8F',
  checked_in: '#2E7D5B',
  checked_out: '#9AA0A6',
  cancelled: '#C0392B',
  no_show: '#E4572E',
}

/** Một ô số liệu trong dải KPI: nhãn, con số lớn, một dòng ghi chú/liên kết. Không icon, không thẻ riêng. */
function Kpi(props: { title: string; value: ReactNode; footer?: ReactNode; loading: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-5 py-4">
      <span className="text-sm text-muted">{props.title}</span>
      {props.loading ? (
        <Skeleton.Input active size="small" className="w-16!" />
      ) : (
        <span className="text-[26px] leading-tight font-semibold text-ink">{props.value}</span>
      )}
      <div className="min-h-5 text-xs">{props.footer}</div>
    </div>
  )
}

type Kind = 'arrival' | 'departure'

/** Dòng nhắc dưới tên khách: tới muộn từ hôm trước / ở quá ngày trả. */
function lateNote(r: Reservation, kind: Kind, today: string): string | null {
  if (kind === 'arrival') return r.checkIn < today && r.status !== 'checked_in' ? `Trễ hẹn từ ${formatDate(r.checkIn).slice(0, 5)}` : null
  const nights = overdueNights(r, today)
  return nights > 0 ? `Quá ngày trả ${nights} đêm` : null
}

function TodayCard(props: { title: string; kind: Kind; date: string }) {
  const [checkIn, setCheckIn] = useState<CheckInTarget | null>(null)
  const confirmPayment = useConfirmPayment()
  const checkOut = useCheckOut()
  const query = useReservationList({
    page: 1,
    pageSize: 50,
    queue: props.kind === 'arrival' ? 'arrivals' : 'departures',
    sortField: 'checkIn',
    sortOrder: 'asc',
  })
  const rows = query.data?.items ?? []

  function action(r: Reservation) {
    const guest = { code: r.code, guestName: r.guest.fullName }
    const collect = () => confirmPayment.open(guest)
    if (props.kind === 'arrival' && (r.status === 'pending_payment' || r.status === 'confirmed')) {
      return (
        <ArrivalAction arrival={r} onCollect={collect} onCheckIn={() => setCheckIn({ ...guest, roomId: r.roomId, roomName: r.roomName, checkOut: r.checkOut })} />
      )
    }
    if (props.kind === 'departure' && r.status === 'checked_in') {
      return (
        <DepartureAction
          stay={r}
          onCollect={collect}
          onCheckOut={() => checkOut.open({ ...guest, checkOut: r.checkOut, roomNumber: r.roomNumber })}
        />
      )
    }
    return <span className="text-xs text-muted">{STATUS_LABELS[r.status].label}</span>
  }

  const columns: ColumnsType<Reservation> = [
    {
      title: 'Khách',
      key: 'guest',
      render: (_, r) => (
        <div className="min-w-0">
          <Link to={`/dat-phong/${r.code}`} className="font-medium">
            {r.guest.fullName}
          </Link>
          <div className="text-xs text-muted">
            {r.code} · {guestLabel(r.adults, r.children)}
          </div>
          {lateNote(r, props.kind, props.date) && (
            <div className="text-xs font-semibold text-danger">{lateNote(r, props.kind, props.date)}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Phòng',
      key: 'room',
      responsive: ['md'],
      render: (_, r) => (
        <span>
          {r.roomNumber && <b className="mr-1 font-serif">{r.roomNumber}</b>}
          {r.roomName}
        </span>
      ),
    },
    {
      title: 'Thanh toán',
      key: 'payment',
      responsive: ['lg'],
      render: (_, r) => <PaymentTag status={r.paymentStatus} net={r.netPaid} total={r.quote.total} />,
    },
    { title: '', key: 'action', align: 'right', render: (_, r) => action(r) },
  ]

  return (
    <Card
      className="min-w-0"
      title={
        <span className="flex items-center gap-2">
          {props.kind === 'arrival' ? <LoginOutlined /> : <LogoutOutlined />}
          {props.title}
          {query.data && <span className="text-sm font-normal text-muted">({query.data.total})</span>}
        </span>
      }
      styles={{ body: { padding: 0 } }}
    >
      {query.isError ? (
        <div className="p-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <Table<Reservation>
          rowKey="code"
          childrenColumnName={NO_NESTED_ROWS}
          size="middle"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          pagination={false}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có khách" /> }}
        />
      )}
      <CheckInModal target={checkIn} mode="check_in" onClose={() => setCheckIn(null)} />
      {confirmPayment.modal}
      {checkOut.modal}
      {query.data && query.data.total > rows.length && (
        <p className="m-0 border-t border-line px-5 py-2.5 text-xs text-muted">
          Đang hiện {rows.length}/{query.data.total} khách. Xem đủ ở trang Đặt phòng.
        </p>
      )}
    </Card>
  )
}

/** Dải tóm tắt phòng trống theo hạng — nối sang sơ đồ phòng. */
function BoardStrip() {
  const board = useRoomBoard()
  if (!board.data) return null
  const { roomTypes, checkInTime, checkOutTime } = board.data
  return (
    <Card
      className="mb-5"
      title="Phòng trống theo hạng"
      extra={<Link to="/so-do-phong">Mở sơ đồ phòng</Link>}
      styles={{ body: { padding: 0 } }}
    >
      <ul className="m-0 grid list-none grid-cols-1 divide-y divide-line p-0 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
        {roomTypes.map((t) => (
          <li key={t.roomId} className="flex flex-col gap-1 px-5 py-4">
            <span className="truncate text-sm font-semibold text-ink">{t.roomName}</span>
            <span className="text-sm text-body">
              <b className={t.vacantNow === 0 ? 'text-danger' : 'text-ink'}>{t.vacantNow}</b> trống ngay ·{' '}
              <b className="text-ink">{t.inHouse}</b> có khách
            </span>
            <span className="text-xs text-muted">
              Còn bán tối nay: {t.availableTonight === 0 ? 'hết phòng' : `${t.availableTonight}/${t.totalUnits}`}
              {t.arrivalsPending > 0 && ` · ${t.arrivalsPending} khách chờ nhận`}
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 border-t border-line px-5 py-2.5 text-xs text-muted">
        Nhận phòng từ {checkInTime} · Trả phòng trước {checkOutTime} — đổi trong Cài đặt homestay.
      </p>
    </Card>
  )
}

export default function DashboardPage() {
  useDocumentTitle('Tổng quan')
  const sourceLabel = useSourceLabel()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const stats = useStats()
  const recent = useReservationList({
    page: 1,
    pageSize: 6,
    dateField: 'checkIn',
    sortField: 'createdAt',
    sortOrder: 'desc',
  })
  const today = stats.data?.date ?? todayISO()
  const data = stats.data
  const occupancy = data && data.totalUnits > 0 ? Math.round((data.occupiedUnits / data.totalUnits) * 100) : 0

  function openList(filters: Parameters<typeof setFilters>[0]) {
    dispatch(resetFilters())
    dispatch(setFilters(filters))
    navigate('/dat-phong')
  }

  const link = (label: string, filters: Parameters<typeof setFilters>[0]) => (
    <Button type="link" size="small" className="p-0!" onClick={() => openList(filters)}>
      {label} <RightOutlined />
    </Button>
  )

  const recentColumns: ColumnsType<Reservation> = [
    {
      title: 'Mã',
      dataIndex: 'code',
      render: (code: string) => <Link to={`/dat-phong/${code}`}>{code}</Link>,
    },
    {
      title: 'Khách',
      key: 'guest',
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.guest.fullName}</div>
          <div className="text-xs text-muted">{r.roomName}</div>
        </div>
      ),
    },
    {
      title: 'Lưu trú',
      key: 'stay',
      responsive: ['md'],
      render: (_, r) => (
        <span className="text-xs">
          {formatStayDate(r.checkIn)} · {r.nights} đêm
        </span>
      ),
    },
    {
      title: 'Nguồn',
      dataIndex: 'source',
      responsive: ['lg'],
      render: (_: unknown, r: Reservation) => sourceLabel(r),
    },
    { title: 'Tổng tiền', key: 'total', align: 'right', render: (_, r) => formatVND(r.quote.total) },
    { title: 'Trạng thái', key: 'status', render: (_, r) => <StatusTag status={r.status} /> },
    {
      title: 'Tạo lúc',
      dataIndex: 'createdAt',
      responsive: ['xl'],
      render: (at: string) => <span className="text-xs text-muted">{formatDateTime(at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Tổng quan"
        subtitle={`Hôm nay, ${formatStayDate(today)}`}
        extra={
          <Button onClick={() => stats.refetch()} loading={stats.isFetching && !stats.isPending}>
            Làm mới
          </Button>
        }
      />

      {stats.isError && (
        <div className="mb-4">
          <QueryError error={stats.error} onRetry={() => stats.refetch()} />
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 overflow-hidden rounded-[4px] border border-line bg-white sm:grid-cols-3 xl:grid-cols-6 [&>*]:outline [&>*]:outline-1 [&>*]:outline-line">
        <Kpi
          title="Khách đến hôm nay"
          value={data?.arrivalsToday ?? 0}
          loading={stats.isPending}
          footer={
            <>
              {link('Xem danh sách', { queue: 'arrivals' })}
              {data && data.lateArrivals > 0 && <div className="font-semibold text-danger">{data.lateArrivals} khách trễ hẹn</div>}
            </>
          }
        />
        <Kpi
          title="Khách đi hôm nay"
          value={data?.departuresToday ?? 0}
          loading={stats.isPending}
          footer={
            <>
              {link('Xem danh sách', { queue: 'departures' })}
              {data && data.overdueDepartures > 0 && <div className="font-semibold text-danger">{data.overdueDepartures} khách quá ngày trả</div>}
            </>
          }
        />
        <Kpi
          title="Đang lưu trú"
          value={data?.inHouse ?? 0}
          loading={stats.isPending}
          footer={<Link to="/so-do-phong">Xem sơ đồ phòng <RightOutlined /></Link>}
        />
        <Kpi
          title="Chờ thanh toán"
          value={<span className={data?.pendingPayment ? 'text-warning' : undefined}>{data?.pendingPayment ?? 0}</span>}
          loading={stats.isPending}
          footer={link('Xử lý ngay', { status: 'pending_payment' })}
        />
        <Kpi
          title="Lấp đầy tối nay"
          value={
            <>
              {data?.occupiedUnits ?? 0}
              <span className="text-base font-normal text-muted"> / {data?.totalUnits ?? 0} phòng</span>
            </>
          }
          loading={stats.isPending}
          footer={<Progress aria-label="Lấp đầy tối nay" percent={occupancy} size="small" strokeColor="#BF882E" railColor="#F1EBDF" />}
        />
        <Kpi
          title="Thực thu tháng này"
          value={formatCompactVND(data?.revenueThisMonth ?? 0)}
          loading={stats.isPending}
          footer={<span className="text-muted">Thu trừ hoàn, đơn nhận phòng trong tháng</span>}
        />
      </div>

      <BoardStrip />

      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <TodayCard title="Khách đến hôm nay" kind="arrival" date={today} />
        <TodayCard title="Khách đi hôm nay" kind="departure" date={today} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card
          className="min-w-0"
          title="Đặt phòng mới nhất"
          extra={
            <Link to="/dat-phong" onClick={() => dispatch(resetFilters())}>
              Xem tất cả
            </Link>
          }
          styles={{ body: { padding: 0 } }}
        >
          {recent.isError ? (
            <div className="p-4">
              <QueryError error={recent.error} onRetry={() => recent.refetch()} />
            </div>
          ) : (
            <Table<Reservation>
              rowKey="code"
              childrenColumnName={NO_NESTED_ROWS}
              size="middle"
              columns={recentColumns}
              dataSource={recent.data?.items}
              loading={recent.isPending}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          )}
        </Card>

        <Card className="min-w-0" title="Phân bố trạng thái">
          {data ? (
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
              {STATUS_ORDER.map((status) => {
                const count = data.statusCounts[status]
                const percent = data.statusCounts.all ? Math.round((count / data.statusCounts.all) * 100) : 0
                return (
                  <li key={status}>
                    <button
                      type="button"
                      onClick={() => openList({ status })}
                      className="mb-1 flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-sm"
                    >
                      <span>{STATUS_LABELS[status].label}</span>
                      <b className="text-ink">{count}</b>
                    </button>
                    <Progress aria-label={`Tỷ lệ ${STATUS_LABELS[status].label}`} percent={percent} showInfo={false} size="small" strokeColor={BAR_COLOR[status]} />
                  </li>
                )
              })}
            </ul>
          ) : (
            <Skeleton active paragraph={{ rows: 6 }} title={false} />
          )}
        </Card>
      </div>
    </>
  )
}
