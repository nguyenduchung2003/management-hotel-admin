import { PrinterOutlined } from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Modal, Radio, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { closeShift, openShift, recordMovement, useShift, voidMovement } from '@/api/cashShift'
import { useMoneyMutation } from '@/api/mutations'
import { keys, useHomestayInfo } from '@/api/queries'
import { ShiftFormula, ShiftLines, ShiftMethods, OpeningGap } from '@/components/cash/ShiftView'
import { MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import {
  MOVEMENT_KIND_LABELS,
  type CashMovement,
  type CashShift,
  type CurrentShift,
  type MovementKind,
} from '@/types/cashShift'
import { LookupLabel, LookupSelect } from '@/components/LookupSelect'
import { amountRules } from '@/utils/cashier'
import { differenceText } from '@/utils/cashShift'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND } from '@/utils/money'
import { formatDate, formatDateTime, todayISO } from '@/utils/stay'

const MAX_CASH = 1_000_000_000

/** Tiền đếm được có thể là 0 (két trống) nên không dùng amountRules. */
const countRules = [
  { required: true, message: 'Nhập số tiền đếm được' },
  {
    validator: (_: unknown, value?: number | null) =>
      value !== undefined && value !== null && value > MAX_CASH ? Promise.reject(new Error(`Tối đa ${formatVND(MAX_CASH)}`)) : Promise.resolve(),
  },
]

/** Ô ghi chú: bắt buộc khi tiền đếm lệch số phải có. */
function DifferenceNote({ field, expected }: { field: string; expected: number | null }) {
  const form = Form.useFormInstance()
  const counted = Form.useWatch(field, form) as number | null | undefined
  const difference = expected === null || typeof counted !== 'number' ? 0 : counted - expected
  return (
    <>
      {expected !== null && typeof counted === 'number' && (
        <p className={`-mt-2 mb-4 text-sm font-medium ${difference === 0 ? 'text-body' : 'text-danger'}`} role="status">
          {differenceText(difference)}
        </p>
      )}
      <Form.Item
        name="note"
        label={difference === 0 ? 'Ghi chú (không bắt buộc)' : 'Lý do lệch'}
        required={difference !== 0}
        rules={[{ required: difference !== 0, whitespace: true, message: 'Tiền lệch thì phải ghi lý do' }]}
      >
        <Input.TextArea rows={2} maxLength={300} showCount placeholder={difference === 0 ? undefined : 'Ví dụ: thối nhầm khách phòng 203'} />
      </Form.Item>
    </>
  )
}

/** Máy chủ từ chối vì vừa có khoản mới → tải lại để số phải có trong hộp thoại là số mới nhất. */
function useRefreshOnError() {
  const queryClient = useQueryClient()
  return async <T,>(send: () => Promise<T>): Promise<T> => {
    try {
      return await send()
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: keys.cashBook })
      throw error
    }
  }
}

interface OpenValues {
  openingCash: number
  note?: string
}

export function OpenShiftModal({ open, current, onClose }: { open: boolean; current: CurrentShift; onClose: () => void }) {
  const [form] = Form.useForm<OpenValues>()
  const withRefresh = useRefreshOnError()
  const start = useMoneyMutation({ mutationFn: openShift, success: 'Đã mở ca.' })
  const { openingExpected: expected, outsideCash, outsideLines } = current

  return (
    <MoneyModal<OpenValues>
      open={open}
      title="Mở ca"
      form={form}
      onClose={onClose}
      onSubmit={(v, requestId) =>
        withRefresh(() => start.mutateAsync({ openingCash: v.openingCash, note: v.note?.trim() || undefined, requestId }))
      }
      skipReview
      confirmText="Mở ca"
      review={() => null}
    >
      {expected !== null && (
        <p className="mt-0 mb-4 text-sm text-body">
          Phải có <strong className="text-ink">{formatVND(expected)}</strong>: ca trước đếm được {formatVND(expected - outsideCash)}
          {outsideLines.length > 0 && `, cộng khoản ngoài ca ${outsideCash < 0 ? '−' : ''}${formatVND(Math.abs(outsideCash))}`}.
        </p>
      )}
      <Form.Item
        name="openingCash"
        label="Tiền mặt đang có trong két"
        rules={countRules}
        extra={outsideLines.length > 0 ? 'Đếm hết tiền trong két, gồm cả tiền thu lúc chưa mở ca.' : 'Đếm hết tiền trong két lúc này.'}
      >
        <MoneyInput />
      </Form.Item>
      <DifferenceNote field="openingCash" expected={expected} />
    </MoneyModal>
  )
}

interface CloseValues {
  countedCash: number
  note?: string
}

export function CloseShiftModal({
  open,
  shift,
  onClose,
  onClosed,
}: {
  open: boolean
  shift: CashShift
  onClose: () => void
  onClosed: (id: number) => void
}) {
  const [form] = Form.useForm<CloseValues>()
  const withRefresh = useRefreshOnError()
  const close = useMoneyMutation({
    mutationFn: (v: CloseValues & { expectedCash: number; requestId: string }) => closeShift(shift.id, v),
    success: 'Đã chốt ca.',
  })

  return (
    <MoneyModal<CloseValues>
      open={open}
      title={`Chốt ca #${shift.id}`}
      form={form}
      onClose={onClose}
      onSubmit={async (v, requestId) => {
        await withRefresh(() =>
          close.mutateAsync({ countedCash: v.countedCash, expectedCash: shift.expectedCash, note: v.note?.trim() || undefined, requestId }),
        )
        onClosed(shift.id)
      }}
      confirmText="Xác nhận chốt ca"
      review={(v) => (
        <MoneyReview
          action="Tiền mặt đếm được"
          amount={v.countedCash}
          details={[
            { label: 'Phải có', value: formatVND(shift.expectedCash) },
            { label: 'Chênh lệch', value: differenceText(v.countedCash - shift.expectedCash) },
            ...(v.note?.trim() ? [{ label: 'Ghi chú', value: v.note.trim() }] : []),
          ]}
          note="Ca đã chốt không sửa được. Khoản ghi sau đó thuộc ca kế tiếp."
        />
      )}
    >
      <div className="mb-4 rounded-[4px] bg-mist px-4 py-3">
        <ShiftFormula shift={shift} />
      </div>
      <Form.Item name="countedCash" label="Tiền mặt đếm được trong két" rules={countRules}>
        <MoneyInput />
      </Form.Item>
      <DifferenceNote field="countedCash" expected={shift.expectedCash} />
    </MoneyModal>
  )
}

interface MovementValues {
  kind: MovementKind
  category?: string
  amount: number
  content: string
  date: string
}

const CONTENT_HINT: Record<MovementKind, string> = {
  expense: 'Ví dụ: mua 5 bóng đèn cho tầng 2',
  withdraw: 'Ví dụ: nộp cho chủ nhà',
  deposit: 'Ví dụ: chủ nhà đưa thêm tiền lẻ',
}

export function MovementModal({ open, noShift, onClose }: { open: boolean; noShift: boolean; onClose: () => void }) {
  const [form] = Form.useForm<MovementValues>()
  const kind = (Form.useWatch('kind', form) ?? 'expense') as MovementKind
  const save = useMoneyMutation({
    mutationFn: recordMovement,
    success: (m) => `Đã ghi ${MOVEMENT_KIND_LABELS[m.kind].toLowerCase()} ${formatVND(m.amount)}.`,
  })

  return (
    <MoneyModal<MovementValues>
      open={open}
      title="Ghi chi / nộp quỹ"
      form={form}
      initialValues={{ kind: 'expense', date: todayISO() }}
      onClose={onClose}
      onSubmit={(v, requestId) =>
        save.mutateAsync({
          kind: v.kind,
          category: v.kind === 'expense' ? v.category : undefined,
          amount: v.amount,
          content: v.content.trim(),
          date: v.date,
          requestId,
        })
      }
      confirmText={(v) => `Xác nhận ghi ${formatVND(v.amount)}`}
      review={(v) => (
        <MoneyReview
          action={`${MOVEMENT_KIND_LABELS[v.kind]} · Tiền mặt`}
          amount={v.amount}
          tone={v.kind === 'deposit' ? 'in' : 'out'}
          details={[
            ...(v.kind === 'expense' && v.category ? [{ label: 'Nhóm chi', value: <LookupLabel type="expense_category" code={v.category} /> }] : []),
            { label: 'Nội dung', value: v.content.trim() },
            { label: 'Ngày', value: formatDate(v.date) },
          ]}
          note={noShift ? 'Chưa mở ca: khoản này ghi là ngoài ca và được nhận vào ca mở sau.' : undefined}
        />
      )}
    >
      <Form.Item name="kind" label="Loại" rules={[{ required: true, message: 'Chọn loại' }]}>
        <Radio.Group className="flex flex-col gap-1" options={(Object.keys(MOVEMENT_KIND_LABELS) as MovementKind[]).map((value) => ({ value, label: MOVEMENT_KIND_LABELS[value] }))} />
      </Form.Item>
      <Form.Item name="amount" label="Số tiền" rules={amountRules(MAX_CASH, 'Quá số tối đa')}>
        <MoneyInput />
      </Form.Item>
      {kind === 'expense' && (
        <Form.Item name="category" label="Nhóm chi" rules={[{ required: true, message: 'Chọn nhóm chi' }]}>
          <LookupSelect type="expense_category" placeholder="Chọn nhóm" />
        </Form.Item>
      )}
      <Form.Item name="content" label="Nội dung" rules={[{ required: true, whitespace: true, message: 'Nhập nội dung' }]}>
        <Input maxLength={200} placeholder={CONTENT_HINT[kind]} />
      </Form.Item>
      <Form.Item
        name="date"
        label="Ngày"
        rules={[{ required: true, message: 'Chọn ngày' }]}
        getValueProps={toPicker}
        normalize={fromPicker}
        extra="Ngày dùng cho sổ quỹ. Khoản luôn tính vào ca đang mở lúc ghi."
      >
        <DatePicker
          format="DD/MM/YYYY"
          allowClear={false}
          className="w-full"
          disabledDate={(d) => d.isAfter(dayjs(), 'day') || d.isBefore(dayjs().subtract(7, 'day'), 'day')}
        />
      </Form.Item>
    </MoneyModal>
  )
}

export function VoidMovementModal({ open, movement, onClose }: { open: boolean; movement: CashMovement; onClose: () => void }) {
  const [form] = Form.useForm<{ reason: string }>()
  const cancel = useMoneyMutation({ mutationFn: (reason: string) => voidMovement(movement.id, reason), success: 'Đã huỷ khoản ghi nhầm.' })
  return (
    <MoneyModal<{ reason: string }>
      open={open}
      title={`Huỷ khoản ${formatVND(movement.amount)}`}
      form={form}
      onClose={onClose}
      onSubmit={(v) => cancel.mutateAsync(v.reason.trim())}
      skipReview
      danger
      confirmText="Huỷ khoản này"
      review={() => null}
    >
      <p className="mt-0 mb-4 text-sm text-body">
        {MOVEMENT_KIND_LABELS[movement.kind]}: {movement.content}. Dòng vẫn hiện trong sổ kèm lý do, nhưng không tính vào tiền nữa.
      </p>
      <Form.Item name="reason" label="Lý do huỷ" rules={[{ required: true, whitespace: true, message: 'Nhập lý do huỷ' }]}>
        <Input.TextArea rows={2} maxLength={200} showCount />
      </Form.Item>
    </MoneyModal>
  )
}

/** Chi tiết một ca đã chốt; nút In chỉ in phiếu chốt (lớp .invoice-print), không in danh sách từng khoản. */
export function ShiftDetailModal({ id, onClose }: { id: number | null; onClose: () => void }) {
  const query = useShift(id)
  const homestay = useHomestayInfo().data?.name ?? 'Homestay'
  const detail = query.data

  return (
    <Modal
      open={id !== null}
      onCancel={onClose}
      width={860}
      title={`Ca #${id ?? ''}`}
      destroyOnHidden
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Đóng</Button>
          <Button type="primary" icon={<PrinterOutlined aria-hidden="true" />} disabled={!detail} onClick={() => window.print()}>
            In phiếu chốt ca
          </Button>
        </div>
      }
    >
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : !detail ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <>
          <div className="invoice-print text-sm text-ink">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
              <div>
                <div className="font-serif text-lg font-bold text-forest">{homestay}</div>
                <div className="font-semibold">PHIẾU CHỐT CA #{detail.shift.id}</div>
              </div>
              <div className="text-body sm:text-right">
                <div>
                  Mở: {formatDateTime(detail.shift.openedAt)} · {detail.shift.openedBy}
                </div>
                {detail.shift.closedAt && (
                  <div>
                    Chốt: {formatDateTime(detail.shift.closedAt)} · {detail.shift.closedBy}
                  </div>
                )}
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <ShiftFormula shift={detail.shift} />
              <ShiftMethods detail={detail} />
            </div>
            <div className="mt-3 flex flex-col gap-1">
              <OpeningGap shift={detail.shift} />
              {detail.shift.closingNote && <p className="m-0 text-body">Ghi chú lúc chốt: {detail.shift.closingNote}</p>}
              {detail.outsideLines.length > 0 && (
                <p className="m-0 text-body">
                  Tiền đầu ca có {detail.outsideLines.length} khoản ngoài ca, tiền mặt ròng {formatVND(detail.outsideCash)}.
                </p>
              )}
            </div>
            <div className="mt-8 hidden grid-cols-2 gap-8 text-center print:grid">
              <div>
                Người chốt ca
                <div className="h-20" />
                {detail.shift.closedBy}
              </div>
              <div>Người nhận bàn giao</div>
            </div>
          </div>
          <h3 className="mt-5 mb-2 text-sm font-semibold text-ink">Các khoản trong ca</h3>
          <ShiftLines lines={detail.lines} empty="Ca này không có khoản nào." />
          {detail.outsideLines.length > 0 && (
            <>
              <h3 className="mt-5 mb-2 text-sm font-semibold text-ink">Khoản ngoài ca, đã nằm trong tiền đầu ca</h3>
              <ShiftLines lines={detail.outsideLines} empty="" />
            </>
          )}
        </>
      )}
    </Modal>
  )
}
