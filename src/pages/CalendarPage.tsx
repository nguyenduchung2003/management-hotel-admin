import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button, DatePicker, Segmented, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useCalendar } from '@/api/queries'
import { useRoomCalendar } from '@/api/roomPlan'
import { RoomCalendar } from '@/components/calendar/RoomCalendar'
import { SelectionBar } from '@/components/calendar/SelectionBar'
import { TypeCalendar } from '@/components/calendar/TypeCalendar'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { NightSelection } from '@/utils/newStay'
import { addDays, DATE_FORMAT, formatDate, todayISO } from '@/utils/stay'

type View = 'rooms' | 'types'
interface Prefs {
  view: View
  days: number
}

const DAY_OPTIONS = [7, 14, 30]
const STORAGE_KEY = 'hs_admin_calendar'

/** Lựa chọn lần trước trên máy này; chưa có thì theo phòng ở màn rộng, theo hạng ở điện thoại. */
function readPrefs(): Prefs {
  const wide = window.matchMedia('(min-width: 1024px)').matches
  const fallback: Prefs = { view: wide ? 'rooms' : 'types', days: wide ? 14 : 7 }
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Prefs>
    return {
      view: saved.view === 'rooms' || saved.view === 'types' ? saved.view : fallback.view,
      days: saved.days && DAY_OPTIONS.includes(saved.days) ? saved.days : fallback.days,
    }
  } catch {
    return fallback
  }
}

export default function CalendarPage() {
  useDocumentTitle('Lịch phòng')
  const can = useCan()
  const today = todayISO()
  const [params, setParams] = useSearchParams()
  const [prefs, setPrefs] = useState(readPrefs)
  const [selection, setSelection] = useState<NightSelection | null>(null)
  const { view, days } = prefs
  // Ngày đầu nằm trên địa chỉ: mở đơn rồi bấm quay lại vẫn đúng tuần đang xem
  const asked = params.get('tu')
  const from = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && dayjs(asked).format(DATE_FORMAT) === asked ? asked : today

  const byRoom = useRoomCalendar(from, days, view === 'rooms')
  const byType = useCalendar(from, days, view === 'types')
  const query = view === 'rooms' ? byRoom : byType
  const canCreate = can('reservation:create')

  function save(next: Partial<Prefs>) {
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    setSelection(null)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    } catch {
      // Trình duyệt chặn lưu trữ: chỉ mất phần ghi nhớ
    }
  }
  function goTo(date: string) {
    setSelection(null)
    setParams(date === today ? {} : { tu: date }, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Lịch phòng"
        subtitle={`${formatDate(from)} – ${formatDate(addDays(from, days - 1))}${canCreate ? ' · bấm ô trống để tạo đơn' : ''}`}
        extra={
          <>
            <Segmented<View>
              aria-label="Cách xem lịch"
              value={view}
              onChange={(value) => save({ view: value })}
              options={[
                { value: 'rooms', label: 'Theo phòng' },
                { value: 'types', label: 'Theo hạng' },
              ]}
            />
            <Segmented<number>
              aria-label="Số ngày hiển thị"
              value={days}
              onChange={(value) => save({ days: value })}
              options={DAY_OPTIONS.map((value) => ({ value, label: `${value} ngày` }))}
            />
            <span className="flex items-center gap-2">
              <Button icon={<LeftOutlined />} onClick={() => goTo(addDays(from, -days))} aria-label={`${days} ngày trước`} />
              <Button onClick={() => goTo(today)} disabled={from === today}>
                Hôm nay
              </Button>
              <Button icon={<RightOutlined />} onClick={() => goTo(addDays(from, days))} aria-label={`${days} ngày sau`} />
              <DatePicker
                className="w-32"
                allowClear={false}
                value={dayjs(from)}
                format="DD/MM/YYYY"
                onChange={(value) => value && goTo(value.format(DATE_FORMAT))}
                aria-label="Chọn ngày bắt đầu"
              />
            </span>
          </>
        }
      />

      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : view === 'rooms' && byRoom.data ? (
        <RoomCalendar data={byRoom.data} busy={byRoom.isPlaceholderData} canCreate={canCreate} selection={selection} onSelect={setSelection} />
      ) : view === 'types' && byType.data ? (
        <TypeCalendar data={byType.data} today={today} busy={byType.isPlaceholderData} canCreate={canCreate} selection={selection} onSelect={setSelection} />
      ) : (
        <Skeleton active paragraph={{ rows: 8 }} />
      )}
      <SelectionBar selection={selection} onClear={() => setSelection(null)} />
    </>
  )
}
