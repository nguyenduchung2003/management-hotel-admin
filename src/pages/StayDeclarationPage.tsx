import { DownloadOutlined } from '@ant-design/icons'
import { App, Button, Card, Checkbox, DatePicker, Modal, Popconfirm, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { downloadDeclarationCsv, useStayDeclaration } from '@/api/stayGuests'
import { MissingText, StayGuestList } from '@/components/guests/StayGuestList'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ID_TYPE_LABELS, type DeclarationStay } from '@/types/stayGuest'
import { addDays, DATE_FORMAT, formatDate, todayISO } from '@/utils/stay'

// Câu hỏi của màn hình: "Đêm nay có những ai ngủ lại, còn thiếu giấy tờ của ai?"

const isWaiting = (s: DeclarationStay) => s.reservationStatus === 'confirmed' || s.reservationStatus === 'pending_payment'

function StayRow({ stay, onEdit }: { stay: DeclarationStay; onEdit?: () => void }) {
  return (
    <li className="grid items-start gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[72px_minmax(0,1.2fr)_minmax(0,2fr)_auto]">
      <div className="font-serif text-lg leading-tight font-semibold text-ink lining-nums">{stay.roomNumber ?? <span className="font-sans text-sm font-normal text-muted">Chưa gán phòng</span>}</div>
      <div className="min-w-0 text-sm">
        <Link to={`/dat-phong/${encodeURIComponent(stay.code)}`} className="font-medium break-words">
          {stay.bookerName}
        </Link>
        <div className="text-xs text-muted">
          {stay.code} · {dayjs(stay.checkIn).format('DD/MM')} – {formatDate(stay.checkOut)} · {stay.required} khách
          {stay.reservationStatus === 'checked_out' && ' · đã trả phòng'}
        </div>
      </div>
      <div className="min-w-0 text-sm">
        {stay.guests.map((g) => (
          <div key={g.id} className="break-words text-ink">
            {g.fullName}{' '}
            <span className="text-muted">
              {g.idType && g.idLast4 ? `${ID_TYPE_LABELS[g.idType]} •••• ${g.idLast4}` : g.complete ? 'trẻ dưới 14 tuổi' : 'chưa có giấy tờ'}
            </span>
          </div>
        ))}
        <MissingText guests={stay} />
      </div>
      {onEdit ? (
        <Button size="small" type={stay.missing > 0 && !isWaiting(stay) ? 'primary' : 'default'} onClick={onEdit} className="justify-self-start">
          {stay.missing > 0 ? 'Nhập giấy tờ' : 'Xem, sửa'}
        </Button>
      ) : (
        <span />
      )}
    </li>
  )
}

export default function StayDeclarationPage() {
  useDocumentTitle('Khai báo lưu trú')
  const [params, setParams] = useSearchParams()
  const raw = params.get('ngay')
  const date = raw && dayjs(raw, DATE_FORMAT, true).isValid() ? raw : todayISO()
  const query = useStayDeclaration(date)
  const can = useCan()
  const { message } = App.useApp()
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [editing, setEditing] = useState<DeclarationStay | null>(null)
  const [downloading, setDownloading] = useState(false)
  const setDate = (next: string) => setParams(next === todayISO() ? {} : { ngay: next }, { replace: true })

  const data = query.data
  const all = data?.stays ?? []
  const staying = all.filter((s) => !isWaiting(s))
  const shown = onlyMissing ? staying.filter((s) => s.missing > 0) : staying
  const waiting = all.filter(isWaiting)

  async function exportCsv() {
    setDownloading(true)
    try {
      void message.success(`Đã tải ${await downloadDeclarationCsv(date)}.`)
    } catch (e) {
      void message.error((e as Error).message)
    } finally {
      setDownloading(false)
    }
  }

  const rows = (list: DeclarationStay[]) => (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {list.map((s) => (
        <StayRow key={s.code} stay={s} onEdit={can('guest-document:update') ? () => setEditing(s) : undefined} />
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader
        title="Khai báo lưu trú"
        subtitle="Khách ngủ lại từng đêm và ai còn thiếu giấy tờ. Nộp cho công an bằng cổng dịch vụ của địa phương, phần mềm không tự gửi."
        extra={
          can('guest-document:reveal') && (
            <Popconfirm
              title="Tải danh sách có số giấy tờ đầy đủ?"
              description={<span className="block max-w-72">Lần tải này được ghi vào nhật ký. Xoá file sau khi khai báo xong.</span>}
              okText="Tải CSV"
              cancelText="Đóng"
              disabled={staying.length === 0}
              onConfirm={exportCsv}
            >
              <Button icon={<DownloadOutlined aria-hidden="true" />} loading={downloading} disabled={staying.length === 0}>
                Xuất CSV
              </Button>
            </Popconfirm>
          )
        }
      />
      <Card styles={{ body: { padding: 0 } }}>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 p-4">
          <div>
            <label htmlFor="sd-date" className="mb-1 block text-xs font-medium text-muted">
              Đêm ngày
            </label>
            <DatePicker
              id="sd-date"
              format="DD/MM/YYYY"
              allowClear={false}
              value={dayjs(date)}
              onChange={(d) => d && setDate(d.format(DATE_FORMAT))}
              disabledDate={(d) => d.isAfter(dayjs().add(60, 'day'), 'day')}
            />
          </div>
          <div role="group" aria-label="Chọn nhanh ngày" className="flex gap-1">
            {[
              { label: 'Hôm qua', value: addDays(todayISO(), -1) },
              { label: 'Hôm nay', value: todayISO() },
            ].map((q) => (
              <Button key={q.label} type={q.value === date ? 'primary' : 'default'} aria-pressed={q.value === date} onClick={() => setDate(q.value)}>
                {q.label}
              </Button>
            ))}
          </div>
          <Checkbox checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="pb-1.5">
            Chỉ hiện đơn còn thiếu
          </Checkbox>
        </div>
        {query.isError ? (
          <div className="px-4 pb-4">
            <QueryError error={query.error} onRetry={() => query.refetch()} />
          </div>
        ) : !data ? (
          <div className="px-4 pb-4">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : (
          <>
            <p className="m-0 border-t border-line px-4 py-3 text-sm text-body">
              <strong className="text-lg text-ink lining-nums">{data.people}</strong> khách ở {staying.length} đơn
              {data.missing > 0 ? (
                <>
                  , <strong className="text-warning">còn thiếu giấy tờ {data.missing} khách</strong>
                </>
              ) : data.people > 0 ? (
                ', đủ giấy tờ'
              ) : null}
              .
            </p>
            <div className="border-t border-line">
              {shown.length > 0 ? (
                rows(shown)
              ) : (
                <p className="m-0 px-4 py-6 text-sm text-muted">
                  {staying.length > 0 ? 'Mọi đơn đã đủ giấy tờ.' : `Không có khách ngủ lại đêm ${formatDate(date)}.`}
                </p>
              )}
            </div>
            {waiting.length > 0 && (
              <section className="border-t border-line">
                <h2 className="m-0 px-4 pt-4 text-sm font-semibold text-ink">
                  Hẹn đến, chưa nhận phòng <span className="font-normal text-muted">· {waiting.length} đơn, chưa tính ở trên</span>
                </h2>
                {rows(waiting)}
              </section>
            )}
          </>
        )}
      </Card>
      <Modal
        open={editing !== null}
        title={editing ? `Khách lưu trú · ${editing.roomNumber ? `phòng ${editing.roomNumber}` : editing.bookerName}` : ''}
        footer={<Button onClick={() => setEditing(null)}>Đóng</Button>}
        onCancel={() => setEditing(null)}
        destroyOnHidden
      >
        {editing && <StayGuestList code={editing.code} suggested={{ fullName: editing.bookerName }} />}
      </Modal>
    </>
  )
}
