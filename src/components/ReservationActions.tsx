import { Alert, Button, Form, Input, Radio, Skeleton, Tooltip } from 'antd'
import { useState } from 'react'
import { useReservationActions } from '@/api/mutations'
import { usePayments } from '@/api/queries'
import { CheckInModal, type CheckInTarget } from '@/components/CheckInModal'
import { useCan } from '@/hooks/useCan'
import { useCheckOut } from '@/hooks/useCheckOut'
import { useConfirmPayment } from '@/hooks/useConfirmPayment'
import { CounterMethodFields, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import type { CounterRefundMethod, RefundChoiceInput, RefundMode, Reservation } from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, otaHeld, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'
import { actionError, canEditFolio, earlyNights, isActionVisible, isFreeCancel, type AdminAction } from '@/utils/reservationRules'
import { formatDate } from '@/utils/stay'

interface CloseValues {
  reason?: string
  refundMode?: RefundMode
  refundMethod?: CounterRefundMethod
  refundAmount?: number
  refundReference?: string
  sharedReference?: boolean
}

type CloseKind = 'cancel' | 'no_show'

const CLOSE_TEXT: Record<CloseKind, { title: string; verb: string; confirm: string; reasonLabel: string; placeholder: string }> = {
  cancel: {
    title: 'Huỷ đặt phòng',
    verb: 'Huỷ đơn',
    confirm: 'Xác nhận huỷ đặt phòng',
    reasonLabel: 'Lý do huỷ',
    placeholder: 'Ví dụ: Khách đổi kế hoạch',
  },
  no_show: {
    title: 'Khách không đến',
    verb: 'Đánh dấu không đến',
    confirm: 'Xác nhận khách không đến',
    reasonLabel: 'Ghi chú (không bắt buộc)',
    placeholder: 'Ví dụ: Đã gọi 2 lần, khách không nghe máy',
  },
}

const REFUND_MODE_TEXT: Record<RefundMode, { label: string; help: string }> = {
  now: { label: 'Đã hoàn ngay cho khách', help: 'Đã đưa tiền mặt / đã chuyển khoản trả khách ngay lúc này. Ghi một dòng hoàn vào sổ.' },
  later: {
    label: 'Hoàn sau (tạo việc cần hoàn)',
    help: 'Chưa trả được ngay. Tạo việc “Cần hoàn tiền” ở Đối soát thanh toán; chưa ghi là đã hoàn.',
  },
  none: { label: 'Không hoàn (giữ lại)', help: 'Gói không hoàn huỷ / quá hạn huỷ miễn phí, quản lý đã quyết định giữ lại toàn bộ.' },
}

/**
 * Đóng đơn: huỷ hoặc khách không đến. Đơn đã thu tiền (thực thu > 0, lấy từ sổ) BẮT BUỘC chọn cách xử lý tiền, không có lựa chọn mặc định.
 * Đơn chưa thu đồng nào (kể cả đơn payOS chưa nhận tiền) thì không hỏi.
 */
function CloseModal({
  kind,
  reservation,
  open,
  onClose,
}: {
  kind: CloseKind
  reservation: Reservation
  open: boolean
  onClose: () => void
}) {
  const text = CLOSE_TEXT[kind]
  const actions = useReservationActions()
  const ledger = usePayments(reservation.code)
  const [form] = Form.useForm<CloseValues>()
  const mode = Form.useWatch('refundMode', form) as RefundMode | undefined
  const amount = Form.useWatch('refundAmount', form) as number | undefined
  const freeWindow = isFreeCancel(reservation)
  const net = ledger.data?.net ?? 0
  const hasMoney = net > 0
  const viaOta = otaHeld(ledger.data) > 0
  const kept = mode === 'now' && amount ? Math.max(0, net - amount) : 0

  return (
    <MoneyModal<CloseValues>
      open={open}
      title={`${text.title} · ${reservation.code}`}
      form={form}
      initialValues={{ reason: '', refundMethod: reservation.paymentMethod === 'ota' ? 'ota' : 'cash' }}
      onClose={onClose}
      canProceed={ledger.isSuccess}
      danger
      reviewText="Tiếp tục"
      confirmText={text.confirm}
      onSubmit={async (v, requestId) => {
        const { code } = reservation
        const reason = v.reason?.trim() ?? ''
        const refund: RefundChoiceInput = {
          requestId,
          ...(hasMoney
            ? v.refundMode === 'now'
              ? {
                  refundMode: 'now' as const,
                  refundMethod: v.refundMethod,
                  refundAmount: v.refundAmount,
                  refundReference: v.refundReference?.trim() || undefined,
                  sharedReference: sharedFlag(v.refundMethod, v.sharedReference),
                }
              : { refundMode: v.refundMode }
            : {}),
        }
        await (kind === 'cancel'
          ? actions.cancel.mutateAsync({ code, input: { ...refund, reason } })
          : actions.noShow.mutateAsync({ code, input: { ...refund, reason: reason || undefined } }))
      }}
      review={(v) => {
        const details = [
          { label: 'Khách', value: reservation.guest.fullName },
          ...(v.reason?.trim() ? [{ label: kind === 'cancel' ? 'Lý do huỷ' : 'Ghi chú', value: v.reason.trim() }] : []),
        ]
        if (!hasMoney) {
          return <MoneyReview action={`${text.verb} ${reservation.code}: đơn chưa thu đồng nào, không có tiền cần xử lý`} amount={null} details={details} />
        }
        if (v.refundMode === 'now') {
          const refund = v.refundAmount ?? net
          return (
            <MoneyReview
              action={`${text.verb} và hoàn cho khách · ${COUNTER_METHOD_LABELS[v.refundMethod ?? 'cash']} · đơn ${reservation.code}`}
              amount={refund}
              tone="out"
              details={[
                ...details,
                { label: 'Thực thu', value: formatVND(net) },
                ...referenceDetail(v.refundMethod, v.refundReference, v.sharedReference),
                { label: 'Giữ lại', value: formatVND(net - refund) },
              ]}
            />
          )
        }
        return (
          <MoneyReview
            action={
              v.refundMode === 'later'
                ? `${text.verb} ${reservation.code} · tạo việc “Cần hoàn tiền” (chưa trả khách)`
                : `${text.verb} ${reservation.code} · không hoàn, giữ lại toàn bộ`
            }
            amount={net}
            tone="none"
            details={details}
            note={
              v.refundMode === 'later'
                ? 'Số tiền trên sẽ nằm trong việc cần hoàn ở Đối soát thanh toán cho tới khi ghi nhận đã hoàn.'
                : 'Số tiền trên được giữ lại, ghi vào lịch sử đơn.'
            }
          />
        )
      }}
    >
      {kind === 'cancel' ? (
        <Alert
          type={freeWindow ? 'success' : 'warning'}
          showIcon
          className="mb-4"
          title={
            reservation.freeCancelUntil
              ? freeWindow
                ? `Còn trong hạn huỷ miễn phí đến hết ${formatDate(reservation.freeCancelUntil)}.`
                : `Đã quá hạn huỷ miễn phí (${formatDate(reservation.freeCancelUntil)}). Quản lý quyết định có hoàn tiền hay không.`
              : 'Gói không hoàn huỷ. Chỉ hoàn tiền khi quản lý đồng ý.'
          }
        />
      ) : (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          title="Phòng được nhả ngay cho khách khác."
          description="Khách tới muộn thì mở lại đơn được bằng nút “Hoàn tác không đến”, nếu hạng phòng còn chỗ."
        />
      )}
      <Form.Item
        name="reason"
        label={text.reasonLabel}
        rules={kind === 'cancel' ? [{ required: true, whitespace: true, message: 'Vui lòng nhập lý do huỷ' }] : []}
      >
        <Input.TextArea rows={2} maxLength={kind === 'cancel' ? 300 : 200} showCount placeholder={text.placeholder} />
      </Form.Item>

      {ledger.isError ? (
        <QueryError error={ledger.error} onRetry={() => ledger.refetch()} />
      ) : !ledger.isSuccess ? (
        <Skeleton active paragraph={{ rows: 2 }} title={false} />
      ) : !hasMoney ? (
        <p className="m-0 text-sm text-muted">Đơn chưa thu đồng nào nên không có khoản cần hoàn.</p>
      ) : (
        <>
          <p className="mt-0 mb-3 text-sm text-body">
            Đơn đã thu <span className="text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(net)}</span>. Tiền này xử lý thế nào?
          </p>
          <Form.Item
            name="refundMode"
            label="Cách xử lý tiền đã thu"
            rules={[{ required: true, message: 'Chọn một cách xử lý tiền đã thu' }]}
          >
            <Radio.Group
              className="flex! flex-col gap-2"
              onChange={(e) => {
                if (e.target.value === 'now' && !form.getFieldValue('refundAmount')) form.setFieldValue('refundAmount', net)
              }}
              options={(Object.keys(REFUND_MODE_TEXT) as RefundMode[]).map((value) => ({
                value,
                label: (
                  <span>
                    <span className="font-medium text-ink">{REFUND_MODE_TEXT[value].label}</span>
                    <span className="block text-xs text-muted">{REFUND_MODE_TEXT[value].help}</span>
                  </span>
                ),
              }))}
            />
          </Form.Item>
          {mode === 'now' && (
            <div className="rounded-[4px] bg-mist px-4 pt-4 pb-1">
              <Form.Item
                name="refundAmount"
                label="Số tiền đã hoàn"
                rules={amountRules(net, 'Không hoàn quá số thực thu')}
                extra={
                  kept > 0
                    ? `Giữ lại ${formatVND(kept)} (ví dụ phí huỷ) — ghi vào lịch sử đơn.`
                    : `Mặc định hoàn toàn bộ thực thu ${formatVND(net)}.`
                }
              >
                <MoneyInput />
              </Form.Item>
              <CounterMethodFields kind="refund" methodName="refundMethod" referenceName="refundReference" viaOta={viaOta} />
            </div>
          )}
        </>
      )}
    </MoneyModal>
  )
}

type UndoKind = 'undo_check_in' | 'undo_no_show'

const UNDO_TEXT: Record<UndoKind, { label: string; help: string; placeholder: string }> = {
  undo_check_in: {
    label: 'Hoàn tác nhận phòng',
    help: 'Đơn về trạng thái đã xác nhận và nhả phòng đang xếp. Tiền đã thu giữ nguyên trong sổ.',
    placeholder: 'Ví dụ: Bấm nhầm đơn của khách khác',
  },
  undo_no_show: {
    label: 'Hoàn tác không đến',
    help: 'Đơn về trạng thái đã xác nhận nếu hạng phòng còn chỗ. Tiền đã hoàn cho khách (nếu có) thì phải thu lại.',
    placeholder: 'Ví dụ: Khách tới muộn lúc 23 giờ',
  },
}

/** Hoàn tác thao tác bấm nhầm: bắt buộc lý do, ghi vào lịch sử đơn. */
function UndoModal({ kind, reservation, open, onClose }: { kind: UndoKind; reservation: Reservation; open: boolean; onClose: () => void }) {
  const actions = useReservationActions()
  const [form] = Form.useForm<{ reason: string }>()
  const text = UNDO_TEXT[kind]
  return (
    <MoneyModal<{ reason: string }>
      open={open}
      title={`${text.label} · ${reservation.code}`}
      form={form}
      initialValues={{ reason: '' }}
      onClose={onClose}
      skipReview
      review={() => null}
      confirmText={text.label}
      onSubmit={({ reason }) =>
        (kind === 'undo_check_in' ? actions.undoCheckIn : actions.undoNoShow).mutateAsync({ code: reservation.code, reason: reason.trim() })
      }
    >
      <p className="mt-0 mb-4 text-sm text-body">{text.help}</p>
      <Form.Item name="reason" label="Lý do hoàn tác" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập lý do hoàn tác' }]}>
        <Input.TextArea rows={2} maxLength={200} showCount placeholder={text.placeholder} />
      </Form.Item>
    </MoneyModal>
  )
}

export function ReservationActions({
  reservation,
  onLeave,
}: {
  reservation: Reservation
  /** Khách về sớm hoặc ở quá ngày: mở "Đổi ngày trả" để chốt tiền trước khi trả phòng. */
  onLeave: () => void
}) {
  const can = useCan()
  const actions = useReservationActions()
  const checkOut = useCheckOut({ onExtend: onLeave })
  const confirmPayment = useConfirmPayment()
  const [closing, setClosing] = useState<{ kind: CloseKind; open: boolean; key: number } | null>(null)
  const [undo, setUndo] = useState<{ kind: UndoKind; open: boolean; key: number } | null>(null)
  const [roomPick, setRoomPick] = useState<{ target: CheckInTarget; mode: 'check_in' | 'move' } | null>(null)
  const { code } = reservation
  const target: CheckInTarget = {
    code,
    roomId: reservation.roomId,
    roomName: reservation.roomName,
    guestName: reservation.guest.fullName,
    currentUnitId: reservation.unitId,
    checkOut: reservation.checkOut,
  }

  function ask(action: Exclude<AdminAction, 'cancel'>) {
    if (action === 'check_in') {
      setRoomPick({ target, mode: 'check_in' })
      return
    }
    if (action === 'confirm_payment') {
      confirmPayment.open({ code, guestName: reservation.guest.fullName })
      return
    }
    if (action === 'no_show') {
      startClosing('no_show')
      return
    }
    checkOut.open({ code, guestName: reservation.guest.fullName, checkOut: reservation.checkOut, roomNumber: reservation.roomNumber })
  }

  const startClosing = (kind: CloseKind) => setClosing((c) => ({ kind, open: true, key: (c?.key ?? 0) + 1 }))
  const startUndo = (kind: UndoKind) => setUndo((u) => ({ kind, open: true, key: (u?.key ?? 0) + 1 }))
  const allows = (action: string) => reservation.allowedActions?.includes(action) ?? false

  const early = earlyNights(reservation)
  const canCollect = can('reservation:confirm-payment') && can('invoice:view')
  const canChangeStay = canEditFolio(reservation) && can('reservation:update')

  function button(action: Exclude<AdminAction, 'cancel'>, label: string, options: { primary?: boolean; loading: boolean }) {
    if (!isActionVisible(action, reservation)) return null
    // Đơn payOS chờ chuyển khoản tự xác nhận khi tiền về — máy chủ bỏ confirm_payment khỏi allowedActions; phần thiếu phát sinh
    // tại quầy (đơn đã xác nhận / đang ở) thì thu được như đơn thường
    if (
      action === 'confirm_payment' &&
      reservation.allowedActions && !reservation.allowedActions.includes(action)
    ) {
      return null
    }
    // Trả phòng khi còn thiếu tiền: hộp thoại trả phòng thu luôn phần thiếu
    const error = action === 'check_out' && canCollect ? null : actionError(action, reservation)
    return (
      <Tooltip title={error}>
        <span>
          <Button
            type={options.primary ? 'primary' : 'default'}
            disabled={Boolean(error)}
            loading={options.loading}
            onClick={() => ask(action)}
          >
            {label}
          </Button>
        </span>
      </Tooltip>
    )
  }

  return (
    <>
      {button('confirm_payment', 'Thu tiền', {
        primary: reservation.status === 'pending_payment',
        loading: actions.confirmPayment.isPending,
      })}
      {button('check_in', 'Nhận phòng', { primary: true, loading: actions.checkIn.isPending })}
      {early > 0 ? (
        <Tooltip
          title={
            canChangeStay
              ? `Khách về sớm ${early} đêm: chọn cách tính phần chưa ở trước`
              : `Khách về sớm ${early} đêm: nhờ người có quyền sửa đặt phòng đổi ngày trả trước`
          }
        >
          <span>
            <Button type="primary" disabled={!canChangeStay} onClick={onLeave}>
              Trả phòng
            </Button>
          </span>
        </Tooltip>
      ) : (
        button('check_out', 'Trả phòng', { primary: true, loading: actions.checkOut.isPending })
      )}
      {reservation.status === 'checked_in' && <Button onClick={() => setRoomPick({ target, mode: 'move' })}>Đổi phòng</Button>}
      {button('no_show', 'Không đến', { loading: actions.noShow.isPending })}
      {allows('undo_check_in') && can('reservation:check-in') && (
        <Button onClick={() => startUndo('undo_check_in')}>Hoàn tác nhận phòng</Button>
      )}
      {allows('undo_no_show') && can('reservation:no-show') && (
        <Button onClick={() => startUndo('undo_no_show')}>Hoàn tác không đến</Button>
      )}
      {isActionVisible('cancel', reservation) && (
        <Button danger onClick={() => startClosing('cancel')}>
          Huỷ đặt phòng
        </Button>
      )}
      {closing && (
        <CloseModal
          key={`close-${closing.key}`}
          kind={closing.kind}
          reservation={reservation}
          open={closing.open}
          onClose={() => setClosing((c) => (c ? { ...c, open: false } : c))}
        />
      )}
      {undo && (
        <UndoModal
          key={`undo-${undo.key}`}
          kind={undo.kind}
          reservation={reservation}
          open={undo.open}
          onClose={() => setUndo((u) => (u ? { ...u, open: false } : u))}
        />
      )}
      {checkOut.modal}
      {confirmPayment.modal}
      <CheckInModal target={roomPick?.target ?? null} mode={roomPick?.mode ?? 'check_in'} onClose={() => setRoomPick(null)} />
    </>
  )
}
