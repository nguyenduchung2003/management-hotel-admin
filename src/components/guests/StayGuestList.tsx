import { EditOutlined, PlusOutlined } from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { App, Button, Modal, Skeleton, Table } from 'antd'
import { useEffect, useState } from 'react'
import { keys } from '@/api/queries'
import { deleteStayGuest, revealGuestId, stayGuestKeys, useGuestDocumentLogs, useStayGuests } from '@/api/stayGuests'
import { DeleteConfirm } from '@/components/DeleteConfirm'
import { StayGuestModal } from '@/components/guests/StayGuestModal'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { GENDER_LABELS, ID_TYPE_LABELS, type GuestDocumentLog, type StayGuest, type StayGuests } from '@/types/stayGuest'
import { formatDate, formatDateTime } from '@/utils/stay'

/** Số đầy đủ tự ẩn sau chừng này, phòng khi bỏ quên màn hình ở quầy. */
const REVEAL_MS = 60_000

/** "1 / 3 khách đủ giấy tờ" — chỉ nhắc, không chặn thao tác nào. */
export function MissingText({ guests }: { guests: Pick<StayGuests, 'required' | 'missing'> }) {
  if (guests.missing === 0) return <span className="text-sm text-body">Đủ giấy tờ</span>
  return (
    <span className="text-sm font-medium text-warning">
      Còn thiếu giấy tờ {guests.missing} khách
    </span>
  )
}

function IdNumber({ code, guest }: { code: string; guest: StayGuest }) {
  const can = useCan()
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const [full, setFull] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (full === null) return
    const timer = setTimeout(() => setFull(null), REVEAL_MS)
    return () => clearTimeout(timer)
  }, [full])

  if (!guest.idType || !guest.idLast4) {
    return <span className={guest.complete ? 'text-muted' : 'text-warning'}>{guest.complete ? 'Trẻ dưới 14 tuổi, không cần giấy tờ' : 'Chưa có giấy tờ'}</span>
  }

  async function reveal() {
    setLoading(true)
    try {
      setFull(await revealGuestId(code, guest.id))
      void queryClient.invalidateQueries({ queryKey: stayGuestKeys.logs(code) })
    } catch (e) {
      void message.error((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <span className="whitespace-nowrap">
        {ID_TYPE_LABELS[guest.idType]}{' '}
        <span className="font-medium text-ink lining-nums tabular-nums">
          {full ?? (
            <>
              <span aria-hidden="true">•••• </span>
              <span className="sr-only">kết thúc bằng </span>
              {guest.idLast4}
            </>
          )}
        </span>
      </span>
      {can('guest-document:reveal') &&
        (full === null ? (
          <Button type="link" size="small" className="px-0!" loading={loading} onClick={() => void reveal()} aria-label={`Xem đầy đủ số giấy tờ của ${guest.fullName}`}>
            Xem số
          </Button>
        ) : (
          <Button type="link" size="small" className="px-0!" onClick={() => setFull(null)}>
            Ẩn
          </Button>
        ))}
    </span>
  )
}

/** Danh sách khách lưu trú của một đơn, kèm thêm / sửa / xoá. Dùng ở chi tiết đơn, lúc nhận phòng và trang khai báo. */
export function StayGuestList({
  code,
  suggested,
  readOnly = false,
}: {
  code: string
  /** Người đặt: điền sẵn cho khách đầu tiên. */
  suggested?: { fullName?: string; nationality?: string }
  readOnly?: boolean
}) {
  const can = useCan()
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const query = useStayGuests(code, can('guest-document:view'))
  const [editing, setEditing] = useState<{ open: boolean; key: number; guest: StayGuest | null }>({ open: false, key: 0, guest: null })
  const edit = (guest: StayGuest | null) => setEditing((s) => ({ open: true, key: s.key + 1, guest }))
  const editable = !readOnly && can('guest-document:update')

  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} />
  if (!query.data) return <Skeleton active title={false} paragraph={{ rows: 2 }} />
  const { items } = query.data

  async function remove(guest: StayGuest) {
    try {
      queryClient.setQueryData(stayGuestKeys.list(code), await deleteStayGuest(code, guest.id))
      void queryClient.invalidateQueries({ queryKey: [...keys.reservations, 'stay-guests'] })
      void queryClient.invalidateQueries({ queryKey: stayGuestKeys.declaration })
      void message.success('Đã xoá khách.')
    } catch (e) {
      void message.error((e as Error).message)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MissingText guests={query.data} />
        {editable && (
          <Button size="small" icon={<PlusOutlined aria-hidden="true" />} onClick={() => edit(null)}>
            Thêm khách
          </Button>
        )}
      </div>
      {items.length > 0 && (
        <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
          {items.map((g) => (
            <li key={g.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0 text-sm">
                <div className="font-medium break-words text-ink">{g.fullName}</div>
                <div className="text-body">
                  <IdNumber code={code} guest={g} />
                </div>
                <div className="text-xs break-words text-muted">
                  {[g.gender && GENDER_LABELS[g.gender], g.birthDate && formatDate(g.birthDate), g.nationality, g.address].filter(Boolean).join(' · ')}
                </div>
              </div>
              {editable && (
                <div className="flex shrink-0">
                  <Button size="small" type="text" icon={<EditOutlined />} aria-label={`Sửa khách ${g.fullName}`} onClick={() => edit(g)} />
                  <DeleteConfirm
                    title={`Xoá ${g.fullName}?`}
                    description="Xoá hẳn thông tin và số giấy tờ của khách này, không lấy lại được."
                    label={`Xoá khách ${g.fullName}`}
                    onConfirm={() => remove(g)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing.key > 0 && (
        <StayGuestModal
          key={editing.key}
          code={code}
          guest={editing.guest}
          suggested={items.length === 0 ? suggested : undefined}
          open={editing.open}
          onClose={() => setEditing((s) => ({ ...s, open: false }))}
        />
      )}
    </>
  )
}

const LOG_LABELS: Record<GuestDocumentLog['action'], string> = {
  create: 'Thêm khách',
  update: 'Sửa khách',
  delete: 'Xoá khách',
  reveal: 'Xem đầy đủ số giấy tờ',
  export: 'Xuất CSV',
  purge: 'Xoá tự động',
}

export function GuestDocumentLogModal({ code, open, onClose }: { code: string; open: boolean; onClose: () => void }) {
  const query = useGuestDocumentLogs(code, open)
  return (
    <Modal open={open} onCancel={onClose} title={`Nhật ký giấy tờ · ${code}`} footer={<Button onClick={onClose}>Đóng</Button>} width={680} destroyOnHidden>
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Table<GuestDocumentLog>
          rowKey={(l) => `${l.at}-${l.action}-${l.guestName ?? ''}`}
          size="small"
          loading={query.isPending}
          dataSource={query.data}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
          locale={{ emptyText: 'Chưa có thao tác nào.' }}
          columns={[
            { title: 'Lúc', dataIndex: 'at', key: 'at', render: (v: string) => <span className="whitespace-nowrap">{formatDateTime(v)}</span> },
            { title: 'Người làm', dataIndex: 'actor', key: 'actor' },
            { title: 'Việc', dataIndex: 'action', key: 'action', render: (v: GuestDocumentLog['action']) => LOG_LABELS[v] ?? v },
            {
              title: 'Chi tiết',
              key: 'detail',
              render: (_, l) => [l.guestName ?? (l.action === 'export' || l.action === 'purge' ? null : 'Khách đã xoá'), l.detail].filter(Boolean).join(' · '),
            },
          ]}
        />
      )}
    </Modal>
  )
}
