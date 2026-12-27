import { PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Segmented, Skeleton } from 'antd'
import { useRef, useState } from 'react'
import { syncChannel, useRefreshSync, useSyncOverview } from '@/api/calendarSync'
import { ChannelModal } from '@/components/calendarSync/ChannelModal'
import { ChannelRow } from '@/components/calendarSync/ChannelRow'
import { EventActionModal } from '@/components/calendarSync/EventActionModals'
import { EventOrderModal } from '@/components/calendarSync/EventOrderModal'
import { EventRow, type EventAction } from '@/components/calendarSync/EventRow'
import { ExportLink } from '@/components/calendarSync/ExportLink'
import { SyncGuide } from '@/components/calendarSync/SyncGuide'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { SyncChannel, SyncEvent, SyncOverview, SyncResult } from '@/types/calendarSync'

// Câu hỏi của màn hình: "Có đặt phòng nào từ OTA đang trùng không, và lịch với từng kênh còn chạy không?"

const FILTERS = [
  { value: 'held', label: 'Đang giữ' },
  { value: 'paired', label: 'Có đơn' },
  { value: 'ignored', label: 'Đã bỏ qua' },
] as const
type Filter = (typeof FILTERS)[number]['value']

const needsWork = (e: SyncEvent) => e.outcome === 'conflict' || e.outcome === 'gone' || e.datesDiffer

function resultText(r: SyncResult): string {
  const parts = [r.added > 0 && `${r.added} đặt phòng mới`, r.changed > 0 && `${r.changed} thay đổi`, r.removed > 0 && `${r.removed} đã gỡ`].filter(Boolean)
  return `Đã đồng bộ: ${parts.length > 0 ? parts.join(', ') : 'không có gì mới'}${r.skipped > 0 ? `, bỏ qua ${r.skipped} mục không phải đặt phòng` : ''}.`
}

function SyncView({ data }: { data: SyncOverview }) {
  const { message } = App.useApp()
  const canManage = useCan()('channel:manage')
  const refresh = useRefreshSync()
  const [filter, setFilter] = useState<Filter>('held')
  const [syncing, setSyncing] = useState<number[]>([])
  const busy = useRef(false)
  const [editor, setEditor] = useState<{ open: boolean; key: number; channel: SyncChannel | null; roomTypeId?: number }>({ open: false, key: 0, channel: null })
  const [action, setAction] = useState<{ open: boolean; key: number; event: SyncEvent; kind: EventAction } | null>(null)

  const channels = data.roomTypes.flatMap((t) => t.channels)
  const active = channels.filter((c) => c.active)
  const work = data.events.filter(needsWork)
  const rest = data.events.filter((e) => !needsWork(e))
  const shown = rest.filter((e) => e.outcome === filter)
  // Hạng đã nối kênh lên trước
  const types = [...data.roomTypes].sort((a, b) => Number(b.channels.length > 0) - Number(a.channels.length > 0))

  /** Tải lần lượt từng kênh để không mở nhiều kết nối cùng lúc. */
  async function run(ids: number[], acceptEmpty = false) {
    if (busy.current) return
    busy.current = true
    setSyncing(ids)
    let conflicts = 0
    for (const id of ids) {
      try {
        const result = await syncChannel(id, acceptEmpty)
        conflicts += result.conflicts
        if (ids.length === 1) void message.success(resultText(result))
      } catch (e) {
        void message.error((e as Error).message, 6)
      }
      setSyncing((left) => left.filter((x) => x !== id))
    }
    busy.current = false
    if (conflicts > 0) void message.warning('Có đặt phòng bị trùng, xem mục Cần xử lý.', 6)
    else if (ids.length > 1) void message.success('Đã đồng bộ xong các kênh.')
    await refresh()
  }

  const edit = (channel: SyncChannel | null, roomTypeId?: number) => setEditor((s) => ({ open: true, key: s.key + 1, channel, roomTypeId }))
  const act = (event: SyncEvent) => (kind: EventAction) => setAction((s) => ({ open: true, key: (s?.key ?? 0) + 1, event, kind }))
  const closeAction = () => setAction((s) => s && { ...s, open: false })
  const rows = (events: SyncEvent[]) => (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {events.map((e) => (
        <EventRow key={e.id} event={e} onAction={act(e)} />
      ))}
    </ul>
  )

  return (
    <div className="flex flex-col gap-5">
      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={() => edit(null)}>
            Thêm kênh
          </Button>
          {active.length > 1 && (
            <Button loading={syncing.length > 0} onClick={() => void run(active.map((c) => c.id))}>
              Đồng bộ tất cả
            </Button>
          )}
        </div>
      )}

      {work.length > 0 && (
        <section aria-labelledby="sync-work" className="overflow-hidden rounded-lg border border-danger bg-white">
          <h2 id="sync-work" className="m-0 border-b border-line bg-[#FBEAE7] px-4 py-3 text-[15px] font-semibold text-ink">
            Cần xử lý ({work.length})
          </h2>
          {rows([...work].sort((a, b) => Number(b.outcome === 'conflict') - Number(a.outcome === 'conflict')))}
        </section>
      )}

      <Card title={<h2 className="m-0 text-base font-semibold">Kênh theo hạng phòng</h2>} styles={{ header: { paddingInline: 16 }, body: { padding: 0 } }}>
        {types.length === 0 && <p className="m-0 px-4 py-6 text-sm text-muted">Chưa có hạng phòng nào.</p>}
        <div className="divide-y divide-line">
          {types.map((t) => (
            <section key={t.id} aria-labelledby={`type-${t.id}`} className="px-4 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 id={`type-${t.id}`} className="m-0 text-[15px] font-semibold text-ink">
                  {t.name} <span className="text-sm font-normal text-muted">{t.units} phòng</span>
                </h3>
                {canManage && (
                  <Button type="link" size="small" className="px-0!" onClick={() => edit(null, t.id)} aria-label={`Thêm kênh cho ${t.name}`}>
                    Thêm kênh
                  </Button>
                )}
              </div>
              {t.channels.length === 0 ? (
                <p className="mt-1 mb-3 text-sm text-muted">Chưa nhập lịch từ kênh nào.</p>
              ) : (
                <ul className="m-0 mb-2 list-none divide-y divide-line p-0">
                  {t.channels.map((c) => (
                    <ChannelRow
                      key={c.id}
                      channel={c}
                      canManage={canManage}
                      syncing={syncing.includes(c.id)}
                      onSync={(acceptEmpty) => void run([c.id], acceptEmpty)}
                      onEdit={() => edit(c)}
                    />
                  ))}
                </ul>
              )}
              <ExportLink type={t} canManage={canManage} />
            </section>
          ))}
        </div>
      </Card>

      <Card title={<h2 className="m-0 text-base font-semibold">Đặt phòng đọc từ lịch</h2>} styles={{ header: { paddingInline: 16 }, body: { padding: 0 } }}>
        <div className="px-4 py-3">
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            aria-label="Lọc đặt phòng"
            options={FILTERS.map((f) => ({ value: f.value, label: `${f.label} (${rest.filter((e) => e.outcome === f.value).length})` }))}
          />
        </div>
        <div className="border-t border-line">
          {shown.length > 0 ? (
            rows(shown)
          ) : (
            <p className="m-0 px-4 py-6 text-sm text-muted">
              {channels.length === 0 ? 'Thêm một kênh để bắt đầu đọc lịch.' : filter === 'held' ? 'Không có đặt phòng nào chờ nhập đơn.' : 'Không có mục nào.'}
            </p>
          )}
        </div>
      </Card>

      <SyncGuide intervalMinutes={data.intervalMinutes} />

      {editor.key > 0 && (
        <ChannelModal
          key={editor.key}
          open={editor.open}
          channel={editor.channel}
          roomTypeId={editor.roomTypeId}
          data={data}
          onClose={() => setEditor((s) => ({ ...s, open: false }))}
          onSaved={(id) => void run([id])}
        />
      )}
      {action?.kind === 'order' && <EventOrderModal key={action.key} event={action.event} open={action.open} onClose={closeAction} />}
      {action && action.kind !== 'order' && (
        <EventActionModal key={action.key} event={action.event} kind={action.kind} open={action.open} onClose={closeAction} />
      )}
    </div>
  )
}

export default function CalendarSyncPage() {
  useDocumentTitle('Đồng bộ lịch')
  const query = useSyncOverview()
  return (
    <>
      <PageHeader title="Đồng bộ lịch" subtitle="Giữ chỗ cho khách đặt trên Booking.com, Agoda, Airbnb và báo cho kênh những đêm đã hết phòng." />
      {query.data ? <SyncView data={query.data} /> : query.isError ? <QueryError error={query.error} onRetry={() => query.refetch()} /> : <Skeleton active paragraph={{ rows: 8 }} />}
    </>
  )
}
