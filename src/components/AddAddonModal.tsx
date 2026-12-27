import { Alert, DatePicker, Form, Input, InputNumber, Select, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useReservationActions } from '@/api/mutations'
import { useAddonLineQuote, useAddons, usePayments } from '@/api/queries'
import { FolioTotals } from '@/components/FolioTotals'
import { MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { useFolioSubmit } from '@/hooks/useFolioSubmit'
import type { AddonLineInput, Reservation } from '@/types/reservation'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND } from '@/utils/money'
import { ADDON_UNITS_MAX, isAddonUnits } from '@/utils/reservationRules'
import { DATE_FORMAT, formatDate, todayISO } from '@/utils/stay'

interface Values {
  addonId: string
  units: number
  serviceDate: string
  nights?: number | null
  note?: string
}

/** Thêm dịch vụ vào đơn đang mở: tính thử qua máy chủ, xem tổng cũ → mới rồi mới ghi. Cha đặt `key` mới mỗi lần mở. */
export function AddAddonModal({ reservation: r, open, onClose }: { reservation: Reservation; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<Values>()
  const catalog = useAddons()
  const ledger = usePayments(r.code)
  const actions = useReservationActions()
  const submitFolio = useFolioSubmit(r)

  const today = todayISO()
  // Khách đang ở: không ghi dịch vụ lùi về trước hôm nay; chưa nhận phòng: tính từ ngày nhận phòng
  const firstDate = r.status === 'checked_in' && today > r.checkIn ? today : r.checkIn
  const overstayed = firstDate > r.checkOut

  const addons = catalog.data?.filter((item) => item.active) ?? []
  const addonId = Form.useWatch('addonId', form) as string | undefined
  const units = Form.useWatch('units', form) as number | null | undefined
  const serviceDate = Form.useWatch('serviceDate', form) as string | undefined
  const nights = Form.useWatch('nights', form) as number | null | undefined
  const perNight = addons.find((item) => item.id === addonId)?.unit === 'per_night'
  const nightsLeft = serviceDate ? Math.max(0, dayjs(r.checkOut).diff(dayjs(serviceDate), 'day')) : 0
  const nightsValid = !perNight || (nightsLeft > 0 && (nights == null || (Number.isInteger(nights) && nights >= 1 && nights <= nightsLeft)))

  const input: AddonLineInput | null =
    addonId && isAddonUnits(units) && serviceDate && nightsValid
      ? { addonId, units, serviceDate, ...(perNight && nights != null ? { nights } : {}) }
      : null
  const quote = useAddonLineQuote(r.code, input)
  const q = input ? quote.data : undefined

  return (
    <MoneyModal<Values>
      open={open}
      title={`Thêm dịch vụ · ${r.code}`}
      form={form}
      initialValues={{ units: 1, serviceDate: firstDate }}
      onClose={onClose}
      // Chưa điền đủ thì vẫn cho bấm để hiện lỗi cạnh ô; đã đủ thì phải có số tính thử mới của máy chủ
      canProceed={!overstayed && (input === null || (quote.isSuccess && !quote.isFetching))}
      onSubmit={async (values, requestId) => {
        if (!input || !q) throw new Error('Chưa tính được số tiền, vui lòng thử lại.')
        await submitFolio({
          currentTotal: q.currentTotal,
          expectedTotal: q.newTotal,
          applied: (fresh) => fresh.addons.length > r.addons.length && fresh.quote.total === q.newTotal,
          freshTotal: async () => (await quote.refetch()).data?.newTotal,
          send: () =>
            actions.addAddon.mutateAsync({
              code: r.code,
              input: { ...input, expectedTotal: q.newTotal, note: values.note?.trim() || undefined, requestId },
            }),
        })
      }}
      confirmText={q ? `Thêm dịch vụ · ${formatVND(q.amount)}` : 'Thêm dịch vụ'}
      review={(v) =>
        q && (
          <MoneyReview
            action={`Thêm ${q.name} vào đơn ${r.code}`}
            amount={q.amount}
            tone="none"
            details={[
              { label: 'Khách', value: r.guest.fullName },
              { label: 'Số lượng tính tiền', value: `${q.quantity} × ${formatVND(q.unitPrice)}` },
              { label: q.priceUnit === 'per_night' ? 'Bắt đầu dùng' : 'Ngày dùng', value: formatDate(v.serviceDate) },
              ...(v.note?.trim() ? [{ label: 'Ghi chú', value: v.note.trim() }] : []),
            ]}
            note={
              <div className="border-t border-line pt-3">
                <FolioTotals currentTotal={q.currentTotal} newTotal={q.newTotal} net={ledger.data?.net} />
              </div>
            }
          />
        )
      }
    >
      {overstayed ? (
        <Alert
          type="warning"
          showIcon
          title={`Kỳ ở đã hết từ ${formatDate(r.checkOut)}.`}
          description="Bấm “Đổi ngày trả” để gia hạn trước, rồi mới thêm dịch vụ."
        />
      ) : catalog.isError ? (
        <QueryError error={catalog.error} onRetry={() => catalog.refetch()} />
      ) : (
        <>
          <Form.Item name="addonId" label="Dịch vụ" rules={[{ required: true, message: 'Chọn dịch vụ' }]}>
            <Select
              loading={catalog.isPending}
              placeholder="Chọn dịch vụ đang bán"
              notFoundContent={catalog.isPending ? 'Đang tải…' : 'Chưa có dịch vụ nào đang bán'}
              options={addons.map((item) => ({
                value: item.id,
                label: `${item.name} · ${formatVND(item.price)}${item.unit === 'per_night' ? ' / đêm' : ''}`,
              }))}
            />
          </Form.Item>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item
              name="units"
              label="Số lượng"
              required
              rules={[
                {
                  validator: (_, value?: number | null) =>
                    isAddonUnits(value) ? Promise.resolve() : Promise.reject(new Error(`Số lượng từ 1 đến ${ADDON_UNITS_MAX}`)),
                },
              ]}
            >
              <InputNumber<number> precision={0} inputMode="numeric" className="w-full!" />
            </Form.Item>
            {/* Enter trong ô ngày chỉ chọn ngày, không gửi form khi chưa có số tính thử của ngày mới */}
            <div onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}>
              <Form.Item
                name="serviceDate"
                label={perNight ? 'Dùng từ ngày' : 'Ngày dùng'}
                getValueProps={toPicker}
                normalize={fromPicker}
                dependencies={['addonId']}
                rules={[
                  { required: true, message: 'Chọn ngày dùng' },
                  {
                    validator: (_, value?: string) =>
                      perNight && value && value >= r.checkOut
                        ? Promise.reject(new Error(`Dịch vụ theo đêm phải bắt đầu trước ngày trả phòng ${formatDate(r.checkOut)}`))
                        : Promise.resolve(),
                  },
                ]}
              >
                <DatePicker
                  format="DD/MM/YYYY"
                  className="w-full"
                  disabledDate={(date) => {
                    const day = date.format(DATE_FORMAT)
                    return day < firstDate || day > r.checkOut
                  }}
                />
              </Form.Item>
            </div>
          </div>
          {perNight && nightsLeft > 0 && (
            <Form.Item
              name="nights"
              label="Số đêm"
              dependencies={['serviceDate']}
              extra={`Bỏ trống = cả ${nightsLeft} đêm đến ngày trả phòng ${formatDate(r.checkOut)}.`}
              rules={[
                {
                  validator: (_, value?: number | null) =>
                    value == null || (value >= 1 && value <= nightsLeft)
                      ? Promise.resolve()
                      : Promise.reject(new Error(`Số đêm từ 1 đến ${nightsLeft}`)),
                },
              ]}
            >
              <InputNumber<number> precision={0} inputMode="numeric" className="w-full!" placeholder={String(nightsLeft)} />
            </Form.Item>
          )}
          <Form.Item name="note" label="Ghi chú" rules={[{ max: 200, message: 'Tối đa 200 ký tự' }]}>
            <Input maxLength={200} placeholder="Không bắt buộc" />
          </Form.Item>

          <div aria-live="polite">
            {!input ? (
              <p className="m-0 text-sm text-muted">Chọn dịch vụ, số lượng và ngày dùng để xem số tiền.</p>
            ) : quote.isError ? (
              <QueryError error={quote.error} onRetry={() => quote.refetch()} />
            ) : !q || quote.isFetching ? (
              <Skeleton active title={false} paragraph={{ rows: 4 }} />
            ) : (
              <div className="rounded-[4px] bg-mist px-4 py-4">
                <div className="mb-3 flex items-baseline justify-between gap-4 text-sm lining-nums tabular-nums">
                  <span>
                    {q.name}: {q.quantity} × {formatVND(q.unitPrice)}
                    {q.priceUnit === 'per_night' && <span className="text-muted"> ({q.units} × {q.quantity / q.units} đêm)</span>}
                  </span>
                  <span className="font-semibold whitespace-nowrap text-ink">{formatVND(q.amount)}</span>
                </div>
                <div className="border-t border-line pt-3">
                  <FolioTotals currentTotal={q.currentTotal} newTotal={q.newTotal} net={ledger.data?.net} />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </MoneyModal>
  )
}
