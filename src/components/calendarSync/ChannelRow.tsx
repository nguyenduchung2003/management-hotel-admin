import { Button, Popconfirm, Switch } from 'antd'
import dayjs from 'dayjs'
import * as api from '@/api/calendarSync'
import { useSaveMutation } from '@/api/mutations'
import type { SyncChannel } from '@/types/calendarSync'
import { formatDateTime } from '@/utils/stay'

/** "5 phút trước"; quá một ngày thì ghi rõ ngày giờ. */
function ago(at: string): string {
  const minutes = dayjs().diff(dayjs(at), 'minute')
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} giờ trước`
  return `lúc ${formatDateTime(at)}`
}

/** Một kênh nhập của hạng phòng: tình trạng lần tải gần nhất và các thao tác. */
export function ChannelRow({
  channel: c,
  canManage,
  syncing,
  onSync,
  onEdit,
}: {
  channel: SyncChannel
  canManage: boolean
  syncing: boolean
  onSync: (acceptEmpty?: boolean) => void
  onEdit: () => void
}) {
  const label = c.name ? `${c.channelName}, ${c.name}` : c.channelName
  const toggle = useSaveMutation({
    mutationFn: (active: boolean) => api.updateChannel(c.id, { name: c.name, active }),
    invalidate: [api.calendarSyncKeys.all],
    success: c.active ? `Đã tắt ${c.channelName}. Chỗ đang giữ vẫn giữ.` : `Đã bật ${c.channelName}.`,
  })
  const remove = useSaveMutation({
    mutationFn: () => api.deleteChannel(c.id),
    invalidate: api.SYNC_REFRESH,
    success: `Đã xoá kênh ${c.channelName}.`,
  })
  const busy = syncing || c.syncing

  return (
    <li className="grid gap-x-4 gap-y-2 py-3 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0 text-sm">
        <div className="font-semibold break-words text-ink">
          {c.channelName}
          {c.name && <span className="font-normal text-body"> · {c.name}</span>}
          {!c.active && <span className="font-normal text-muted"> · đang tắt</span>}
        </div>
        <div className="text-body">
          {busy
            ? 'Đang tải lịch…'
            : c.lastSuccessAt
              ? `Tải được lịch ${ago(c.lastSuccessAt)}`
              : c.lastAttemptAt
                ? 'Chưa tải được lần nào'
                : 'Chưa tải lần nào'}
          {' · '}
          {c.held > 0 ? `${c.held} đặt phòng đang giữ chỗ` : 'không có đặt phòng nào'}
          {c.conflicts > 0 && <strong className="text-danger"> · {c.conflicts} trùng phòng</strong>}
        </div>
        <div className="text-xs break-all text-muted">{c.maskedUrl}</div>
        {c.lastError && !busy && (
          <p className="mt-2 mb-0 text-danger">
            {c.lastError}
            {c.lastSuccessAt && !c.suspiciousEmpty && ' Dữ liệu lần tải được trước đó vẫn giữ nguyên.'}
          </p>
        )}
        {c.lastWarning && !c.lastError && !busy && <p className="mt-1 mb-0 text-body">{c.lastWarning}</p>}
        {c.suspiciousEmpty && canManage && !busy && (
          <Popconfirm
            title="Lịch trên kênh đúng là đang trống?"
            description={<span className="block max-w-72">Mọi chỗ đang giữ từ kênh này sẽ được gỡ và bán lại. Hãy mở trang của kênh kiểm tra trước.</span>}
            okText="Đúng, gỡ chỗ giữ"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => onSync(true)}
          >
            <Button size="small" className="mt-2">
              Xác nhận lịch trống
            </Button>
          </Popconfirm>
        )}
      </div>
      {canManage && (
        <div className="flex flex-wrap items-center gap-2 lg:self-start">
          <Button size="small" loading={busy} disabled={!c.active} onClick={() => onSync()} aria-label={`Đồng bộ ngay ${label}`}>
            Đồng bộ ngay
          </Button>
          <Button size="small" onClick={onEdit} aria-label={`Sửa kênh ${label}`}>
            Sửa
          </Button>
          <Popconfirm
            title={`Xoá kênh ${c.channelName}?`}
            description={
              <span className="block max-w-72">
                {c.held + c.conflicts > 0 ? `Gỡ chỗ giữ của ${c.held + c.conflicts} đặt phòng, các đêm đó được bán lại. ` : ''}
                Đơn đã nhập không bị ảnh hưởng.
              </span>
            }
            okText="Xoá kênh"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => remove.mutateAsync(undefined).catch(() => undefined)}
          >
            <Button size="small" danger loading={remove.isPending} aria-label={`Xoá kênh ${label}`}>
              Xoá
            </Button>
          </Popconfirm>
          <Switch
            checked={c.active}
            loading={toggle.isPending}
            onChange={(active) => toggle.mutate(active)}
            aria-label={`Tự động tải lịch ${label}`}
            checkedChildren="Bật"
            unCheckedChildren="Tắt"
          />
        </div>
      )}
    </li>
  )
}
