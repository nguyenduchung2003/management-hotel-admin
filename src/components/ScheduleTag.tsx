import { Tag, Tooltip } from 'antd'
import type { Schedule } from '@/types/content'
import { SCHEDULE_LABELS, scheduleState } from '@/utils/roomLabels'
import { formatDate } from '@/utils/stay'

/** Nhãn trạng thái hiển thị + khoảng ngày (nếu có). */
export function ScheduleTag({ item }: { item: Schedule & { validUntil?: string } }) {
  const state = scheduleState(item)
  const { label, color } = SCHEDULE_LABELS[state]
  const range =
    item.startsAt || item.endsAt
      ? `${item.startsAt ? formatDate(item.startsAt) : '…'} – ${item.endsAt ? formatDate(item.endsAt) : '…'}`
      : null
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Tag color={color} className="m-0!">
        {label}
      </Tag>
      {range && (
        <Tooltip title="Khoảng ngày hiển thị trên website">
          <span className="text-xs text-muted lining-nums">{range}</span>
        </Tooltip>
      )}
    </span>
  )
}
