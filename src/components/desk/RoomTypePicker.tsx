import { Radio } from 'antd'
import { useAvailability } from '@/api/desk'
import type { AvailabilityQuery } from '@/types/desk'
import type { Room } from '@/types/homestay'
import { cn } from '@/utils/cn'
import { formatVND } from '@/utils/money'

/**
 * Bảng "Còn phòng": mọi hạng đang bán với ngày, số khách và gói đang nhập, bấm để chọn. Là ô nhập của Form.Item (value/onChange).
 * Chưa đủ ngày hoặc máy chủ chưa trả lời thì vẫn chọn được theo giá ngày thường; báo giá bên phải và máy chủ kiểm lại.
 */
export function RoomTypePicker({
  id,
  value,
  onChange,
  rooms,
  query,
  disabled,
}: {
  id?: string
  value?: string
  onChange?: (roomId: string) => void
  rooms: Room[]
  query: AvailabilityQuery | null
  disabled?: boolean
}) {
  const availability = useAvailability(query)
  const byId = new Map((availability.data ?? []).map((row) => [String(row.roomTypeId), row]))
  const stale = availability.isPlaceholderData

  return (
    <div id={id}>
      <Radio.Group
        value={value}
        onChange={(event) => onChange?.(event.target.value as string)}
        disabled={disabled}
        aria-label="Hạng phòng"
        className={cn('block! overflow-hidden rounded-[4px] border border-line', stale && 'opacity-60')}
      >
        {rooms.map((room) => {
          const row = query ? byId.get(room.id) : undefined
          const reason = row?.reason
          const picked = value === room.id
          return (
            <Radio
              key={room.id}
              value={room.id}
              // Hạng đang chọn mà hết phòng thì vẫn hiện là đang chọn, kèm lý do
              disabled={disabled || (Boolean(reason) && !picked)}
              className={cn(
                'm-0! flex! w-full items-center border-b border-line px-3! py-2.5! last:border-b-0 [&>span:last-child]:min-w-0 [&>span:last-child]:flex-1',
                picked && 'bg-mist',
              )}
            >
              <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_8.5rem_9rem]">
                <span className={cn('font-medium', reason ? 'text-muted' : 'text-ink')}>{room.name}</span>
                <span className={cn('text-right text-sm lining-nums tabular-nums sm:text-left', reason ? 'text-danger' : 'text-body')}>
                  {reason ?? (row ? `Còn ${row.available}/${row.sellable} phòng` : '')}
                </span>
                <span className="col-span-2 flex justify-between gap-3 text-sm text-muted sm:col-span-1 sm:block sm:text-right">
                  <span className="sm:hidden">
                    {room.maxAdults} người lớn{room.maxChildren > 0 && `, ${room.maxChildren} trẻ em`}
                  </span>
                  <span className={cn('font-semibold whitespace-nowrap lining-nums tabular-nums', reason ? 'text-muted' : 'text-ink')}>
                    {formatVND(row?.total ?? room.basePrice)}
                  </span>
                </span>
                <span className="hidden text-xs text-muted sm:block">
                  Tối đa {room.maxAdults} người lớn{room.maxChildren > 0 && `, ${room.maxChildren} trẻ em`}
                </span>
                <span className="hidden sm:block" />
                <span className="col-span-2 text-right text-xs text-muted lining-nums tabular-nums sm:col-span-1">
                  {row?.pricePerNight != null ? `${formatVND(row.pricePerNight)}/đêm` : 'mỗi đêm ngày thường'}
                </span>
              </span>
            </Radio>
          )
        })}
      </Radio.Group>
      {query && availability.isError && (
        <p className="mt-2 mb-0 text-sm text-danger" role="alert">
          Chưa tải được số phòng trống ({availability.error.message}). Vẫn chọn hạng được, báo giá sẽ kiểm lại.
        </p>
      )}
    </div>
  )
}
