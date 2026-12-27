import { Alert, Button, Checkbox, Empty, Segmented, Select, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useHousekeeping, useUpdateHousekeeping } from '@/api/roomPlan'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Housekeeping } from '@/types/homestay'
import type { HousekeepingItem, HousekeepingResult } from '@/types/roomPlan'
import { cn } from '@/utils/cn'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'

type Filter = Housekeeping | 'all'

const waiting = (r: HousekeepingItem) => r.guest === 'leaving' || r.guest === 'overdue'
/** Việc của hôm nay: phòng bẩn, và phòng khách sắp trả (chưa dọn được nhưng cần biết trước). */
const matches = (r: HousekeepingItem, filter: Filter) => filter === 'all' || r.status === filter || (filter === 'dirty' && r.status === 'clean' && waiting(r))

/** Danh sách máy chủ đã xếp theo độ gấp; ở đây chỉ chia nhóm. */
const GROUPS: { title: string; has: (r: HousekeepingItem) => boolean }[] = [
  { title: 'Dọn trước, hôm nay có khách đến', has: (r) => r.neededToday && !waiting(r) },
  { title: 'Dọn tiếp', has: (r) => r.status === 'dirty' && !waiting(r) },
  { title: 'Chờ khách trả phòng', has: waiting },
  { title: 'Đang kiểm tra', has: (r) => r.status === 'inspecting' },
  { title: 'Đã dọn', has: () => true },
]

function note(r: HousekeepingItem): string {
  if (r.outOfService) return 'Ngừng phục vụ'
  if (r.guest === 'overdue') return 'Quá ngày trả, khách chưa đi'
  if (r.guest === 'leaving') return r.neededToday ? 'Khách trả hôm nay, có khách mới đến' : 'Khách trả hôm nay, chưa đi'
  if (r.guest === 'staying') return 'Đang có khách'
  if (r.status === 'clean') return 'Phòng trống'
  return r.leftToday ? 'Khách vừa trả phòng' : 'Phòng trống'
}

export default function HousekeepingPage() {
  useDocumentTitle('Dọn phòng')
  const board = useHousekeeping()
  const update = useUpdateHousekeeping()
  const [filter, setFilter] = useState<Filter>('dirty')
  const [floor, setFloor] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<number[]>([])
  const [last, setLast] = useState<HousekeepingResult | null>(null)

  if (!board.data) {
    return (
      <>
        <PageHeader title="Dọn phòng" />
        {board.isError ? <QueryError error={board.error} onRetry={() => board.refetch()} /> : <Skeleton active paragraph={{ rows: 8 }} />}
      </>
    )
  }

  const rooms = board.data.rooms
  const onFloor = rooms.filter((r) => floor === null || r.floorId === floor)
  const shown = onFloor.filter((r) => matches(r, filter))
  const dirty = rooms.filter((r) => r.status === 'dirty').length
  const urgent = rooms.filter((r) => r.neededToday).length
  const floors = [...new Map(rooms.map((r) => [r.floorId, r.floorName]))].sort((a, b) => a[1].localeCompare(b[1], 'vi', { numeric: true }))
  const selectable = shown.filter((r) => r.status !== 'clean')
  const chosen = selectable.filter((r) => picked.includes(r.roomId))

  const groups = GROUPS.map((g) => ({ title: g.title, rooms: [] as HousekeepingItem[] }))
  for (const room of shown) groups[GROUPS.findIndex((g) => g.has(room))].rooms.push(room)

  function mark(list: HousekeepingItem[], status: Housekeeping) {
    update.mutate(
      list.map((r) => ({ roomId: r.roomId, status, expected: r.status })),
      { onSuccess: done },
    )
  }
  function undo(result: HousekeepingResult) {
    update.mutate(
      result.updated.map((r) => ({ roomId: r.roomId, status: r.previous, expected: r.status })),
      { onSuccess: done },
    )
  }
  function done(result: HousekeepingResult) {
    setLast(result)
    setPicking(false)
    setPicked([])
  }

  const busy = (r: HousekeepingItem) => update.isPending && update.variables.some((c) => c.roomId === r.roomId)

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Dọn phòng"
        subtitle={
          <span className="text-[15px] text-body">
            {dirty === 0 ? 'Chưa có phòng nào dọn được ngay' : `Còn ${dirty} phòng cần dọn`}
            {urgent > 0 && `, ${urgent} phòng phải xong hôm nay`}
          </span>
        }
      />

      <Segmented<Filter>
        block
        size="large"
        aria-label="Lọc theo tình trạng"
        value={filter}
        onChange={(value) => {
          setFilter(value)
          setPicked([])
        }}
        className="text-sm! [&_.ant-segmented-item-label]:px-1!"
        options={[
          { value: 'dirty', label: `Cần dọn ${onFloor.filter((r) => matches(r, 'dirty')).length}` },
          { value: 'inspecting', label: `Kiểm tra ${onFloor.filter((r) => r.status === 'inspecting').length}` },
          { value: 'clean', label: `Đã dọn ${onFloor.filter((r) => r.status === 'clean').length}` },
          { value: 'all', label: 'Tất cả' },
        ]}
      />
      <div className="mt-3 mb-5 flex gap-2">
        <Select
          size="large"
          className="min-w-0 flex-1"
          aria-label="Lọc theo tầng"
          value={floor ?? 0}
          onChange={(value) => {
            setFloor(value || null)
            setPicked([])
          }}
          options={[{ value: 0, label: 'Mọi tầng' }, ...floors.map(([value, label]) => ({ value, label }))]}
        />
        {selectable.length > 1 && (
          <Button
            size="large"
            className="h-11!"
            disabled={update.isPending}
            onClick={() => {
              setPicking(!picking)
              setPicked([])
            }}
          >
            {picking ? 'Thôi chọn' : 'Chọn nhiều phòng'}
          </Button>
        )}
      </div>

      {board.isError && <Alert className="mb-4" type="warning" showIcon title="Mất kết nối, danh sách có thể đã cũ." />}

      {shown.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filter === 'dirty' ? 'Không có phòng nào cần dọn' : 'Không có phòng phù hợp'} />
      )}
      {groups
        .filter((g) => g.rooms.length > 0)
        .map((g) => (
          <section key={g.title} className="mb-6">
            <h2 className="mt-0 mb-2 text-sm font-semibold text-ink">
              {g.title} <span className="font-normal text-muted">({g.rooms.length})</span>
            </h2>
            <ul className="m-0 list-none divide-y divide-line rounded-[4px] border border-line bg-white p-0">
              {g.rooms.map((r) => (
                <RoomLine
                  key={r.roomId}
                  room={r}
                  picking={picking && r.status !== 'clean'}
                  checked={picked.includes(r.roomId)}
                  onCheck={(on) => setPicked(on ? [...picked, r.roomId] : picked.filter((id) => id !== r.roomId))}
                  hideActions={picking}
                  disabled={update.isPending}
                  loading={busy(r)}
                  onMark={(status) => mark([r], status)}
                />
              ))}
            </ul>
          </section>
        ))}

      <div className="sticky bottom-3 z-5 flex flex-col gap-2" role="status">
        {update.isError && <Alert type="error" showIcon title={update.error.message} />}
        {picking ? (
          <div className="flex items-center gap-2 rounded-[4px] border border-gold-ink bg-white p-3">
            <Button size="large" className="h-12!" onClick={() => setPicked(chosen.length === selectable.length ? [] : selectable.map((r) => r.roomId))}>
              {chosen.length === selectable.length ? 'Bỏ hết' : 'Chọn hết'}
            </Button>
            <Button
              type="primary"
              size="large"
              className="h-12! flex-1"
              disabled={chosen.length === 0}
              loading={update.isPending}
              onClick={() => mark(chosen, 'clean')}
            >
              {chosen.length === 0 ? 'Chưa chọn phòng' : `Đã dọn ${chosen.length} phòng`}
            </Button>
          </div>
        ) : (
          last && <LastChange result={last} disabled={update.isPending} onUndo={() => undo(last)} onClose={() => setLast(null)} />
        )}
      </div>
    </div>
  )
}

function RoomLine({
  room: r,
  picking,
  checked,
  onCheck,
  hideActions,
  disabled,
  loading,
  onMark,
}: {
  room: HousekeepingItem
  picking: boolean
  checked: boolean
  onCheck: (on: boolean) => void
  hideActions: boolean
  disabled: boolean
  loading: boolean
  onMark: (status: Housekeeping) => void
}) {
  const wait = r.status === 'clean' && waiting(r)
  const info = (
    <span className="flex min-w-0 items-center gap-4">
      <span className="w-14 shrink-0 font-serif text-[28px] leading-none font-semibold text-ink">{r.number}</span>
      <span className="min-w-0 text-sm leading-snug">
        <span className={cn('block font-semibold', r.neededToday ? 'text-danger' : 'text-ink')}>{note(r)}</span>
        <span className="block text-muted">
          {r.floorName} · {r.roomTypeName}
        </span>
        <span className="block text-muted">
          {wait ? 'Dọn sau khi khách đi' : HOUSEKEEPING_LABELS[r.status]}
          {!wait && r.cleanedAt && ` ${dayjs(r.cleanedAt).format(dayjs(r.cleanedAt).isSame(dayjs(), 'day') ? 'HH:mm' : 'DD/MM HH:mm')}`}
          {!wait && r.cleanedAt && r.cleanedBy && `, ${r.cleanedBy}`}
        </span>
      </span>
    </span>
  )
  if (picking) {
    return (
      <li>
        <Checkbox checked={checked} onChange={(e) => onCheck(e.target.checked)} className="flex! w-full items-center px-4! py-3" aria-label={`Phòng ${r.number}, ${note(r)}`}>
          {info}
        </Checkbox>
      </li>
    )
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      {info}
      {!hideActions && !wait && (
        <div className="flex w-full gap-2 sm:w-auto">
          {r.status === 'clean' ? (
            <Button size="large" className="h-12! flex-1 sm:flex-none" disabled={disabled} loading={loading} onClick={() => onMark('dirty')} aria-label={`Phòng ${r.number}: cần dọn lại`}>
              Cần dọn lại
            </Button>
          ) : (
            <>
              <Button
                size="large"
                className="h-12!"
                disabled={disabled}
                onClick={() => onMark(r.status === 'dirty' ? 'inspecting' : 'dirty')}
                aria-label={`Phòng ${r.number}: ${r.status === 'dirty' ? 'chờ kiểm tra' : 'cần dọn lại'}`}
              >
                {r.status === 'dirty' ? 'Chờ kiểm tra' : 'Cần dọn lại'}
              </Button>
              <Button type="primary" size="large" className="h-12! flex-1 sm:flex-none" disabled={disabled} loading={loading} onClick={() => onMark('clean')} aria-label={`Phòng ${r.number}: đã dọn xong`}>
                Đã dọn xong
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

/** Lần đổi vừa rồi, ở lại tới khi đóng để bấm nhầm còn sửa được. */
function LastChange({ result, disabled, onUndo, onClose }: { result: HousekeepingResult; disabled: boolean; onUndo: () => void; onClose: () => void }) {
  const byStatus = (Object.keys(HOUSEKEEPING_LABELS) as Housekeeping[])
    .map((status) => ({ status, numbers: result.updated.filter((r) => r.status === status).map((r) => r.number) }))
    .filter((g) => g.numbers.length > 0)
  return (
    <div className="rounded-[4px] border border-line bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 text-sm font-semibold text-ink">
          {byStatus.length === 0 && 'Không đổi phòng nào'}
          {byStatus.map((g) => (
            <div key={g.status}>
              Phòng {g.numbers.join(', ')}: {HOUSEKEEPING_LABELS[g.status].toLowerCase()}
            </div>
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          {result.updated.length > 0 && (
            <Button size="large" className="h-11!" disabled={disabled} onClick={onUndo}>
              Hoàn tác
            </Button>
          )}
          <Button type="text" size="large" className="h-11!" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
      {result.skipped.length > 0 && (
        <ul className="m-0 mt-2 list-none p-0 text-sm text-danger">
          {result.skipped.map((s) => (
            <li key={s.roomId}>
              {s.number ? `Phòng ${s.number}: ` : ''}
              {s.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
