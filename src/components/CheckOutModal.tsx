import { Alert, Form, Input, Radio, Skeleton } from 'antd'
import { useCollectAndCheckOut } from '@/api/desk'
import { useReservationActions } from '@/api/mutations'
import { usePayments, useStayQuote } from '@/api/queries'
import { CounterMethodFields, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { CounterCollectMethod } from '@/types/reservation'
import { COUNTER_METHOD_LABELS, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'
import { overdueNights } from '@/utils/reservationRules'
import { formatStayDate, todayISO } from '@/utils/stay'

export interface CheckOutTarget {
  code: string
  guestName: string
  checkOut: string
  roomNumber?: string
}

interface Values {
  /** Chỉ hỏi khi khách ở quá ngày trả: tính tiền đêm ở thêm hay không. */
  overdueMode?: 'charge' | 'waive'
  waiveReason?: string
  /** Chỉ hỏi khi khách còn thiếu tiền. */
  method?: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
}

/**
 * Trả phòng, dùng chung cho chi tiết đơn, sơ đồ phòng và tổng quan. Khách còn thiếu tiền thì thu luôn ở đây: máy chủ ghi
 * thu và trả phòng cùng lúc, hỏng một việc thì việc kia cũng không ghi.
 * Khách ở quá ngày trả thì phải chọn tính tiền đêm ở thêm (cộng vào số thu) hoặc không tính kèm lý do.
 */
export function CheckOutModal({
  target,
  open,
  onClose,
  onExtend,
  onDone,
}: {
  target: CheckOutTarget
  open: boolean
  onClose: () => void
  /** Mở “Đổi ngày trả” của đơn khi không gộp được việc tính đêm ở thêm vào đây. */
  onExtend: (code: string) => void
  onDone?: () => void
}) {
  const { code } = target
  const can = useCan()
  const canView = can('invoice:view')
  const canExtend = can('reservation:update')
  const canCollect = canView && can('reservation:confirm-payment')
  const ledger = usePayments(canView ? code : '')
  const actions = useReservationActions()
  const collect = useCollectAndCheckOut()
  const [form] = Form.useForm<Values>()
  const mode = Form.useWatch('overdueMode', form) as Values['overdueMode']
  const overdue = overdueNights({ status: 'checked_in', checkOut: target.checkOut })
  const charging = overdue > 0 && mode === 'charge'
  const stay = useStayQuote(code, charging ? todayISO() : null)
  const owed = ledger.data?.balanceDue ?? 0
  const due = charging ? (stay.data ? stay.data.newTotal - stay.data.netPaid : 0) : owed
  // Không thu ở đây được (thiếu quyền, hoặc khách đã trả trước cả đêm thêm) thì đổi ngày trả ở đơn như trước
  const extendFirst = charging && (!canCollect || (stay.isSuccess && due <= 0) || stay.isError)
  const collecting = due > 0 && canCollect && !extendFirst
  const blockedByDue = !charging && due > 0 && !canCollect
  const ready = (!canView || ledger.isSuccess) && !blockedByDue && (!charging || extendFirst || (stay.isSuccess && !stay.isFetching))

  return (
    <MoneyModal<Values>
      open={open}
      title={`Trả phòng${target.roomNumber ? ` ${target.roomNumber}` : ''} · ${target.guestName}`}
      form={form}
      onClose={onClose}
      initialValues={{ method: 'cash' }}
      skipReview={!collecting}
      review={(v) => (
        <MoneyReview
          action={`Thu của khách · ${COUNTER_METHOD_LABELS[v.method ?? 'cash']} · rồi trả phòng${target.roomNumber ? ` ${target.roomNumber}` : ''}`}
          amount={due}
          details={[
            { label: 'Khách', value: target.guestName },
            { label: 'Đơn', value: code },
            ...referenceDetail(v.method, v.reference, v.sharedReference),
            ...(charging && stay.data ? [{ label: 'Đêm ở thêm', value: `${overdue} đêm, tổng đơn thành ${formatVND(stay.data.newTotal)}` }] : []),
            ...(v.overdueMode === 'waive' ? [{ label: 'Không tính đêm thêm', value: v.waiveReason?.trim() }] : []),
          ]}
        />
      )}
      confirmText={collecting ? () => `Thu ${formatVND(due)} và trả phòng` : extendFirst ? 'Sang đổi ngày trả' : 'Trả phòng'}
      canProceed={ready}
      onSubmit={async (values, requestId) => {
        if (extendFirst) {
          onExtend(code)
          return
        }
        const waiveReason = overdue > 0 && !charging ? values.waiveReason?.trim() : undefined
        if (collecting) {
          try {
            await collect.mutateAsync({
              code,
              waiveReason,
              extendedTotal: charging ? stay.data?.newTotal : undefined,
              collect: {
                method: values.method ?? 'cash',
                reference: values.reference?.trim() || undefined,
                sharedReference: sharedFlag(values.method, values.sharedReference),
                amount: due,
                requestId,
              },
            })
          } catch (error) {
            // Số tiền trên màn có thể đã cũ (người khác vừa thu, giá đêm vừa đổi): lấy lại để lần bấm sau đúng số
            void ledger.refetch()
            if (charging) void stay.refetch()
            throw error
          }
        } else {
          await actions.checkOut.mutateAsync({ code, input: waiveReason ? { waiveReason } : {} })
        }
        onDone?.()
      }}
    >
      {canView && ledger.isError ? (
        <QueryError error={ledger.error} onRetry={() => ledger.refetch()} />
      ) : canView && !ledger.isSuccess ? (
        <Skeleton active paragraph={{ rows: 2 }} title={false} />
      ) : (
        <>
          <p className="mt-0 mb-4 text-sm text-body">
            Đơn {code}, ngày trả {formatStayDate(target.checkOut)}. Trả phòng xong, phòng chuyển sang cần dọn và hoá đơn tự phát hành.
          </p>
          {overdue > 0 && (
            <>
              <Alert type="warning" showIcon className="mb-4" title={`Khách đã ở quá ngày trả ${overdue} đêm, chưa tính tiền.`} />
              <Form.Item name="overdueMode" label="Đêm ở thêm" rules={[{ required: true, message: 'Chọn cách tính đêm ở thêm' }]}>
                <Radio.Group
                  className="flex! flex-col gap-2"
                  options={[
                    {
                      value: 'charge',
                      disabled: !canExtend,
                      label: (
                        <span>
                          <span className="font-medium text-ink">Tính tiền {overdue} đêm ở thêm</span>
                          <span className="block text-xs text-muted">
                            {canExtend
                              ? 'Ngày trả đổi thành hôm nay, cộng tiền đêm thêm vào số phải thu.'
                              : 'Cần quyền sửa đặt phòng, nhờ quản lý thực hiện.'}
                          </span>
                        </span>
                      ),
                    },
                    {
                      value: 'waive',
                      label: (
                        <span>
                          <span className="font-medium text-ink">Không tính thêm</span>
                          <span className="block text-xs text-muted">Bắt buộc ghi lý do, lưu vào lịch sử đơn kèm tên bạn.</span>
                        </span>
                      ),
                    },
                  ]}
                />
              </Form.Item>
              {mode === 'waive' && (
                <Form.Item
                  name="waiveReason"
                  label="Lý do không tính thêm"
                  rules={[{ required: true, whitespace: true, message: 'Nhập lý do không tính tiền đêm ở thêm' }]}
                >
                  <Input.TextArea rows={2} maxLength={200} showCount placeholder="Ví dụ: Khách đã đi đúng ngày, lễ tân quên bấm trả phòng" />
                </Form.Item>
              )}
            </>
          )}
          {charging && stay.isError && (
            <Alert
              type="error"
              showIcon
              title={stay.error.message}
              description="Chưa tính được tiền đêm ở thêm. Sang “Đổi ngày trả” của đơn để xử lý."
            />
          )}
          {charging && !extendFirst && !stay.isSuccess && <Skeleton active paragraph={{ rows: 2 }} title={false} />}
          {collecting && (
            <>
              <div className="mb-4">
                <div className="text-sm text-muted">Khách còn phải trả</div>
                <div className="text-[28px] leading-tight font-bold text-ink lining-nums tabular-nums">{formatVND(due)}</div>
                <div className="text-sm text-muted lining-nums tabular-nums">
                  {charging && stay.data
                    ? `Gồm ${formatVND(stay.data.newTotal - stay.data.currentTotal)} cho ${overdue} đêm ở thêm. Tổng đơn mới ${formatVND(stay.data.newTotal)}, đã thu ${formatVND(stay.data.netPaid)}.`
                    : `Tổng đơn ${formatVND(ledger.data?.total ?? 0)}, đã thu ${formatVND(ledger.data?.net ?? 0)}. Trả phòng phải thu đủ.`}
                </div>
                {charging && stay.data?.promoNote && <div className="mt-1 text-sm text-body">{stay.data.promoNote}</div>}
              </div>
              <CounterMethodFields kind="payment" />
            </>
          )}
          {blockedByDue && (
            <Alert
              type="error"
              showIcon
              title={`Khách còn thiếu ${formatVND(due)}.`}
              description="Bạn chưa có quyền thu tiền. Nhờ người có quyền thu đủ rồi mới trả phòng."
            />
          )}
        </>
      )}
    </MoneyModal>
  )
}
