import { Alert, Form, Skeleton } from 'antd'
import { useReservationActions } from '@/api/mutations'
import { usePayments } from '@/api/queries'
import { CounterMethodFields, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import type { CounterCollectMethod } from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'

export interface ConfirmPaymentTarget {
  code: string
  guestName: string
}

interface Values {
  amount?: number
  method: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
}

/**
 * Thu tiền của đơn: mặc định đúng số "còn phải thu"; sửa nhỏ hơn thì ghi là đặt cọc / thu một phần, đơn vẫn giữ phòng.
 * Số tiền lấy từ sổ của đơn (máy chủ tính), không lấy tổng đơn — đơn đã thu một phần chỉ ghi phần còn thiếu.
 * Cha đặt `key` mới mỗi lần mở để có requestId mới (xem hooks/useConfirmPayment).
 */
export function ConfirmPaymentModal({
  target,
  open,
  onClose,
}: {
  target: ConfirmPaymentTarget
  open: boolean
  onClose: () => void
}) {
  const { code } = target
  const ledger = usePayments(code)
  const actions = useReservationActions()
  const [form] = Form.useForm<Values>()
  const due = ledger.data?.balanceDue ?? 0
  const ready = ledger.isSuccess
  const amount = Form.useWatch('amount', form) as number | null | undefined
  const left = typeof amount === 'number' && amount > 0 && amount < due ? due - amount : 0

  return (
    <MoneyModal<Values>
      open={open}
      title={`Thu tiền · ${code}`}
      form={form}
      initialValues={{ method: 'cash' }}
      onClose={onClose}
      canProceed={ready}
      onSubmit={async (values, requestId) => {
        if (!ready) throw new Error('Chưa tải được sổ thu của đơn, vui lòng thử lại.')
        await actions.confirmPayment.mutateAsync({
          code,
          input:
            due > 0
              ? {
                  method: values.method,
                  reference: values.reference?.trim() || undefined,
                  sharedReference: sharedFlag(values.method, values.sharedReference),
                  amount: values.amount,
                  requestId,
                }
              : { requestId },
        })
      }}
      confirmText={(v) => (due > 0 ? `Xác nhận đã thu ${formatVND(v.amount ?? due)}` : 'Xác nhận đã thanh toán')}
      review={(v) => (
        <MoneyReview
          action={
            due > 0
              ? `Thu của khách · ${COUNTER_METHOD_LABELS[v.method]} · đơn ${code}`
              : `Đơn ${code} đã đủ tiền trong sổ, chỉ chuyển trạng thái sang đã thanh toán`
          }
          amount={due > 0 ? (v.amount ?? due) : null}
          details={[
            { label: 'Khách', value: target.guestName },
            ...(due > 0 ? referenceDetail(v.method, v.reference, v.sharedReference) : []),
            ...(ledger.data ? [{ label: 'Tổng đơn', value: formatVND(ledger.data.total) }] : []),
            ...(ledger.data && ledger.data.net > 0 ? [{ label: 'Đã thu trước', value: formatVND(ledger.data.net) }] : []),
            ...(due > 0 ? [{ label: 'Còn phải thu sau khi ghi', value: formatVND(due - (v.amount ?? due)) }] : []),
          ]}
        />
      )}
    >
      {ledger.isError ? (
        <QueryError error={ledger.error} onRetry={() => ledger.refetch()} />
      ) : !ready ? (
        <Skeleton active paragraph={{ rows: 3 }} title={false} />
      ) : (
        <>
          <div className="mb-4">
            <div className="text-sm text-muted">Số còn phải thu của {target.guestName}</div>
            <div className="text-[28px] leading-tight font-bold text-ink lining-nums tabular-nums">{formatVND(due)}</div>
            {ledger.data.net > 0 && (
              <div className="text-sm text-muted">
                Tổng đơn {formatVND(ledger.data.total)}, đã thu trước {formatVND(ledger.data.net)}.
              </div>
            )}
          </div>
          {due > 0 ? (
            <>
              <Form.Item
                name="amount"
                label="Số tiền thu lần này"
                initialValue={due}
                rules={amountRules(due, 'Không thu quá số còn phải thu')}
                extra={
                  left > 0
                    ? `Khách trả trước một phần, còn ${formatVND(left)} thu sau. Trả phòng phải thu đủ.`
                    : 'Khách đặt cọc hoặc trả một phần thì sửa số tiền này.'
                }
              >
                <MoneyInput />
              </Form.Item>
              <CounterMethodFields kind="payment" />
            </>
          ) : (
            <Alert type="success" showIcon title="Sổ của đơn đã đủ tiền, không ghi thêm dòng thu nào." />
          )}
        </>
      )}
    </MoneyModal>
  )
}

