import { Button, Popconfirm } from 'antd'
import dayjs from 'dayjs'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/calendarSync'
import { useSaveMutation } from '@/api/mutations'
import { useCan } from '@/hooks/useCan'
import type { SyncEvent } from '@/types/calendarSync'
import { formatDate, nightsBetween } from '@/utils/stay'

const orderLink = (code: string) => <Link to={`/dat-phong/${encodeURIComponent(code)}`}>{code}</Link>

/** Tình trạng một đặt phòng trên lịch, nói thẳng việc cần làm. */
function status(e: SyncEvent): ReactNode {
  switch (e.outcome) {
    case 'conflict':
      return (
        <>
          <strong className="text-danger">Trùng phòng:</strong> thiếu phòng đêm {e.missingNights.map((d) => dayjs(d).format('DD/MM')).join(', ')}
          {e.rooms.length > 0 && `. Các đêm khác đang giữ phòng ${e.rooms.join(', ')}`}
          {e.reservationCode && <>. Đã ghép với đơn {orderLink(e.reservationCode)}</>}.
        </>
      )
    case 'gone':
      return (
        <>
          <strong className="text-[#8a5a00]">Kênh đã bỏ đặt phòng này</strong> nhưng đơn {e.reservationCode ? orderLink(e.reservationCode) : 'đã nhập'} vẫn còn hiệu lực. Kiểm tra trên {e.channelName}, nếu
          khách đã huỷ thì huỷ đơn.
        </>
      )
    case 'paired':
      return (
        <>
          {e.reservationCode ? <>Đã có đơn {orderLink(e.reservationCode)}</> : 'Đã có đơn'}
          {e.datesDiffer && (
            <>
              . <strong className="text-[#8a5a00]">Ngày trên đơn khác với kênh</strong>, kiểm tra xem khách có đổi ngày không
            </>
          )}
          {e.rooms.length > 0 && `. Giữ thêm phòng ${e.rooms.join(', ')} cho đêm đơn chưa có`}.
        </>
      )
    case 'ignored':
      return `Đã bỏ qua${e.resolvedBy ? ` bởi ${e.resolvedBy}` : ''}, không giữ phòng.`
    default:
      return e.rooms.length > 0 ? `Đang giữ phòng ${e.rooms.join(', ')}, chưa nhập đơn.` : 'Đang giữ chỗ, chưa nhập đơn.'
  }
}

export type EventAction = 'order' | 'link' | 'move'

export function EventRow({ event: e, onAction }: { event: SyncEvent; onAction: (kind: EventAction) => void }) {
  const can = useCan()
  const manage = can('channel:manage')
  const ignore = useSaveMutation({
    mutationFn: () => api.ignoreEvent(e.id),
    invalidate: api.SYNC_REFRESH,
    success: e.outcome === 'gone' ? 'Đã xong, bỏ khỏi danh sách.' : 'Đã bỏ qua, không giữ phòng nữa.',
  })
  const restore = useSaveMutation({ mutationFn: () => api.restoreEvent(e.id), invalidate: api.SYNC_REFRESH, success: 'Đã giữ chỗ lại nếu còn phòng.' })
  const nights = nightsBetween(e.checkIn, e.checkOut)
  const about = `${e.channelName} ${formatDate(e.checkIn)}`
  const open = (e.outcome === 'held' || e.outcome === 'conflict') && !e.reservationCode

  return (
    <li className="grid gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[180px_minmax(0,1fr)_auto]">
      <div className="text-sm">
        <div className="font-semibold text-ink">
          {dayjs(e.checkIn).format('DD/MM')} – {formatDate(e.checkOut)}
        </div>
        <div className="text-muted">{nights} đêm</div>
      </div>
      <div className="min-w-0 text-sm">
        <div className="font-medium break-words text-ink">
          {e.channelName} · {e.roomTypeName}
          {e.reference && <span className="font-normal text-muted"> · mã {e.reference}</span>}
        </div>
        <div className="break-words text-body">{status(e)}</div>
        {e.outcome === 'conflict' && !e.reservationCode && (
          <p className="mt-1 mb-0 text-muted">
            Chuyển hạng hoặc dời khách khác, hoặc báo huỷ trên {e.channelName}; có phòng trống là tự giữ lại. Nếu {e.channelName} chỉ tự đóng ngày theo lịch của homestay thì bấm Bỏ qua.
          </p>
        )}
      </div>
      <div className="flex flex-wrap content-start gap-2 md:max-w-64 md:justify-end lg:max-w-none">
        {open && can('reservation:create') && (
          <Button size="small" onClick={() => onAction('order')} aria-label={`Nhập đơn ${about}`}>
            Nhập đơn
          </Button>
        )}
        {(open || e.datesDiffer) && can('reservation:update') && (
          <Button size="small" onClick={() => onAction('link')} aria-label={`Ghép đơn ${about}`}>
            {e.reservationCode ? 'Ghép đơn khác' : 'Ghép đơn'}
          </Button>
        )}
        {e.outcome === 'held' && manage && (
          <Button size="small" onClick={() => onAction('move')} aria-label={`Đổi phòng ${about}`}>
            Đổi phòng
          </Button>
        )}
        {(e.outcome === 'ignored' || e.outcome === 'paired') && manage && (
          <Popconfirm
            title={e.outcome === 'paired' ? 'Bỏ ghép với đơn?' : 'Giữ chỗ lại?'}
            description={<span className="block max-w-72">Lịch này sẽ giữ một phòng nếu còn. {e.outcome === 'paired' && 'Đơn trùng mã hoặc trùng ngày có thể được tự ghép lại.'}</span>}
            okText={e.outcome === 'paired' ? 'Bỏ ghép' : 'Giữ lại'}
            cancelText="Đóng"
            onConfirm={() => restore.mutateAsync(undefined).catch(() => undefined)}
          >
            <Button size="small" loading={restore.isPending} aria-label={`${e.outcome === 'paired' ? 'Bỏ ghép' : 'Giữ lại'} ${about}`}>
              {e.outcome === 'paired' ? 'Bỏ ghép' : 'Giữ lại'}
            </Button>
          </Popconfirm>
        )}
        {(open || e.outcome === 'gone') && manage && (
          <Popconfirm
            title={e.outcome === 'gone' ? 'Đã kiểm tra xong?' : 'Bỏ qua đặt phòng này?'}
            description={
              <span className="block max-w-72">
                {e.outcome === 'gone' ? 'Bỏ khỏi danh sách. Đơn giữ nguyên.' : 'Không giữ phòng cho lịch này nữa, các đêm đó được bán lại.'}
              </span>
            }
            okText={e.outcome === 'gone' ? 'Đã xử lý' : 'Bỏ qua'}
            cancelText="Đóng"
            onConfirm={() => ignore.mutateAsync(undefined).catch(() => undefined)}
          >
            <Button size="small" loading={ignore.isPending} aria-label={`${e.outcome === 'gone' ? 'Đã xử lý' : 'Bỏ qua'} ${about}`}>
              {e.outcome === 'gone' ? 'Đã xử lý' : 'Bỏ qua'}
            </Button>
          </Popconfirm>
        )}
      </div>
    </li>
  )
}
