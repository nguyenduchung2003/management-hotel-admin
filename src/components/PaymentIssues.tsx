import { CheckOutlined, LinkOutlined, RollbackOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Checkbox, Form, Input, Modal, Skeleton, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { ApiError } from '@/api/client'
import { useMoneyMutation, useResolvePaymentIssue } from '@/api/mutations'
import { keys, usePayments } from '@/api/queries'
import { CounterMethodFields, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { PaymentTag, StatusTag } from '@/components/Tags'
import { useCan } from '@/hooks/useCan'
import type { CounterRefundMethod, PaymentIssue, PaymentIssueKind } from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, otaHeld, referenceDetail, sharedFlag } from '@/utils/cashier'
import { formatVND } from '@/utils/money'
import { ISSUE_KIND_LABELS } from '@/utils/reservationLabels'
import { formatDateTime } from '@/utils/stay'

/** Loại việc hoàn tiền theo đơn được (máy chủ: CashierService.REFUNDABLE_KINDS). */
const REFUNDABLE_KINDS: readonly PaymentIssueKind[] = ['refund_due', 'overpaid', 'late_payment', 'underpaid_expired']
const canRefundIssue = (i: PaymentIssue) => i.resolution === 'open' && REFUNDABLE_KINDS.includes(i.kind) && i.reservationCode !== null
const canAssignIssue = (i: PaymentIssue) => i.resolution === 'open' && i.kind === 'unmatched' && i.txKey !== null

interface RefundValues {
  amount: number
  method: CounterRefundMethod
  reference?: string
  sharedReference?: boolean
  note?: string
  close: boolean
}

/** Hoàn tiền cho một việc: ghi dòng hoàn vào sổ đơn; hoàn đủ số của việc thì việc tự đóng. */
function RefundIssueModal({ issue, open, onClose }: { issue: PaymentIssue; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RefundValues>()
  const amount = Form.useWatch('amount', form) as number | undefined
  const close = Form.useWatch('close', form) as boolean | undefined
  const ledger = usePayments(open ? (issue.reservationCode ?? '') : '')
  // Việc có thể đã hoàn một phần trước đó: chỉ còn hoàn phần còn lại
  const due = issue.remaining
  const partial = typeof amount === 'number' && amount > 0 && amount < due
  const kind = ISSUE_KIND_LABELS[issue.kind]?.label ?? issue.kind
  const refund = useMoneyMutation({
    mutationFn: (vars: RefundValues & { requestId: string }) =>
      api.refundPaymentIssue(issue.id, {
        amount: vars.amount,
        method: vars.method,
        reference: vars.reference?.trim() || undefined,
        sharedReference: sharedFlag(vars.method, vars.sharedReference),
        note: vars.note?.trim() || undefined,
        close: vars.amount < due && vars.close,
        requestId: vars.requestId,
      }),
    success: (result, vars) =>
      result.resolution === 'resolved' ? `Đã hoàn ${formatVND(vars.amount)} và đóng việc.` : `Đã hoàn ${formatVND(vars.amount)}; việc vẫn mở.`,
  })

  return (
    <MoneyModal<RefundValues>
      open={open}
      title={`Hoàn tiền · ${kind} · đơn ${issue.reservationCode}`}
      form={form}
      initialValues={{ amount: due || undefined, method: 'bank_transfer', close: false }}
      onClose={onClose}
      danger
      onSubmit={(values, requestId) => refund.mutateAsync({ ...values, requestId })}
      confirmText={(v) => `Xác nhận hoàn ${formatVND(v.amount)}`}
      review={(v) => {
        const rest = due - v.amount
        return (
          <MoneyReview
            action={`Hoàn cho khách · ${COUNTER_METHOD_LABELS[v.method]} · đơn ${issue.reservationCode}`}
            amount={v.amount}
            tone="out"
            details={[
              { label: 'Việc', value: `${kind} · ${formatVND(issue.amount)}` },
              ...(issue.refunded > 0 ? [{ label: 'Đã hoàn trước', value: formatVND(issue.refunded) }] : []),
              ...referenceDetail(v.method, v.reference, v.sharedReference),
              ...(v.note?.trim() ? [{ label: 'Ghi chú', value: v.note.trim() }] : []),
              {
                label: 'Sau khi ghi',
                value:
                  rest <= 0
                    ? 'Việc tự đóng'
                    : v.close
                      ? `Đóng việc, giữ lại ${formatVND(rest)}`
                      : `Việc vẫn mở, còn ${formatVND(rest)} chưa xử lý`,
              },
            ]}
          />
        )
      }}
    >
      <p className="mt-0 mb-4 text-sm text-body">
        Số tiền của việc: <span className="text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(issue.amount)}</span>
        {issue.refunded > 0 && (
          <span className="mt-1 block lining-nums tabular-nums">
            Đã hoàn {formatVND(issue.refunded)}, còn phải hoàn <span className="font-semibold text-ink">{formatVND(due)}</span>
          </span>
        )}
        {issue.detail && <span className="mt-1 block text-muted">{issue.detail}</span>}
      </p>
      <Form.Item
        name="amount"
        label="Số tiền hoàn"
        rules={amountRules(due, 'Không hoàn quá số còn phải hoàn của việc')}
        extra="Mặc định hoàn đủ số còn lại của việc. Không vượt số thực thu của đơn (máy chủ kiểm)."
      >
        <MoneyInput />
      </Form.Item>
      <CounterMethodFields kind="refund" viaOta={otaHeld(ledger.data) > 0} />
      {partial && (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          title={`Hoàn ít hơn số của việc: còn ${formatVND(due - (amount ?? 0))}.`}
          description={
            <Form.Item name="close" valuePropName="checked" className="mt-2 mb-0!">
              <Checkbox>Vẫn đóng việc (giữ lại phần còn lại)</Checkbox>
            </Form.Item>
          }
        />
      )}
      <Form.Item
        name="note"
        label={partial && close ? 'Lý do giữ lại phần còn lại' : 'Ghi chú'}
        dependencies={['amount', 'close']}
        required={partial && Boolean(close)}
        rules={[
          { required: partial && Boolean(close), whitespace: true, message: 'Ghi lý do giữ lại phần còn lại (ví dụ phí huỷ theo chính sách)' },
          { max: 300, message: 'Tối đa 300 ký tự' },
        ]}
      >
        <Input.TextArea rows={2} maxLength={300} showCount placeholder={partial && close ? 'Ví dụ: Giữ phí huỷ 30% theo gói giá' : undefined} />
      </Form.Item>
    </MoneyModal>
  )
}

interface AssignValues {
  reservationCode: string
  note: string
}

/** Gắn giao dịch "Không khớp đơn" vào một đơn: bắt buộc tra đơn trước và ghi cách đã xác minh người chuyển. */
function AssignIssueModal({ issue, open, onClose }: { issue: PaymentIssue; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<AssignValues>()
  const typed = ((Form.useWatch('reservationCode', form) as string | undefined) ?? '').trim().toUpperCase()
  const [lookup, setLookup] = useState('')
  const detail = useQuery({
    queryKey: keys.detail(lookup),
    queryFn: () => api.fetchReservation(lookup),
    enabled: lookup !== '',
    retry: false,
  })
  const ledger = useQuery({
    queryKey: keys.payments(lookup),
    queryFn: () => api.fetchPayments(lookup),
    enabled: lookup !== '' && detail.isSuccess,
    retry: false,
  })
  const r = detail.data
  const verified = lookup !== '' && lookup === typed && detail.isSuccess && ledger.isSuccess
  const blocked = r ? r.status === 'cancelled' || r.status === 'no_show' : false
  const over = ledger.data ? issue.amount - ledger.data.balanceDue : 0
  const assign = useMoneyMutation({
    mutationFn: (vars: AssignValues) => api.assignPaymentIssue(issue.id, vars),
    success: (_, vars) => `Đã gắn ${formatVND(issue.amount)} vào đơn ${vars.reservationCode}.`,
  })

  return (
    <MoneyModal<AssignValues>
      open={open}
      title="Gắn giao dịch vào đơn"
      form={form}
      initialValues={{ reservationCode: '', note: '' }}
      onClose={onClose}
      canProceed={verified && !blocked}
      onSubmit={(values) => assign.mutateAsync({ reservationCode: values.reservationCode.trim().toUpperCase(), note: values.note.trim() })}
      confirmText={(v) => `Xác nhận gắn vào ${v.reservationCode.trim().toUpperCase()}`}
      review={(v) => (
        <MoneyReview
          action={`Ghi tiền chuyển khoản payOS vào sổ đơn ${v.reservationCode.trim().toUpperCase()}`}
          amount={issue.amount}
          details={[
            { label: 'Mã GD', value: issue.txKey ?? '—' },
            { label: 'Khách của đơn', value: r?.guest.fullName ?? '—' },
            ...(ledger.data ? [{ label: 'Còn phải thu trước khi gắn', value: formatVND(ledger.data.balanceDue) }] : []),
            ...(over > 0 ? [{ label: 'Thừa', value: `${formatVND(over)}, tạo việc “Thu thừa” để hoàn` }] : []),
            { label: 'Đã xác minh', value: v.note.trim() },
          ]}
        />
      )}
    >
      <p className="mt-0 mb-4 text-sm text-body">
        Tiền về <span className="text-base font-semibold text-ink lining-nums tabular-nums">{formatVND(issue.amount)}</span>
        {issue.txKey && <span className="block text-xs break-all text-muted">GD: {issue.txKey}</span>}
        {issue.detail && <span className="mt-1 block text-muted">{issue.detail}</span>}
      </p>
      <Form.Item label="Mã đơn" required className="mb-2">
        <div className="flex gap-2">
          <Form.Item
            name="reservationCode"
            noStyle
            normalize={(v?: string) => v?.toUpperCase().replace(/\s+/g, '')}
            rules={[{ required: true, whitespace: true, message: 'Nhập mã đơn rồi bấm Tra đơn' }]}
          >
            <Input
              aria-label="Mã đơn"
              placeholder="Ví dụ: HS-241224-ABCD"
              maxLength={30}
              autoComplete="off"
              onPressEnter={(e) => {
                e.preventDefault()
                if (typed) setLookup(typed)
              }}
            />
          </Form.Item>
          <Button onClick={() => setLookup(typed)} disabled={!typed} loading={detail.isFetching || ledger.isFetching}>
            Tra đơn
          </Button>
        </div>
      </Form.Item>
      <div className="mb-4 min-h-6 text-sm" aria-live="polite">
        {lookup === '' ? (
          <span className="text-muted">Tra đơn để xem tên khách, trạng thái và số còn phải thu trước khi gắn.</span>
        ) : lookup !== typed ? (
          <span className="text-gold-dark">Mã đơn đã đổi, bấm Tra đơn lại.</span>
        ) : detail.isError ? (
          <Alert type="error" showIcon title={(detail.error as Error).message} />
        ) : !r || ledger.isPending ? (
          <Skeleton active paragraph={{ rows: 1 }} title={false} />
        ) : ledger.isError ? (
          <Alert type="error" showIcon title={(ledger.error as Error).message} />
        ) : (
          <div className="rounded-[4px] bg-mist px-3 py-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-ink">{r.guest.fullName}</span>
              <span className="text-muted">{r.guest.phone}</span>
              <StatusTag status={r.status} />
              <PaymentTag status={r.paymentStatus} net={blocked ? undefined : ledger.data.net} total={ledger.data.total} />
            </div>
            <div className="mt-1 text-muted">
              {r.roomName} · {dayjs(r.checkIn).format('DD/MM')}–{dayjs(r.checkOut).format('DD/MM/YYYY')} · Tổng {formatVND(ledger.data.total)} ·
              Còn phải thu <span className="font-semibold text-ink lining-nums tabular-nums">{formatVND(ledger.data.balanceDue)}</span>
            </div>
            {blocked && <div className="mt-2 font-medium text-danger">Đơn đã huỷ / không đến: không gắn tiền vào. Trả lại người chuyển rồi đóng việc.</div>}
            {!blocked && over > 0 && (
              <div className="mt-2 text-gold-dark">Gắn vào đơn này sẽ thừa {formatVND(over)}; hệ thống tạo việc “Thu thừa” để hoàn.</div>
            )}
          </div>
        )}
      </div>
      <Form.Item
        name="note"
        label="Đã xác minh người chuyển thế nào"
        rules={[
          { required: true, whitespace: true, message: 'Ghi cách đã xác minh người chuyển' },
          { max: 300, message: 'Tối đa 300 ký tự' },
        ]}
      >
        <Input.TextArea rows={2} maxLength={300} showCount placeholder="Ví dụ: Gọi khách SĐT 09xx, khách gửi ảnh biên lai chuyển khoản khớp số tiền và giờ" />
      </Form.Item>
    </MoneyModal>
  )
}

/** Hộp thoại đóng việc: bắt buộc ghi đã xử lý thế nào (máy chủ giới hạn 500 ký tự). */
export function ResolveIssueModal({ issue, onClose }: { issue: PaymentIssue | null; onClose: () => void }) {
  const [form] = Form.useForm<{ note: string }>()
  const resolve = useResolvePaymentIssue()
  const queryClient = useQueryClient()
  const { message } = App.useApp()

  async function submit({ note }: { note: string }) {
    if (!issue) return
    try {
      await resolve.mutateAsync({ id: issue.id, note: note.trim() })
      onClose()
    } catch (error) {
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
        // Người khác vừa đóng việc này → báo rồi làm mới danh sách
        void message.warning(error.message)
        void queryClient.invalidateQueries({ queryKey: keys.paymentIssues })
        if (issue.reservationCode) void queryClient.invalidateQueries({ queryKey: keys.onlinePayments(issue.reservationCode) })
        onClose()
        return
      }
      form.setFields([{ name: 'note', errors: [(error as Error).message] }])
    }
  }

  const kind = issue ? ISSUE_KIND_LABELS[issue.kind]?.label ?? issue.kind : ''

  return (
    <Modal
      open={issue !== null}
      title="Đóng việc (đã xử lý ngoài hệ thống)"
      okText="Đã xử lý"
      cancelText="Đóng"
      confirmLoading={resolve.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      {issue && (
        <p className="mt-0 mb-4 text-sm text-body">
          {kind} · <span className="font-semibold text-ink">{formatVND(issue.amount)}</span>
          {issue.reservationCode && ` · Đơn ${issue.reservationCode}`}
          {issue.detail && <span className="mt-1 block text-muted">{issue.detail}</span>}
        </p>
      )}
      <Form<{ note: string }> form={form} layout="vertical" initialValues={{ note: '' }} onFinish={submit}>
        <Form.Item
          name="note"
          label="Ghi chú xử lý"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng ghi cách đã xử lý' },
            { max: 500, message: 'Tối đa 500 ký tự' },
          ]}
          extra="Ghi đã chuyển trả bao nhiêu, mã giao dịch ngân hàng, hoặc lý do đóng việc."
        >
          <Input.TextArea rows={3} maxLength={500} showCount placeholder="Ví dụ: Đã chuyển trả 500.000đ, mã GD FT2701234567" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/** Bảng việc cần xử lý — dùng ở trang Đối soát thanh toán và thẻ Thanh toán online của đơn. */
export function PaymentIssueTable({
  issues,
  loading,
  showReservation = true,
  emptyText,
  pagination = false,
  size,
}: {
  issues: PaymentIssue[] | undefined
  loading?: boolean
  showReservation?: boolean
  emptyText: string
  pagination?: false | { current: number; pageSize: number; total?: number; onChange: (page: number) => void }
  size?: 'small' | 'middle'
}) {
  const can = useCan()
  const [resolving, setResolving] = useState<PaymentIssue | null>(null)
  const [action, setAction] = useState<{ issue: PaymentIssue; type: 'refund' | 'assign'; open: boolean; key: number } | null>(null)
  const canResolve = can('payment:record')
  const closeAction = () => setAction((a) => (a ? { ...a, open: false } : a))

  const columns: ColumnsType<PaymentIssue> = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (at: string) => (
        <div className="whitespace-nowrap">
          <div>{dayjs(at).format('DD/MM/YYYY')}</div>
          <div className="text-xs text-muted">{dayjs(at).format('HH:mm')}</div>
        </div>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'kind',
      key: 'kind',
      render: (kind: PaymentIssue['kind']) => {
        const meta = ISSUE_KIND_LABELS[kind]
        return <Tag color={meta?.color}>{meta?.label ?? kind}</Tag>
      },
    },
    ...(showReservation
      ? [
          {
            title: 'Đơn',
            key: 'reservation',
            render: (_: unknown, i: PaymentIssue) =>
              i.reservationCode ? (
                <Link to={`/dat-phong/${encodeURIComponent(i.reservationCode)}`} className="font-medium">
                  {i.reservationCode}
                </Link>
              ) : (
                <span className="text-muted">Không rõ đơn</span>
              ),
          },
        ]
      : []),
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (amount: number, i) => (
        <div className="lining-nums tabular-nums">
          <span className="font-medium text-ink">{formatVND(amount)}</span>
          {i.resolution === 'open' && i.refunded > 0 && (
            <div className="text-xs whitespace-nowrap text-muted">Còn hoàn {formatVND(i.remaining)}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Chi tiết',
      key: 'detail',
      render: (_, i) => (
        <div className="max-w-[300px] min-w-56 text-sm">
          <div className="text-body">{i.detail || '—'}</div>
          {i.txKey && <div className="text-xs break-all text-muted">GD: {i.txKey}</div>}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'resolution',
      render: (_, i) =>
        i.resolution === 'open' ? (
          <Tag color="gold">Chưa xử lý</Tag>
        ) : (
          <div className="max-w-xs text-sm">
            <Tag color="green">Đã xử lý</Tag>
            <div className="mt-1 text-xs text-muted">
              {i.resolvedBy ?? '—'}
              {i.resolvedAt && ` · ${formatDateTime(i.resolvedAt)}`}
            </div>
            {i.resolutionNote && <div className="mt-0.5 text-body">{i.resolutionNote}</div>}
          </div>
        ),
    },
    ...(canResolve
      ? [
          {
            title: <span className="sr-only">Thao tác</span>,
            key: 'actions',
            align: 'right' as const,
            // Cột thao tác luôn nhìn thấy khi bảng phải cuộn ngang
            fixed: 'right' as const,
            render: (_: unknown, i: PaymentIssue) =>
              i.resolution === 'open' && (
                <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:justify-end">
                  {canRefundIssue(i) && (
                    <Button
                      size="small"
                      type="primary"
                      icon={<RollbackOutlined aria-hidden="true" />}
                      onClick={() => setAction({ issue: i, type: 'refund', open: true, key: (action?.key ?? 0) + 1 })}
                    >
                      Hoàn tiền
                    </Button>
                  )}
                  {canAssignIssue(i) && (
                    <Button
                      size="small"
                      type="primary"
                      icon={<LinkOutlined aria-hidden="true" />}
                      onClick={() => setAction({ issue: i, type: 'assign', open: true, key: (action?.key ?? 0) + 1 })}
                    >
                      Gắn vào đơn
                    </Button>
                  )}
                  <Button
                    size="small"
                    icon={<CheckOutlined aria-hidden="true" />}
                    title="Đã xử lý ngoài hệ thống"
                    onClick={() => setResolving(i)}
                  >
                    Đóng việc
                  </Button>
                </div>
              ),
          },
        ]
      : []),
  ]

  return (
    <>
      <Table<PaymentIssue>
        rowKey="id"
        size={size}
        columns={columns}
        dataSource={issues}
        loading={loading}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText }}
        pagination={
          pagination && {
            ...pagination,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }
        }
      />
      <ResolveIssueModal issue={resolving} onClose={() => setResolving(null)} />
      {action?.type === 'refund' && <RefundIssueModal key={action.key} issue={action.issue} open={action.open} onClose={closeAction} />}
      {action?.type === 'assign' && <AssignIssueModal key={action.key} issue={action.issue} open={action.open} onClose={closeAction} />}
    </>
  )
}
