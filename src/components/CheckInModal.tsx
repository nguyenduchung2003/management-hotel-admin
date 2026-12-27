import { Alert, Button, Checkbox, Form, Modal, Radio, Skeleton } from 'antd'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCollectAndCheckIn } from '@/api/desk'
import { useReservationActions } from '@/api/mutations'
import { usePayments, useRoomBoard } from '@/api/queries'
import { StayGuestList } from '@/components/guests/StayGuestList'
import { CounterMethodFields, MoneyError, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { CounterCollectMethod } from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, newRequestId, referenceDetail, sharedFlag } from '@/utils/cashier'
import { freeUnits } from '@/utils/freeUnits'
import { formatVND } from '@/utils/money'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { blockRange } from '@/utils/roomBlocks'
import { cn } from '@/utils/cn'

export interface CheckInTarget {
  code: string
  roomId: string
  roomName: string
  guestName: string
  /** Ngày trả phòng: phòng bị khoá trước ngày này thì không xếp được. */
  checkOut?: string
  /** Phòng hiện tại khi đổi phòng. */
  currentUnitId?: string
  /** Phòng lễ tân vừa mở ở sơ đồ: chọn sẵn phòng này. */
  preferredUnitId?: string
}

interface CollectValues {
  amount: number
  method: CounterCollectMethod
  reference?: string
  sharedReference?: boolean
}

/**
 * Chọn phòng vật lý khi nhận phòng (hoặc đổi phòng cho khách đang ở). Khách còn thiếu tiền thì thu luôn được ở đây, không bắt
 * buộc; có thu thì qua bước xem lại, máy chủ ghi thu và nhận phòng cùng lúc.
 */
export function CheckInModal({
  target,
  mode,
  onClose,
}: {
  target: CheckInTarget | null
  mode: 'check_in' | 'move'
  onClose: () => void
}) {
  const board = useRoomBoard()
  const actions = useReservationActions()
  const [picked, setPicked] = useState<string | undefined>()
  const can = useCan()
  const ledger = usePayments(target && mode === 'check_in' && can('invoice:view') ? target.code : '')
  const due = ledger.data?.balanceDue ?? 0
  const collectAndCheckIn = useCollectAndCheckIn()
  const [form] = Form.useForm<CollectValues>()
  const [collecting, setCollecting] = useState(false)
  const [review, setReview] = useState<CollectValues | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [requestId, setRequestId] = useState(newRequestId)
  const busy = useRef(false)
  const canCollect = mode === 'check_in' && due > 0 && can('reservation:confirm-payment')
  const withMoney = canCollect && collecting

  const rooms = freeUnits(board.data, target?.roomId, target?.checkOut)
  const free = rooms.free.filter((u) => u.unit.id !== target?.currentUnitId)
  const blocked = rooms.blocked.filter((b) => b.unit.id !== target?.currentUnitId)
  const defaultUnit =
    free.find((u) => u.unit.id === target?.preferredUnitId) ?? free.find((u) => u.unit.housekeeping === 'clean') ?? free[0]
  const selected = picked ?? defaultUnit?.unit.id
  const selectedUnit = free.find((u) => u.unit.id === selected)
  const mutation = mode === 'check_in' ? actions.checkIn : actions.moveRoom

  function close() {
    if (busy.current) return
    setPicked(undefined)
    setCollecting(false)
    setReview(null)
    setError(null)
    setRequestId(newRequestId()) // lần mở sau là một khoản thu khác
    onClose()
  }

  async function submitMoney(values: CollectValues) {
    if (!target || !selected || busy.current) return
    busy.current = true
    setError(null)
    try {
      await collectAndCheckIn.mutateAsync({
        code: target.code,
        unitId: selected,
        collect: {
          method: values.method,
          reference: values.reference?.trim() || undefined,
          sharedReference: sharedFlag(values.method, values.sharedReference),
          amount: values.amount,
          requestId,
        },
      })
      busy.current = false
      close()
    } catch (e) {
      setError((e as Error).message)
      setReview(null)
      void ledger.refetch()
      void board.refetch()
    } finally {
      busy.current = false
    }
  }

  async function submit() {
    if (!target || !selected) return
    if (withMoney) {
      try {
        setReview(await form.validateFields())
        setError(null)
      } catch {
        // antd đã hiện lỗi cạnh từng ô
      }
      return
    }
    try {
      await mutation.mutateAsync({ code: target.code, unitId: selected })
      close()
    } catch {
      // thông báo lỗi đã hiện ở onError
    }
  }

  return (
    <Modal
      open={target !== null}
      title={target ? `${mode === 'check_in' ? 'Nhận phòng' : 'Đổi phòng'} · ${target.guestName}` : ''}
      okText={withMoney && selectedUnit ? 'Xem lại' : selectedUnit ? `${mode === 'check_in' ? 'Nhận phòng' : 'Chuyển sang phòng'} ${selectedUnit.unit.number}` : 'Chọn phòng'}
      okButtonProps={{ disabled: !selected }}
      cancelText="Đóng"
      confirmLoading={mutation.isPending}
      onOk={submit}
      onCancel={close}
      closable={!collectAndCheckIn.isPending}
      keyboard={!collectAndCheckIn.isPending}
      mask={{ closable: !withMoney }}
      footer={
        review && selectedUnit
          ? () => (
              <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={() => setReview(null)} disabled={collectAndCheckIn.isPending}>
                  Sửa lại
                </Button>
                <Button type="primary" loading={collectAndCheckIn.isPending} onClick={() => void submitMoney(review)}>
                  Thu {formatVND(review.amount)} và nhận phòng {selectedUnit.unit.number}
                </Button>
              </div>
            )
          : undefined
      }
      destroyOnHidden
    >
      <MoneyError error={error} />
      {review && target && selectedUnit && (
        <MoneyReview
          action={`Thu của khách · ${COUNTER_METHOD_LABELS[review.method]} · rồi nhận phòng ${selectedUnit.unit.number}`}
          amount={review.amount}
          details={[
            { label: 'Khách', value: target.guestName },
            { label: 'Đơn', value: target.code },
            ...referenceDetail(review.method, review.reference, review.sharedReference),
            { label: 'Còn phải thu sau khi ghi', value: formatVND(due - review.amount) },
          ]}
        />
      )}
      {/* Vẫn mount khi xem lại để giữ giá trị đã nhập */}
      <div hidden={review !== null}>
      {target && <p className="mt-0 mb-4 text-sm text-muted">{target.code} · {target.roomName}</p>}
      {mode === 'check_in' && due > 0 && ledger.data && (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title={`Khách còn phải trả ${formatVND(due)}`}
          description={
            ledger.data.net > 0
              ? `Đã thu ${formatVND(ledger.data.net)} trên tổng ${formatVND(ledger.data.total)}. Thu bây giờ hoặc khi trả phòng.`
              : 'Chưa thu đồng nào. Thu bây giờ hoặc khi trả phòng.'
          }
        />
      )}
      {board.isError ? (
        <QueryError error={board.error} onRetry={() => board.refetch()} />
      ) : board.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} title={false} />
      ) : free.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          title={`Hạng ${target?.roomName} không còn phòng trống`}
          description={
            <>
              Kiểm tra phòng của khách đã đi mà chưa bấm “Trả phòng”.{' '}
              {target && can('reservation:update') && (
                <>
                  Muốn xếp hạng khác thì <Link to={`/dat-phong/${target.code}?doi-hang=1`} onClick={close}>đổi hạng cho đơn này</Link>.
                </>
              )}
            </>
          }
        />
      ) : (
        <>
          <Radio.Group
            value={selected}
            onChange={(event) => setPicked(event.target.value as string)}
            className="grid! grid-cols-3 gap-2 sm:grid-cols-4"
            aria-label="Chọn phòng"
          >
            {free.map(({ unit }) => (
              <Radio.Button
                key={unit.id}
                value={unit.id}
                className={cn('h-auto! rounded-[3px]! border! py-2! text-center! leading-tight! before:hidden!')}
              >
                <span className="block font-serif text-lg font-semibold lining-nums">{unit.number}</span>
                <span className={cn('block text-xs', unit.housekeeping === 'clean' ? 'text-muted' : 'text-warning')}>
                  {HOUSEKEEPING_LABELS[unit.housekeeping]}
                </span>
              </Radio.Button>
            ))}
          </Radio.Group>
          {selectedUnit && selectedUnit.unit.housekeeping !== 'clean' && (
            <Alert
              className="mt-4"
              type="warning"
              showIcon
              title={`Phòng ${selectedUnit.unit.number} chưa dọn xong`}
              description="Vẫn có thể nhận phòng nếu khách đồng ý chờ dọn."
            />
          )}
        </>
      )}
      {blocked.length > 0 && (
        <p className="mt-4 mb-0 text-sm text-body">
          Không xếp được vì đang khoá: {blocked.map(({ unit, block }) => `phòng ${unit.number} (${blockRange(block)}, ${block.reason})`).join('; ')}.
        </p>
      )}
      {canCollect && free.length > 0 && (
        <section className="mt-5 border-t border-line pt-4">
          <Checkbox checked={collecting} onChange={(event) => setCollecting(event.target.checked)}>
            <span className="font-medium text-ink">Thu tiền luôn khi nhận phòng</span>
          </Checkbox>
          {collecting && (
            <Form<CollectValues> form={form} layout="vertical" initialValues={{ method: 'cash' }} onFinish={() => void submit()} className="mt-4!">
              <Form.Item
                name="amount"
                label="Số tiền thu"
                initialValue={due}
                rules={amountRules(due, 'Không thu quá số còn phải thu')}
                extra="Khách trả một phần thì sửa số tiền này, phần còn lại thu khi trả phòng."
              >
                <MoneyInput />
              </Form.Item>
              <CounterMethodFields kind="payment" />
              <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
            </Form>
          )}
        </section>
      )}
      {target && mode === 'check_in' && can('guest-document:view') && (
        <section className="mt-5 border-t border-line pt-4">
          <h3 className="mt-0 mb-2 text-sm font-semibold text-ink">Khách lưu trú (nhập sau cũng được)</h3>
          <StayGuestList code={target.code} suggested={{ fullName: target.guestName }} />
        </section>
      )}
      </div>
    </Modal>
  )
}
