import { CalendarOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Card, Form, Input, Tag } from 'antd'
import { useState } from 'react'
import { useReservationActions } from '@/api/mutations'
import { usePayments } from '@/api/queries'
import { AddAddonModal } from '@/components/AddAddonModal'
import { FolioTotals } from '@/components/FolioTotals'
import { MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { NightlyPrices } from '@/components/NightlyPrices'
import { useCan } from '@/hooks/useCan'
import { useFolioSubmit } from '@/hooks/useFolioSubmit'
import type { Reservation, ReservationAddon } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { canEditFolio } from '@/utils/reservationRules'
import { formatDate } from '@/utils/stay'

const addonName = (line: ReservationAddon) => (line.units > 1 ? `${line.name} × ${line.units}` : line.name)

/** "70.000đ × 4 · 25/12/2026 đến 27/12/2026" */
function addonDetail(line: ReservationAddon) {
  const nightly = line.priceUnit === 'per_night'
  const dates =
    line.fromDate && line.toDate
      ? `${formatDate(line.fromDate)} đến ${formatDate(line.toDate)}`
      : line.fromDate
        ? `dùng ${formatDate(line.fromDate)}`
        : null
  return [
    `${formatVND(line.unitPrice)} × ${line.quantity}${nightly && line.units > 0 ? ` (${line.quantity / line.units} đêm)` : ''}`,
    dates,
    line.addedBy ? `thêm bởi ${line.addedBy}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function VoidAddonModal({
  reservation: r,
  line,
  open,
  onClose,
}: {
  reservation: Reservation
  line: ReservationAddon
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<{ reason: string }>()
  const actions = useReservationActions()
  const submitFolio = useFolioSubmit(r)
  const ledger = usePayments(r.code)
  const newTotal = r.quote.total - line.amount
  // Vừa huỷ xong (đơn đã cập nhật, hộp thoại đang đóng): không trừ dòng này lần nữa
  const totals = line.voided ? null : <FolioTotals currentTotal={r.quote.total} newTotal={newTotal} net={ledger.data?.net} />

  return (
    <MoneyModal<{ reason: string }>
      open={open}
      title={`Huỷ dịch vụ · ${addonName(line)}`}
      form={form}
      onClose={onClose}
      danger
      confirmText={`Huỷ dịch vụ · giảm ${formatVND(line.amount)}`}
      onSubmit={(values) =>
        submitFolio({
          currentTotal: r.quote.total,
          expectedTotal: newTotal,
          applied: (fresh) => fresh.addons.some((item) => item.lineId === line.lineId && item.voided),
          freshTotal: async (fresh) => {
            const same = fresh?.addons.find((item) => item.lineId === line.lineId && !item.voided)
            return fresh && same ? fresh.quote.total - same.amount : undefined
          },
          send: () =>
            actions.voidAddon.mutateAsync({
              code: r.code,
              lineId: line.lineId,
              input: { reason: values.reason.trim(), expectedTotal: newTotal },
            }),
        })
      }
      review={(v) => (
        <MoneyReview
          action={`Huỷ dòng ${addonName(line)} · đơn ${r.code}`}
          amount={line.amount}
          tone="none"
          details={[
            { label: 'Khách', value: r.guest.fullName },
            { label: 'Lý do', value: v.reason.trim() },
          ]}
          note={<div className="border-t border-line pt-3">{totals}</div>}
        />
      )}
    >
      <p className="mt-0 mb-4 text-sm text-body">
        {addonDetail(line)}, thành tiền <span className="font-semibold text-ink">{formatVND(line.amount)}</span>. Dòng này không tính tiền nữa
        nhưng vẫn hiện trong đơn, kèm tên bạn và lý do.
      </p>
      <Form.Item
        name="reason"
        label="Lý do huỷ"
        rules={[
          { required: true, whitespace: true, message: 'Vui lòng nhập lý do huỷ' },
          { max: 200, message: 'Tối đa 200 ký tự' },
        ]}
      >
        <Input.TextArea rows={2} maxLength={200} showCount placeholder="Ví dụ: Khách không dùng, ghi nhầm dịch vụ" />
      </Form.Item>
      {totals}
    </MoneyModal>
  )
}

/** Giá từng đêm và dịch vụ của đơn; đơn đang mở thì đổi ngày trả, thêm / huỷ dịch vụ tại đây. */
export function FolioCard({ reservation: r, onChangeStay }: { reservation: Reservation; onChangeStay: () => void }) {
  const can = useCan()
  const [adding, setAdding] = useState({ open: false, key: 0 })
  const [voiding, setVoiding] = useState<{ lineId: number; open: boolean; key: number } | null>(null)
  const editable = canEditFolio(r)
  const canEdit = editable && can('reservation:update')
  const canVoid = editable && can('payment:void')
  const { nightly, earlyCheckoutFee } = r.quote
  const dropped = nightly.filter((night) => !night.charged).length
  // Lấy dòng từ đơn mới nhất: máy chủ báo số liệu đã đổi thì hộp thoại đang mở thấy số mới
  const voidingLine = voiding && r.addons.find((line) => line.lineId === voiding.lineId)

  return (
    <Card title="Kỳ ở & dịch vụ">
      <section aria-labelledby="folio-nights">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="folio-nights" className="m-0 text-sm font-semibold text-ink">
            Giá từng đêm
          </h3>
          {canEdit && (
            <Button size="small" icon={<CalendarOutlined aria-hidden="true" />} onClick={onChangeStay}>
              Đổi ngày trả
            </Button>
          )}
        </div>
        {nightly.length > 0 ? (
          <NightlyPrices nights={nightly} className={nightly.length > 6 ? 'sm:grid sm:grid-cols-2 sm:gap-x-8' : undefined} />
        ) : (
          <p className="m-0 text-sm text-muted">Đơn này không lưu giá từng đêm.</p>
        )}
        {dropped > 0 && (
          <p className="mt-2 mb-0 text-sm text-body">
            Đã bỏ {dropped} đêm khi rút ngắn kỳ ở.{' '}
            {earlyCheckoutFee > 0 ? (
              <>
                Phí trả phòng sớm giữ lại: <span className="font-semibold text-ink">{formatVND(earlyCheckoutFee)}</span>.
              </>
            ) : (
              'Không giữ lại phí trả phòng sớm.'
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="folio-addons" className="mt-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="folio-addons" className="m-0 text-sm font-semibold text-ink">
            Dịch vụ thêm
          </h3>
          {canEdit && (
            <Button
              size="small"
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => setAdding((prev) => ({ open: true, key: prev.key + 1 }))}
            >
              Thêm dịch vụ
            </Button>
          )}
        </div>
        {r.addons.length === 0 ? (
          <p className="m-0 text-sm text-muted">Chưa dùng dịch vụ nào.</p>
        ) : (
          <ul className="m-0 list-none p-0 text-sm">
            {r.addons.map((line) => (
              <li key={line.lineId} className="flex items-start justify-between gap-3 border-b border-line py-2">
                <div className="min-w-0">
                  <div>
                    <span className={line.voided ? 'text-muted line-through' : 'font-medium text-ink'}>{addonName(line)}</span>
                    {line.voided && (
                      <Tag color="red" className="ml-2!">
                        Đã huỷ
                      </Tag>
                    )}
                  </div>
                  <div className={line.voided ? 'text-xs text-muted line-through' : 'text-xs text-muted'}>{addonDetail(line)}</div>
                  {line.voided && (
                    <div className="text-xs break-words text-body">
                      Huỷ bởi {line.voidedBy ?? 'không rõ'} · Lý do: {line.voidReason ?? 'không ghi'}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={
                      line.voided
                        ? 'whitespace-nowrap text-muted line-through lining-nums tabular-nums'
                        : 'font-medium whitespace-nowrap text-ink lining-nums tabular-nums'
                    }
                  >
                    {formatVND(line.amount)}
                  </span>
                  {canVoid && !line.voided && (
                    <Button
                      size="small"
                      danger
                      aria-label={`Huỷ dịch vụ ${addonName(line)}`}
                      onClick={() => setVoiding((prev) => ({ lineId: line.lineId, open: true, key: (prev?.key ?? 0) + 1 }))}
                    >
                      Huỷ
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {adding.key > 0 && (
        <AddAddonModal
          key={`add-${adding.key}`}
          reservation={r}
          open={adding.open}
          onClose={() => setAdding((prev) => ({ ...prev, open: false }))}
        />
      )}
      {voiding && voidingLine && (
        <VoidAddonModal
          key={`void-${voiding.key}`}
          reservation={r}
          line={voidingLine}
          open={voiding.open}
          onClose={() => setVoiding((prev) => (prev ? { ...prev, open: false } : prev))}
        />
      )}
    </Card>
  )
}
