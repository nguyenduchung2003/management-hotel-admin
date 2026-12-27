import { PlusOutlined, RollbackOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Form, Input, Radio, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useMoneyMutation } from '@/api/mutations'
import { usePayments } from '@/api/queries'
import { CounterMethodFields, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type {
  CounterCollectMethod,
  LedgerMethod,
  PaymentEntry,
  PaymentKind,
  PaymentLedger,
  Reservation,
  ReversePaymentInput,
} from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, isReversible, otaHeld, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'
import { LEDGER_METHOD_LABELS, PAYMENT_KIND_LABELS } from '@/utils/reservationLabels'
import { formatDateTime } from '@/utils/stay'

interface RecordValues {
  kind: PaymentKind
  method: CounterCollectMethod
  amount: number
  reference?: string
  sharedReference?: boolean
  note?: string
}

/**
 * Số hoàn điền sẵn: đơn đã huỷ / không đến là toàn bộ thực thu, đơn còn hiệu lực chỉ là phần khách trả dư.
 * Không dư thì để trống cho người ghi tự nhập, tránh hoàn nhầm cả đơn.
 */
const suggestedRefund = (r: Reservation, ledger: PaymentLedger) =>
  (refundOnly(r) ? ledger.net : Math.max(0, ledger.net - ledger.total)) || undefined

/** Đơn huỷ / không đến chỉ được ghi hoàn (máy chủ cũng chặn). */
const refundOnly = (r: Reservation) => r.status === 'cancelled' || r.status === 'no_show'

function RecordModal({
  reservation,
  ledger,
  open,
  onClose,
}: {
  reservation: Reservation
  ledger: PaymentLedger
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<RecordValues>()
  const kind = (Form.useWatch('kind', form) ?? 'payment') as PaymentKind
  const { balanceDue, net } = ledger
  const canCollect = !refundOnly(reservation) && balanceDue > 0
  const canRefund = net > 0
  const startKind: PaymentKind = canCollect ? 'payment' : 'refund'
  const cap = kind === 'refund' ? net : balanceDue
  const refundAmount = suggestedRefund(reservation, ledger)
  const keepsBooking = kind === 'refund' && !refundOnly(reservation)

  const save = useMoneyMutation({
    mutationFn: (vars: RecordValues & { requestId: string }) =>
      api.recordPayment(reservation.code, {
        kind: vars.kind,
        method: vars.method,
        amount: vars.amount,
        reference: vars.reference?.trim() || undefined,
        sharedReference: sharedFlag(vars.method, vars.sharedReference),
        note: vars.note?.trim() || undefined,
        requestId: vars.requestId,
      }),
    success: (_, vars) => (vars.kind === 'refund' ? `Đã ghi hoàn ${formatVND(vars.amount)}.` : `Đã ghi thu ${formatVND(vars.amount)}.`),
  })

  return (
    <MoneyModal<RecordValues>
      open={open}
      title={`Ghi nhận thu/hoàn · ${reservation.code}`}
      form={form}
      initialValues={{
        kind: startKind,
        method: 'cash',
        amount: startKind === 'refund' ? refundAmount : balanceDue,
      }}
      onClose={onClose}
      onSubmit={(values, requestId) => save.mutateAsync({ ...values, requestId })}
      confirmText={(v) => (v.kind === 'refund' ? `Xác nhận hoàn ${formatVND(v.amount)}` : `Xác nhận thu ${formatVND(v.amount)}`)}
      danger={kind === 'refund'}
      review={(v) => (
        <MoneyReview
          action={`${v.kind === 'refund' ? 'Hoàn cho khách' : 'Thu của khách'} · ${COUNTER_METHOD_LABELS[v.method]} · đơn ${reservation.code}`}
          amount={v.amount}
          tone={v.kind === 'refund' ? 'out' : 'in'}
          details={[
            { label: 'Khách', value: reservation.guest.fullName },
            ...referenceDetail(v.method, v.reference, v.sharedReference),
            ...(v.note?.trim() ? [{ label: 'Ghi chú', value: v.note.trim() }] : []),
            v.kind === 'refund'
              ? { label: 'Thực thu sau khi hoàn', value: formatVND(net - v.amount) }
              : { label: 'Còn phải thu sau khi thu', value: formatVND(balanceDue - v.amount) },
            ...(v.kind === 'refund' && !refundOnly(reservation) && net - v.amount < ledger.total
              ? [{ label: 'Khách còn nợ sau khi hoàn', value: formatVND(ledger.total - net + v.amount) }]
              : []),
          ]}
          note="Kiểm lại số tiền và hình thức trước khi xác nhận. Ghi nhầm chỉ sửa được bằng cách đảo dòng (có ghi lại)."
        />
      )}
    >
      {refundOnly(reservation) && (
        <Alert type="info" showIcon className="mb-4" title="Đơn đã huỷ / không đến: chỉ ghi được hoàn tiền." />
      )}
      {!refundOnly(reservation) && balanceDue <= 0 && (
        <Alert type="success" showIcon className="mb-4" title="Đơn đã thu đủ, không còn khoản phải thu." />
      )}
      <Form.Item name="kind" label="Loại giao dịch" rules={[{ required: true, message: 'Chọn thu hay hoàn' }]}>
        <Radio.Group
          optionType="button"
          buttonStyle="solid"
          onChange={(e) => {
            const next = e.target.value as PaymentKind
            form.setFieldsValue({
              amount: next === 'refund' ? refundAmount : balanceDue,
              // Quẹt thẻ không dùng để hoàn
              ...(next === 'refund' && form.getFieldValue('method') === 'card' ? { method: 'cash' as const } : {}),
            })
            form.setFields([{ name: 'amount', errors: [] }])
          }}
          options={[
            { value: 'payment', label: 'Thu tiền', disabled: !canCollect },
            { value: 'refund', label: 'Hoàn tiền', disabled: !canRefund },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="amount"
        label="Số tiền"
        dependencies={['kind']}
        rules={amountRules(cap, kind === 'refund' ? 'Không hoàn quá số thực thu' : 'Không thu quá số còn phải thu')}
        extra={
          kind === 'refund'
            ? keepsBooking
              ? refundAmount
                ? `Điền sẵn phần khách trả dư. Thực thu hiện tại: ${formatVND(net)}.`
                : `Khách không trả dư, nhập số thật sự hoàn. Thực thu hiện tại: ${formatVND(net)}.`
              : `Thực thu hiện tại: ${formatVND(net)}. Hoàn hết thì việc "Cần hoàn tiền" của đơn (nếu có) tự đóng.`
            : `Còn phải thu: ${formatVND(balanceDue)}. Khách đưa dư thì chỉ ghi đúng số giữ lại, phần dư trả lại khách.`
        }
      >
        <MoneyInput />
      </Form.Item>
      <CounterMethodFields kind={kind} viaOta={otaHeld(ledger) > 0} />
      <Form.Item name="note" label="Ghi chú" rules={[{ max: 300, message: 'Tối đa 300 ký tự' }]}>
        <Input.TextArea maxLength={300} rows={2} showCount />
      </Form.Item>
    </MoneyModal>
  )
}

function ReverseModal({
  reservation,
  entry,
  open,
  onClose,
}: {
  reservation: Reservation
  entry: PaymentEntry
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<Pick<ReversePaymentInput, 'reason'>>()
  const reverse = useMoneyMutation({
    mutationFn: (vars: ReversePaymentInput) => api.reversePayment(reservation.code, entry.id, vars),
    success: `Đã đảo dòng #${entry.id}.`,
  })
  const isPayment = entry.kind === 'payment'

  return (
    <MoneyModal<Pick<ReversePaymentInput, 'reason'>>
      open={open}
      title={`Đảo dòng ghi nhầm #${entry.id}`}
      form={form}
      onClose={onClose}
      onSubmit={(values, requestId) => reverse.mutateAsync({ reason: values.reason.trim(), requestId })}
      confirmText={`Xác nhận đảo dòng #${entry.id}`}
      danger
      review={(v) => (
        <MoneyReview
          action={`Đảo dòng ${isPayment ? 'thu' : 'hoàn'} #${entry.id} · ${LEDGER_METHOD_LABELS[entry.method] ?? entry.method} · đơn ${reservation.code}`}
          amount={entry.amount}
          tone={isPayment ? 'out' : 'in'}
          details={[
            { label: 'Dòng gốc', value: `${formatDateTime(entry.paidAt)} · ${entry.actor}` },
            ...(entry.reference ? [{ label: 'Mã giao dịch', value: entry.reference }] : []),
            { label: 'Lý do', value: v.reason.trim() },
          ]}
          note={`Hệ thống thêm một dòng ${isPayment ? 'hoàn' : 'thu'} cùng số tiền để triệt tiêu dòng gốc. Cả hai dòng vẫn nằm trong sổ, kèm tên bạn và lý do.`}
        />
      )}
    >
      <Alert
        type="warning"
        showIcon
        className="mb-4"
        title="Chỉ dùng khi dòng này ghi nhầm (sai số tiền, sai đơn, ghi trùng)."
        description="Thao tác được ghi lại với tên bạn và lý do. Tiền thật đã trả lại khách thì ghi “Hoàn tiền”, không đảo dòng."
      />
      <p className="mt-0 mb-4 text-sm text-body">
        Dòng #{entry.id}: {PAYMENT_KIND_LABELS[entry.kind]}{' '}
        <span className="font-semibold text-ink lining-nums tabular-nums">{formatVND(entry.amount)}</span> ·{' '}
        {LEDGER_METHOD_LABELS[entry.method] ?? entry.method} · {formatDateTime(entry.paidAt)} · {entry.actor}
      </p>
      <Form.Item
        name="reason"
        label="Lý do đảo dòng"
        rules={[
          { required: true, whitespace: true, message: 'Vui lòng nhập lý do đảo dòng' },
          { max: 200, message: 'Tối đa 200 ký tự' },
        ]}
      >
        <Input.TextArea rows={3} maxLength={200} showCount placeholder="Ví dụ: Ghi nhầm 5.000.000đ thay vì 500.000đ" />
      </Form.Item>
    </MoneyModal>
  )
}

function EntryAmount({ entry }: { entry: Pick<PaymentEntry, 'kind' | 'amount' | 'reversedById'> }) {
  const refund = entry.kind === 'refund'
  return (
    <span
      className={[
        'font-medium whitespace-nowrap lining-nums tabular-nums',
        refund ? 'text-[#6B3FA0]' : 'text-ink',
        entry.reversedById !== null ? 'line-through decoration-1' : '',
      ].join(' ')}
    >
      {refund ? '−' : '+'}
      {formatVND(entry.amount)}
    </span>
  )
}

/** Tag cho dòng đã bị đảo / dòng đảo — dùng chung với Sổ quỹ. */
export function ReversalTags({ entry }: { entry: Pick<PaymentEntry, 'reversesId' | 'reversedById'> }) {
  return (
    <>
      {entry.reversedById !== null && <Tag color="default">Đã đảo bởi #{entry.reversedById}</Tag>}
      {entry.reversesId !== null && <Tag color="orange">Đảo dòng #{entry.reversesId}</Tag>}
    </>
  )
}

/** Sổ thu/hoàn tiền của một đặt phòng. */
export function PaymentLedgerCard({ reservation }: { reservation: Reservation }) {
  const query = usePayments(reservation.code)
  const can = useCan()
  const [recordKey, setRecordKey] = useState(0)
  const [recordOpen, setRecordOpen] = useState(false)
  const [reversing, setReversing] = useState<PaymentEntry | null>(null)
  const [reverseKey, setReverseKey] = useState(0)
  const ledger = query.data
  const canRecord = can('payment:record')
  const canVoid = can('payment:void')
  const nothingToDo = ledger ? (refundOnly(reservation) || ledger.balanceDue <= 0) && ledger.net <= 0 : true

  const columns: ColumnsType<PaymentEntry> = [
    { title: '#', dataIndex: 'id', key: 'id', render: (id: number) => <span className="text-muted lining-nums tabular-nums">{id}</span> },
    { title: 'Thời điểm', dataIndex: 'paidAt', key: 'paidAt', render: (at: string) => <span className="whitespace-nowrap">{formatDateTime(at)}</span> },
    {
      title: 'Loại',
      key: 'kind',
      render: (_, row) => (
        <span className="flex flex-wrap gap-y-1">
          <Tag color={row.kind === 'payment' ? 'green' : 'purple'}>{PAYMENT_KIND_LABELS[row.kind]}</Tag>
          <ReversalTags entry={row} />
        </span>
      ),
    },
    { title: 'Phương thức', dataIndex: 'method', key: 'method', render: (m: LedgerMethod) => LEDGER_METHOD_LABELS[m] ?? m },
    { title: 'Số tiền', key: 'amount', align: 'right', render: (_, row) => <EntryAmount entry={row} /> },
    {
      title: 'Mã GD / ghi chú',
      key: 'ref',
      render: (_, row) => (
        <div className="max-w-[280px] min-w-40 text-sm">
          {row.reference && <div className="font-medium break-all text-ink">{row.reference}</div>}
          {row.note && <div className="text-muted">{row.note}</div>}
          {!row.reference && !row.note && <span className="text-muted">—</span>}
        </div>
      ),
    },
    { title: 'Người ghi', dataIndex: 'actor', key: 'actor' },
    ...(canVoid
      ? [
          {
            title: <span className="sr-only">Thao tác</span>,
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, row: PaymentEntry) =>
              isReversible(row) ? (
                <Button
                  size="small"
                  icon={<RollbackOutlined aria-hidden="true" />}
                  aria-label={`Đảo dòng #${row.id}`}
                  onClick={() => {
                    setReversing(row)
                    setReverseKey((k) => k + 1)
                  }}
                >
                  Đảo dòng
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  return (
    <Card
      title="Sổ thu/hoàn tiền"
      extra={
        canRecord && (
          <Tooltip title={ledger && nothingToDo ? 'Không còn khoản thu và chưa có tiền để hoàn' : undefined}>
            <span>
              <Button
                size="small"
                icon={<PlusOutlined aria-hidden="true" />}
                onClick={() => {
                  setRecordKey((k) => k + 1)
                  setRecordOpen(true)
                }}
                disabled={!ledger || nothingToDo}
              >
                Ghi nhận thu/hoàn
              </Button>
            </span>
          </Tooltip>
        )
      }
    >
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <>
          {ledger && (
            <dl className="mt-0 mb-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-muted">Đã thu</dt>
                <dd className="m-0 font-medium text-ink lining-nums tabular-nums">{formatVND(ledger.paid)}</dd>
              </div>
              <div>
                <dt className="text-muted">Đã hoàn</dt>
                <dd className="m-0 font-medium text-ink lining-nums tabular-nums">{formatVND(ledger.refunded)}</dd>
              </div>
              <div>
                <dt className="text-muted">Thực thu</dt>
                <dd className="m-0 text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(ledger.net)}</dd>
              </div>
              <div>
                <dt className="text-muted">Còn phải thu</dt>
                <dd
                  className={
                    ledger.balanceDue > 0
                      ? 'm-0 text-base font-semibold text-gold-dark lining-nums tabular-nums'
                      : 'm-0 text-base font-semibold text-muted lining-nums tabular-nums'
                  }
                >
                  {formatVND(ledger.balanceDue)}
                </dd>
              </div>
            </dl>
          )}
          {ledger && !refundOnly(reservation) && ledger.net > ledger.total && (
            <Alert
              type="warning"
              showIcon
              className="mb-4"
              title={`Khách đã trả dư ${formatVND(ledger.net - ledger.total)} so với tổng đơn.`}
              description={
                can('invoice:view') ? (
                  <>
                    Hoàn cho khách ở việc “Thu thừa” trong <Link to="/doi-soat-thanh-toan">Đối soát thanh toán</Link>.
                  </>
                ) : (
                  'Nhờ kế toán hoàn cho khách ở Đối soát thanh toán.'
                )
              }
            />
          )}
          <Table<PaymentEntry>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={ledger?.items}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowClassName={(row) => (row.reversedById !== null ? 'text-muted' : '')}
            locale={{ emptyText: 'Chưa có khoản thu nào.' }}
          />
          {ledger && (
            <p className="mt-2 mb-0 text-xs text-muted">
              Tổng đơn {formatVND(ledger.total)}. Dòng gạch ngang đã bị đảo vì ghi nhầm; đã thu / đã hoàn không tính cặp dòng
              đó.
            </p>
          )}
        </>
      )}
      {ledger && recordKey > 0 && (
        <RecordModal key={recordKey} reservation={reservation} ledger={ledger} open={recordOpen} onClose={() => setRecordOpen(false)} />
      )}
      {reversing && (
        <ReverseModal
          key={reverseKey}
          reservation={reservation}
          entry={reversing}
          open={reversing !== null}
          onClose={() => setReversing(null)}
        />
      )}
    </Card>
  )
}
