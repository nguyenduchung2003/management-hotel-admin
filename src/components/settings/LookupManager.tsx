import { ArrowDownOutlined, ArrowUpOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { App, Button, Input, Skeleton, Switch, Tag } from 'antd'
import { useState } from 'react'
import { createLookup, deleteLookup, lookupKeys, reorderLookups, updateLookup, useLookupUsage } from '@/api/lookups'
import { DeleteConfirm } from '@/components/DeleteConfirm'
import { QueryError } from '@/components/QueryError'
import { SettingsSection } from '@/components/settings/SettingsSection'
import type { LookupItem, LookupType } from '@/types/lookup'
import { newRequestId } from '@/utils/cashier'

const CATALOGS: { type: LookupType; title: string; description: string; placeholder: string }[] = [
  {
    type: 'room_category',
    title: 'Loại phòng',
    description: 'Chọn khi thêm hạng phòng; website dùng để lọc danh sách phòng theo đúng thứ tự này.',
    placeholder: 'Ví dụ: Căn hộ',
  },
  {
    type: 'ota_channel',
    title: 'Kênh OTA',
    description: 'Các trang đặt phòng để chọn khi nhập đơn OTA.',
    placeholder: 'Ví dụ: Mytour',
  },
  {
    type: 'expense_category',
    title: 'Loại chi phí',
    description: 'Nhóm chi trong Thu ngân, có trong sổ quỹ và file CSV.',
    placeholder: 'Ví dụ: Hoa tươi',
  },
  {
    type: 'contact_topic',
    title: 'Chủ đề liên hệ',
    description: 'Khách chọn ở trang Liên hệ trên website; dùng để lọc Hộp thư.',
    placeholder: 'Ví dụ: Tổ chức sự kiện',
  },
]

function LookupList({ type, title, placeholder, editable }: { type: LookupType; title: string; placeholder: string; editable: boolean }) {
  const query = useLookupUsage(type)
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const [draft, setDraft] = useState('')
  const [draftId, setDraftId] = useState(newRequestId)
  const [renaming, setRenaming] = useState<{ id: number; label: string } | null>(null)

  const change = useMutation({
    mutationFn: async (task: { run: () => Promise<unknown>; done?: string }) => {
      await task.run()
      return task.done
    },
    onSuccess: (done) => {
      if (done) void message.success(done)
    },
    onError: (error: Error) => void message.error(error.message, 6),
    // Lỗi cũng tải lại: thường do người khác vừa đổi danh mục
    onSettled: () => queryClient.invalidateQueries({ queryKey: lookupKeys.all }),
  })
  const busy = change.isPending

  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} />
  if (!query.data) return <Skeleton active title={false} paragraph={{ rows: 4 }} />
  const items = query.data

  const add = () => {
    const label = draft.trim()
    if (!label || busy) return
    change.mutate(
      { run: () => createLookup({ type, label, requestId: draftId }), done: `Đã thêm “${label}”.` },
      {
        onSuccess: () => {
          setDraft('')
          setDraftId(newRequestId())
        },
      },
    )
  }
  const rename = () => {
    const item = items.find((i) => i.id === renaming?.id)
    const label = renaming?.label.trim()
    if (!item || !label || busy) return
    if (label === item.label) return setRenaming(null)
    change.mutate({ run: () => updateLookup({ id: item.id, label, active: item.active }) }, { onSuccess: () => setRenaming(null) })
  }
  const move = (index: number, step: number) => {
    if (busy) return
    const ids = items.map((i) => i.id)
    ;[ids[index], ids[index + step]] = [ids[index + step], ids[index]]
    change.mutate({ run: () => reorderLookups({ type, ids }) })
  }
  const lastActive = (item: LookupItem) => item.active && items.filter((i) => i.active).length === 1

  return (
    <>
      <ul className="m-0 list-none divide-y divide-line p-0" aria-label={title} aria-busy={busy}>
        {items.map((item, index) => (
          <li key={item.id} className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
            {renaming?.id === item.id ? (
              <span className="flex min-w-0 flex-1 flex-wrap gap-2">
                <Input
                  autoFocus
                  value={renaming.label}
                  maxLength={60}
                  aria-label={`Tên mới của ${item.label}`}
                  className="min-w-40 flex-1"
                  onChange={(e) => setRenaming({ id: item.id, label: e.target.value })}
                  onPressEnter={rename}
                  onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
                />
                <Button onClick={rename} loading={busy} disabled={!renaming.label.trim()}>
                  Lưu tên
                </Button>
                <Button type="text" onClick={() => setRenaming(null)} disabled={busy}>
                  Thôi
                </Button>
              </span>
            ) : (
              <>
                <span className={`min-w-32 flex-1 text-sm break-words ${item.active ? 'text-ink' : 'text-muted'}`}>
                  {item.label}
                  {!item.active && <Tag className="ml-2">Đã tắt</Tag>}
                  {item.system && <span className="ml-2 text-xs text-muted">mục hệ thống</span>}
                </span>
                {editable && (
                  <span className="flex items-center gap-1">
                    <Button
                      type="text"
                      icon={<ArrowUpOutlined />}
                      aria-label={`Đưa ${item.label} lên`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    />
                    <Button
                      type="text"
                      icon={<ArrowDownOutlined />}
                      aria-label={`Đưa ${item.label} xuống`}
                      disabled={index === items.length - 1}
                      onClick={() => move(index, 1)}
                    />
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      aria-label={`Đổi tên ${item.label}`}
                      onClick={() => setRenaming({ id: item.id, label: item.label })}
                    />
                    <Switch
                      size="small"
                      className="mx-2!"
                      checked={item.active}
                      disabled={busy || item.system || lastActive(item)}
                      aria-label={`Cho chọn ${item.label}`}
                      onChange={(active) => change.mutate({ run: () => updateLookup({ id: item.id, label: item.label, active }) })}
                    />
                    <DeleteConfirm
                      title={`Xoá “${item.label}”?`}
                      description="Chưa có dữ liệu nào dùng mục này nên xoá được."
                      label={item.system ? `${item.label} là mục hệ thống, không xoá được` : item.used ? `${item.label} đang được dùng, chỉ tắt được` : `Xoá ${item.label}`}
                      disabled={busy || item.system || item.used || lastActive(item)}
                      onConfirm={() => change.mutateAsync({ run: () => deleteLookup(item.id), done: `Đã xoá “${item.label}”.` })}
                    />
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-4">
          <Input
            value={draft}
            maxLength={60}
            placeholder={placeholder}
            aria-label={`Thêm vào ${title}`}
            className="min-w-40 flex-1"
            onChange={(e) => {
              setDraft(e.target.value)
              setDraftId(newRequestId())
            }}
            onPressEnter={add}
          />
          <Button icon={<PlusOutlined />} onClick={add} loading={busy && draft.trim() !== ''} disabled={!draft.trim()}>
            Thêm
          </Button>
        </div>
      )}
    </>
  )
}

/** Danh mục dùng trong các ô chọn. Mỗi thao tác lưu ngay, không chờ nút "Lưu cài đặt". */
export function LookupManager({ editable }: { editable: boolean }) {
  return (
    <>
      <p className="mt-6 mb-0 max-w-3xl text-sm leading-relaxed text-body">
        Thay đổi ở đây lưu ngay. Mục đã có dữ liệu dùng thì không xoá được, chỉ tắt: không chọn được cho dữ liệu mới, dữ liệu cũ vẫn hiện tên.
      </p>
      {CATALOGS.map((c) => (
        <SettingsSection key={c.type} title={c.title} description={c.description}>
          <LookupList type={c.type} title={c.title} placeholder={c.placeholder} editable={editable} />
        </SettingsSection>
      ))}
    </>
  )
}
