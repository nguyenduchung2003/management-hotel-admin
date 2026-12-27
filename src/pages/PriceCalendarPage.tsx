import { EditOutlined, HistoryOutlined, LeftOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons'
import { Button, Card, DatePicker, Empty, Segmented, Skeleton, Switch, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, usePriceCalendar, usePriceSeasons, useRooms } from '@/api/queries'
import { RemoveAction } from '@/components/HistoryActions'
import { PageHeader } from '@/components/PageHeader'
import { PriceSeasonDrawer } from '@/components/PriceSeasonDrawer'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { NightKind, PriceCalendar, PriceSeason, SeasonState } from '@/types/homestay'
import { weekendText } from '@/utils/catalogPrice'
import { cn } from '@/utils/cn'
import { formatVND } from '@/utils/money'
import { DATE_FORMAT, formatDate, formatStayDate, todayISO } from '@/utils/stay'

const SEASON_KEYS = [keys.priceSeasons, keys.priceCalendar, keys.priceLogs, ['quote']] as const

const KINDS: Record<NightKind, { label: string; cell: string }> = {
  weekday: { label: 'Ngày thường', cell: 'bg-white text-ink' },
  weekend: { label: 'Cuối tuần', cell: 'bg-gold-tint text-[#6E4C17]' },
  season: { label: 'Dịp lễ', cell: 'bg-[#CFE0D9] text-forest' },
}

const STATES: Record<SeasonState, { label: string; color: string }> = {
  current: { label: 'Đang diễn ra', color: 'green' },
  upcoming: { label: 'Sắp tới', color: 'blue' },
  past: { label: 'Đã qua', color: 'default' },
}

const shift = (date: string, days: number) => dayjs(date).add(days, 'day').format(DATE_FORMAT)

function PriceGrid({ data }: { data: PriceCalendar }) {
  const today = todayISO()
  const dates = data.rows[0]?.nights.map((night) => night.date) ?? []
  if (dates.length === 0) return <Empty className="py-10" description="Chưa có hạng phòng nào." />
  const head = 'border-b border-line bg-[#FAFAF7]'

  return (
    // Khung cuộn riêng: bảng rộng không kéo cả trang cuộn ngang
    <div className="relative overflow-x-auto" role="region" aria-label="Lưới giá theo đêm, cuộn ngang để xem thêm" tabIndex={0}>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(head, 'sticky left-0 z-10 w-32 min-w-32 px-3 py-3 text-left font-semibold text-ink sm:w-48 sm:min-w-48 sm:px-4')}>
              Hạng phòng
            </th>
            {dates.map((date) => (
              <th key={date} scope="col" className={cn(head, 'min-w-24 border-l px-1 py-2 text-center font-normal text-body')}>
                <div className="text-xs font-semibold">{dayjs(date).format('dd')}</div>
                <div>{dayjs(date).format('DD/MM')}</div>
                {date === today && <div className="text-xs font-semibold text-ink">Hôm nay</div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.roomTypeId}>
              <th scope="row" className="sticky left-0 z-10 border-b border-line bg-white px-3 py-2 text-left font-medium text-ink sm:px-4">
                {row.name}
                {!row.active && <span className="block text-xs font-normal text-muted">Ngừng bán</span>}
                {row.weekendDays !== null && (
                  <span className="block text-xs font-normal text-muted">Cuối tuần riêng: {weekendText(row.weekendDays) ?? 'không có'}</span>
                )}
              </th>
              {row.nights.map((night) => {
                const text = night.kind === 'season' ? (night.label ?? KINDS.season.label) : KINDS[night.kind].label
                return (
                  <td
                    key={night.date}
                    className={cn('border-b border-l border-line px-1.5 py-2 text-center', KINDS[night.kind].cell)}
                    title={`${row.name}, đêm ${formatStayDate(night.date)}: ${formatVND(night.price)} (${text})`}
                  >
                    <div className="font-semibold">{formatVND(night.price)}</div>
                    <div className="mx-auto max-w-24 truncate text-xs">{text}</div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Seasons() {
  const can = useCan()
  const editable = can('room-type:update')
  const actionsFixed = useActionsFixed()
  const query = usePriceSeasons()
  const rooms = useRooms()
  const [editing, setEditing] = useState<PriceSeason | null | undefined>(undefined)
  const toggle = useSaveMutation({
    mutationFn: ({ season, active }: { season: PriceSeason; active: boolean }) => api.updatePriceSeason(season.id, { ...season, active }),
    invalidate: SEASON_KEYS,
    success: 'Đã cập nhật dịp lễ.',
  })

  // Đang và sắp diễn ra trước (gần nhất trên cùng), dịp đã qua xếp cuối (mới nhất trước)
  const seasons = [...(query.data ?? [])].sort((a, b) => {
    if ((a.state === 'past') !== (b.state === 'past')) return a.state === 'past' ? 1 : -1
    return a.state === 'past' ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate)
  })
  const roomName = (id: string) => rooms.data?.find((room) => room.id === id)?.name ?? `Hạng #${id}`

  const columns: ColumnsType<PriceSeason> = [
    { title: 'Dịp lễ', dataIndex: 'name', key: 'name', render: (name: string) => <span className="font-semibold text-ink">{name}</span> },
    {
      title: 'Khoảng ngày',
      key: 'dates',
      render: (_, s) => (
        <div>
          Đêm {formatDate(s.startDate)} đến đêm {formatDate(s.endDate)}
          <div className="text-xs text-muted">{dayjs(s.endDate).diff(dayjs(s.startDate), 'day') + 1} đêm</div>
        </div>
      ),
    },
    {
      title: 'Giá mỗi đêm',
      key: 'rates',
      render: (_, s) => (
        <ul className="m-0 list-none p-0">
          {s.rates.map((rate) => (
            <li key={rate.roomTypeId}>
              {roomName(rate.roomTypeId)}: <b className="font-semibold text-ink">{formatVND(rate.price)}</b>
            </li>
          ))}
          {s.hiddenRates > 0 && <li className="text-xs text-muted">Giữ giá của {s.hiddenRates} hạng phòng ở Lịch sử</li>}
        </ul>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'state',
      render: (_, s) => <Tag color={s.active ? STATES[s.state].color : 'default'}>{s.active ? STATES[s.state].label : `Đang tắt · ${STATES[s.state].label.toLowerCase()}`}</Tag>,
    },
    ...(editable
      ? ([
          {
            title: 'Áp dụng',
            key: 'active',
            render: (_, s) => (
              <Switch
                size="small"
                checked={s.active}
                loading={toggle.isPending && toggle.variables?.season.id === s.id}
                aria-label={`Áp dụng giá ${s.name}`}
                onChange={(active) => toggle.mutate({ season: s, active })}
              />
            ),
          },
          {
            title: '',
            key: 'actions',
            align: 'right',
            fixed: actionsFixed,
            render: (_, s) => (
              <span className="flex justify-end gap-1">
                <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(s)}>
                  Sửa
                </Button>
                <RemoveAction
                  type="price-season"
                  id={s.id}
                  name={`dịp ${s.name}`}
                  deletable={!s.used}
                  note={s.state !== 'past' && 'Các đêm này trở về giá ngày thường / cuối tuần cho đơn mới.'}
                />
              </span>
            ),
          },
        ] satisfies ColumnsType<PriceSeason>)
      : []),
  ]

  return (
    <>
      <Card
        title="Dịp lễ có giá riêng"
        styles={{ body: { padding: 0 } }}
        extra={
          editable && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
              Thêm dịp lễ
            </Button>
          )
        }
      >
        {query.isError ? (
          <div className="p-4">
            <QueryError error={query.error} onRetry={() => query.refetch()} />
          </div>
        ) : (
          <Table<PriceSeason>
            rowKey="id"
            columns={columns}
            dataSource={seasons}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có dịp lễ nào. Mọi đêm đang tính theo giá ngày thường và cuối tuần.' }}
          />
        )}
      </Card>
      {editable && <PriceSeasonDrawer season={editing} invalidate={SEASON_KEYS} onClose={() => setEditing(undefined)} />}
    </>
  )
}

export default function PriceCalendarPage() {
  useDocumentTitle('Lịch giá')
  const can = useCan()
  const today = todayISO()
  const [from, setFrom] = useState(today)
  const [days, setDays] = useState(14)
  const query = usePriceCalendar(from, days)
  const weekend = query.data ? weekendText(query.data.weekendDays) : null

  return (
    <>
      <PageHeader
        title="Lịch giá"
        subtitle={`Giá mỗi đêm trước khi nhân hệ số gói giá · ${formatDate(from)} – ${formatDate(shift(from, days - 1))}`}
        extra={
          <>
            <Segmented
              value={days}
              onChange={setDays}
              options={[
                { value: 14, label: '14 ngày' },
                { value: 31, label: '31 ngày' },
              ]}
              aria-label="Số ngày hiển thị"
            />
            <Button icon={<LeftOutlined />} onClick={() => setFrom(shift(from, -days))} aria-label={`${days} ngày trước`} />
            <Button onClick={() => setFrom(today)} disabled={from === today}>
              Hôm nay
            </Button>
            <Button icon={<RightOutlined />} onClick={() => setFrom(shift(from, days))} aria-label={`${days} ngày sau`} />
            <DatePicker
              allowClear={false}
              value={dayjs(from)}
              format="DD/MM/YYYY"
              onChange={(value) => value && setFrom(value.format(DATE_FORMAT))}
              aria-label="Chọn ngày bắt đầu"
            />
            {can('price-log:view') && (
              <Link to="/nhat-ky-gia">
                <Button icon={<HistoryOutlined />}>Nhật ký giá</Button>
              </Link>
            )}
          </>
        }
      />

      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Card styles={{ body: { padding: 0 } }} className={cn('transition-opacity', query.isFetching && 'opacity-60')}>
          <PriceGrid data={query.data} />
        </Card>
      )}

      <ul className="m-0 mt-3 mb-6 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-xs text-muted">
        {(Object.keys(KINDS) as NightKind[]).map((kind) => (
          <li key={kind} className="flex items-center gap-2">
            <span className={cn('inline-block size-3 rounded-sm ring-1 ring-line', KINDS[kind].cell)} /> {KINDS[kind].label}
          </li>
        ))}
        <li>
          {weekend ? `Cuối tuần chung là ${weekend}` : 'Chưa chọn đêm cuối tuần chung'}
          {can('settings:view') && (
            <>
              {' '}
              (<Link to="/cai-dat" className="underline">đổi ở Cài đặt</Link>)
            </>
          )}
          .
        </li>
        <li>
          Giá ngày thường, giá cuối tuần và đêm cuối tuần riêng của từng hạng đặt ở <Link to="/hang-phong" className="underline">Hạng phòng</Link>, nút “Giá”.
        </li>
      </ul>

      <Seasons />
    </>
  )
}
