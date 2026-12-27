import { Alert, DatePicker, Form, Input, Radio, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useReservationActions } from '@/api/mutations'
import { useStayQuote } from '@/api/queries'
import { FolioTotals } from '@/components/FolioTotals'
import { MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { useFolioSubmit } from '@/hooks/useFolioSubmit'
import type { Reservation } from '@/types/reservation'
import { amountRules } from '@/utils/cashier'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND } from '@/utils/money'
import { earliestCheckOut, earlyNights, EXTEND_NIGHTS_MAX, isFreeCancel, overdueNights } from '@/utils/reservationRules'
import { addDays, DATE_FORMAT, formatDate, formatStayDate } from '@/utils/stay'

/** Cách tính phần đêm chưa ở khi rút ngắn. */
type FeeMode = 'full' | 'none' | 'partial'

interface Values {
  checkOut?: string
  feeMode: FeeMode
  keepAmount?: number
  reason?: string
}

/** Đêm đầu → đêm cuối của khoảng [from, to). */
const nightRange = (from: string, to: string) => {
  const last = addDays(to, -1)
  return from === last ? `đêm ${formatDate(from)}` : `đêm ${formatDate(from)} đến đêm ${formatDate(last)}`
}

/**
 * Đổi ngày trả phòng: gia hạn (đêm thêm theo giá hiện hành) hoặc rút ngắn (thu đủ / hoàn / giữ lại một phần).
 * Mọi con số lấy từ `stay/quote` của máy chủ. Cha đặt `key` mới mỗi lần mở.
 */
export function ChangeStayModal({
  reservation: r,
  open,
  leaving = false,
  onClose,
}: {
  reservation: Reservation
  open: boolean
  /** Mở từ nút "Trả phòng" khi khách về sớm hoặc ở quá ngày: chọn sẵn hôm nay. */
  leaving?: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<Values>()
  const actions = useReservationActions()
  const submitFolio = useFolioSubmit(r)

  const minDate = earliestCheckOut(r)
  const maxDate = addDays(r.checkOut, EXTEND_NIGHTS_MAX)
  const freeWindow = isFreeCancel(r)
  const early = earlyNights(r)
  const overdue = overdueNights(r)

  const checkOut = Form.useWatch('checkOut', form) as string | undefined
  // Ô chỉ hiện khi rút ngắn; chưa hiện thì dùng mặc định theo chính sách của gói
  const defaultMode: FeeMode = freeWindow ? 'none' : 'full'
  const feeMode = (Form.useWatch('feeMode', form) as FeeMode | undefined) ?? defaultMode
  const keepAmount = Form.useWatch('keepAmount', form) as number | null | undefined
  const quote = useStayQuote(r.code, checkOut && checkOut !== r.checkOut ? checkOut : null)
  const q = quote.data
  const soldOut = q?.direction === 'extend' && q.availableUnits !== null && q.availableUnits < 1
  const shorten = q?.direction === 'shorten'
  const removed = q?.removedValue ?? 0
  const earlyFee = !shorten || removed === 0 || feeMode === 'none' ? 0 : feeMode === 'partial' ? (keepAmount ?? 0) : removed
  const finalTotal = (q?.newTotal ?? 0) + earlyFee
  // Dịch vụ tính một lần hẹn sau ngày trả mới: máy chủ không tự huỷ
  const laterAddons = shorten
    ? r.addons.filter((a) => !a.voided && a.priceUnit === 'per_stay' && a.fromDate !== null && a.fromDate > q.newCheckOut)
    : []
  const perNightAddons = r.addons.filter((a) => !a.voided && a.priceUnit === 'per_night')

  return (
    <MoneyModal<Values>
      open={open}
      title={`Đổi ngày trả · ${r.code}`}
      form={form}
      width={560}
      initialValues={{ checkOut: leaving && (early > 0 || overdue > 0) && minDate <= maxDate ? minDate : undefined, feeMode: defaultMode }}
      onClose={onClose}
      canProceed={!checkOut || checkOut === r.checkOut || (quote.isSuccess && !quote.isFetching && !soldOut)}
      onSubmit={async (values) => {
        if (!q || !checkOut) throw new Error('Chưa tính được số tiền, vui lòng thử lại.')
        await submitFolio({
          currentTotal: q.currentTotal,
          expectedTotal: finalTotal,
          applied: (fresh) => fresh.checkOut === checkOut && fresh.quote.total === finalTotal,
          freshTotal: async (latest) => {
            // Người khác đã đổi đúng sang ngày này: không còn gì để tính
            if (latest?.checkOut === checkOut) return undefined
            const fresh = (await quote.refetch()).data
            // "Thu đủ" giữ lại đúng phần giảm mới; số tự nhập thì giữ nguyên số đã nhập
            return fresh && fresh.newTotal + (shorten && feeMode === 'full' ? fresh.removedValue : earlyFee)
          },
          send: () =>
            actions.changeStay.mutateAsync({
              code: r.code,
              input: {
                checkOut,
                expectedTotal: finalTotal,
                reason: values.reason?.trim() || undefined,
                ...(shorten ? { earlyFee } : {}),
              },
            }),
        })
      }}
      confirmText={q ? `Đổi ngày trả · tổng mới ${formatVND(finalTotal)}` : 'Đổi ngày trả'}
      review={(v) =>
        q && (
          <MoneyReview
            action={
              shorten
                ? `Rút ngắn ${Math.abs(q.nightsDelta)} đêm · trả phòng ${formatStayDate(q.newCheckOut)}`
                : `Gia hạn ${Math.abs(q.nightsDelta)} đêm · trả phòng ${formatStayDate(q.newCheckOut)}`
            }
            amount={null}
            details={[
              { label: 'Khách', value: r.guest.fullName },
              { label: 'Ngày trả cũ', value: formatStayDate(q.oldCheckOut) },
              ...(shorten
                ? [
                    { label: 'Phần đêm bỏ', value: formatVND(removed) },
                    { label: 'Giữ lại', value: formatVND(earlyFee) },
                  ]
                : []),
              ...(v.reason?.trim() ? [{ label: 'Lý do', value: v.reason.trim() }] : []),
            ]}
            note={
              <div className="border-t border-line pt-3">
                <FolioTotals currentTotal={q.currentTotal} newTotal={finalTotal} net={q.netPaid} />
              </div>
            }
          />
        )
      }
    >
      {leaving && overdue > 0 && (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title={`Khách ở quá ngày trả ${overdue} đêm.`}
          description="Lưu ngày trả mới để tính tiền đêm ở thêm, thu phần còn thiếu rồi mới bấm “Trả phòng”."
        />
      )}
      {leaving && early > 0 && (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title={`Khách trả phòng sớm ${early} đêm.`}
          description="Đổi ngày trả và chọn cách tính phần chưa ở trước, lưu xong mới bấm “Trả phòng”."
        />
      )}
      {/* Enter trong ô ngày chỉ chọn ngày, không gửi form khi chưa có số tính thử của ngày mới */}
      <div onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}>
        <Form.Item
          name="checkOut"
          label="Ngày trả phòng mới"
          extra={`Hiện tại: ${formatStayDate(r.checkOut)} (${r.nights} đêm). Gia hạn tối đa ${EXTEND_NIGHTS_MAX} đêm mỗi lần.`}
          getValueProps={toPicker}
          normalize={fromPicker}
          rules={[
            { required: true, message: 'Chọn ngày trả phòng mới' },
            {
              validator: (_, value?: string) =>
                value === r.checkOut ? Promise.reject(new Error('Chọn ngày khác ngày trả hiện tại')) : Promise.resolve(),
            },
          ]}
        >
          <DatePicker
            format="DD/MM/YYYY"
            className="w-full"
            defaultPickerValue={dayjs(r.checkOut)}
            disabledDate={(date) => {
              const day = date.format(DATE_FORMAT)
              return day < minDate || day > maxDate || day === r.checkOut
            }}
          />
        </Form.Item>
      </div>

      <div aria-live="polite">
        {!checkOut || checkOut === r.checkOut ? (
          <p className="m-0 text-sm text-muted">Chọn ngày để xem tiền thay đổi.</p>
        ) : quote.isError ? (
          <QueryError error={quote.error} onRetry={() => quote.refetch()} />
        ) : !q || quote.isFetching ? (
          <Skeleton active title={false} paragraph={{ rows: 5 }} />
        ) : (
          <div className="mb-4 rounded-[4px] bg-mist px-4 py-4 text-sm">
            <div className="font-semibold text-ink">
              {shorten
                ? `Bỏ ${Math.abs(q.nightsDelta)} đêm: ${nightRange(q.newCheckOut, q.oldCheckOut)}`
                : `Thêm ${Math.abs(q.nightsDelta)} đêm: ${nightRange(q.oldCheckOut, q.newCheckOut)}`}
            </div>
            <ul className="mt-2 mb-0 flex list-none flex-col gap-1.5 p-0 lining-nums tabular-nums">
              {q.lines.map((line, index) => (
                <li key={`${index}-${line.label}`} className="flex justify-between gap-4">
                  <span className="min-w-0">{line.label}</span>
                  <span className="whitespace-nowrap text-ink">{formatVND(line.amount)}</span>
                </li>
              ))}
              {shorten && (
                <li className="flex justify-between gap-4 font-semibold text-ink">
                  <span>Tiền giảm được nếu không thu phần chưa ở</span>
                  <span className="whitespace-nowrap">{formatVND(removed)}</span>
                </li>
              )}
            </ul>
            {q.promoNote && <p className="mt-2 mb-0">{q.promoNote}</p>}
            {q.availableUnits !== null && !soldOut && <p className="mt-2 mb-0">Còn {q.availableUnits} phòng trống cho các đêm thêm.</p>}
            {!shorten && perNightAddons.length > 0 && (
              <p className="mt-2 mb-0">
                Dịch vụ theo đêm ({perNightAddons.map((a) => a.name).join(', ')}) không tự kéo dài. Khách dùng tiếp thì bấm “Thêm dịch vụ”.
              </p>
            )}
            {laterAddons.length > 0 && (
              <Alert
                type="warning"
                showIcon
                className="mt-3"
                title={`${laterAddons.map((a) => `${a.name} (${formatDate(a.fromDate ?? '')})`).join(', ')}: ngày dùng sau ngày trả mới nhưng vẫn tính tiền.`}
                description="Khách không dùng nữa thì huỷ dòng dịch vụ đó ở “Kỳ ở & dịch vụ”."
              />
            )}
            {soldOut && (
              <Alert
                type="error"
                showIcon
                className="mt-3"
                title="Hết phòng hạng này trong các đêm thêm, không gia hạn được."
                description="Chọn ngày trả sớm hơn, hoặc chuyển đơn sang hạng còn phòng bằng nút đổi hạng ở thẻ “Lưu trú” rồi gia hạn."
              />
            )}
          </div>
        )}
      </div>

      {q && !quote.isFetching && shorten && removed > 0 && (
        <>
          <Form.Item
            name="feeMode"
            label="Tiền phần chưa ở"
            extra={
              freeWindow
                ? 'Đơn còn trong hạn huỷ miễn phí.'
                : r.refundable
                  ? 'Đã quá hạn huỷ miễn phí nên mặc định thu đủ. Hoàn hay không do quản lý quyết định.'
                  : 'Gói không hoàn huỷ nên mặc định thu đủ. Hoàn hay không do quản lý quyết định.'
            }
            rules={[{ required: true, message: 'Chọn cách tính phần chưa ở' }]}
          >
            <Radio.Group
              className="flex! flex-col gap-2"
              options={[
                { value: 'full', label: `Thu đủ (giữ lại ${formatVND(removed)})` },
                { value: 'none', label: `Hoàn toàn bộ phần chưa ở (${formatVND(removed)})` },
                { value: 'partial', label: 'Giữ lại một phần' },
              ]}
            />
          </Form.Item>
          {feeMode === 'partial' && (
            <Form.Item
              name="keepAmount"
              label="Số tiền giữ lại"
              rules={amountRules(removed, 'Không giữ lại quá tiền phần chưa ở')}
              extra={`Ghi thành “Phí trả phòng sớm” trong đơn và hoá đơn. Tối đa ${formatVND(removed)}.`}
            >
              <MoneyInput />
            </Form.Item>
          )}
        </>
      )}

      {q && !quote.isFetching && !soldOut && (
        <>
          <div className="mb-4 rounded-[4px] border border-line px-4 py-3" aria-live="polite">
            <FolioTotals currentTotal={q.currentTotal} newTotal={finalTotal} net={q.netPaid} />
          </div>
          <Form.Item name="reason" label="Lý do" rules={[{ max: 200, message: 'Tối đa 200 ký tự' }]}>
            <Input maxLength={200} placeholder="Không bắt buộc. Ví dụ: Khách về sớm vì việc gia đình" />
          </Form.Item>
        </>
      )}
    </MoneyModal>
  )
}
