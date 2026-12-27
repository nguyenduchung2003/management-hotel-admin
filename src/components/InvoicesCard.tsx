import { FileTextOutlined, PrinterOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Form, Input, Modal, Popconfirm, Skeleton, Tag, Tooltip } from 'antd'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useInvoices, useHomestayInfo } from '@/api/queries'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { Invoice, Reservation } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { formatDate, formatDateTime } from '@/utils/stay'

const INVOICE_KEYS = [keys.reservations] as const

/** Khớp quy tắc máy chủ: đã nhận/trả phòng hoặc đã thanh toán/hoàn tiền. */
const canIssue = (r: Reservation) =>
  r.status === 'checked_in' || r.status === 'checked_out' || r.paymentStatus === 'paid' || r.paymentStatus === 'refunded'

function InvoiceStatusTag({ invoice }: { invoice: Invoice }) {
  return invoice.invoiceStatus === 'issued' ? <Tag color="green">Hiệu lực</Tag> : <Tag color="red">Đã huỷ</Tag>
}

/** Bố cục in được: khi in chỉ phần `.invoice-print` hiện ra (xem index.css). */
function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const settings = useHomestayInfo()
  return (
    <div className="invoice-print text-sm text-ink">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div>
          <div className="font-serif text-lg font-bold text-forest">{settings.data?.name ?? 'Homestay'}</div>
          {settings.data && (
            <div className="text-xs text-muted">
              {[settings.data.address, settings.data.phone, settings.data.email].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
        <div className="text-right">
          <div className="text-base font-semibold">HOÁ ĐƠN</div>
          <div className="font-mono">{invoice.invoiceNo}</div>
          <div className="text-xs text-muted">
            Lần {invoice.version} · {formatDateTime(invoice.issuedAt)}
          </div>
          <InvoiceStatusTag invoice={invoice} />
        </div>
      </div>

      {invoice.invoiceStatus === 'void' && (
        <p className="mt-3 mb-0 border border-[#E5B8B8] bg-[#FBEFEF] p-2 text-[#8A1F1F]">
          Đã huỷ lúc {invoice.voidedAt ? formatDateTime(invoice.voidedAt) : '—'} bởi {invoice.voidedBy ?? '—'} · Lý do: {invoice.voidReason}
        </p>
      )}

      <dl className="my-3 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        <div>
          <dt className="inline text-muted">Khách: </dt>
          <dd className="inline">{invoice.guestFullName}</dd>
        </div>
        <div>
          <dt className="inline text-muted">Liên hệ: </dt>
          <dd className="inline">
            {[invoice.guestPhone, invoice.guestEmail].filter(Boolean).join(' · ')}
          </dd>
        </div>
        <div>
          <dt className="inline text-muted">Đặt phòng: </dt>
          <dd className="inline font-mono">{invoice.reservationCode}</dd>
        </div>
        <div>
          <dt className="inline text-muted">Phòng: </dt>
          <dd className="inline">
            {invoice.roomTypeName}
            {invoice.roomNumber ? ` · Số ${invoice.roomNumber}` : ''}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="inline text-muted">Lưu trú: </dt>
          <dd className="inline">
            {formatDate(invoice.checkIn)} – {formatDate(invoice.checkOut)} ({invoice.nights} đêm)
          </dd>
        </div>
      </dl>

      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Chi tiết hoá đơn {invoice.invoiceNo}</caption>
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th scope="col" className="py-1.5 font-medium">
              Nội dung
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              SL
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              Đơn giá
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              Thành tiền
            </th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={`${index}-${line.label}`} className="border-b border-line">
              <td className="py-1.5 pr-2">{line.label}</td>
              <td className="py-1.5 text-right">{line.quantity}</td>
              <td className="py-1.5 text-right">{formatVND(line.unitPrice)}</td>
              <td className={line.amount < 0 ? 'py-1.5 text-right text-[#2E7D5B]' : 'py-1.5 text-right'}>{formatVND(line.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {(
            [
              ['Tạm tính', invoice.subtotal],
              ...(invoice.discount > 0 ? ([['Giảm giá', -invoice.discount]] as const) : []),
              ['Tổng cộng', invoice.total],
              ['Đã thanh toán', invoice.paid],
              ['Còn phải trả', invoice.balanceDue],
            ] as const
          ).map(([label, value]) => (
            <tr key={label} className={label === 'Tổng cộng' ? 'font-semibold' : undefined}>
              <th scope="row" colSpan={3} className="py-1 text-right font-normal">
                {label}
              </th>
              <td className="py-1 text-right">{formatVND(value)}</td>
            </tr>
          ))}
        </tfoot>
      </table>
      <p className="mt-3 mb-0 text-xs text-muted">Giá đã bao gồm thuế & phí. Hoá đơn lập theo giá đã chốt của đơn.</p>
    </div>
  )
}

function VoidModal({ invoice, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  const [form] = Form.useForm<{ reason: string }>()
  const voidIt = useSaveMutation({
    mutationFn: (reason: string) => api.voidInvoice(invoice!.invoiceNo, reason),
    invalidate: INVOICE_KEYS,
    success: 'Đã huỷ hoá đơn.',
  })
  return (
    <Modal
      open={invoice !== null}
      title={invoice ? `Huỷ hoá đơn ${invoice.invoiceNo}` : 'Huỷ hoá đơn'}
      okText="Huỷ hoá đơn"
      okButtonProps={{ danger: true }}
      cancelText="Đóng"
      confirmLoading={voidIt.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async ({ reason }) => {
          try {
            await voidIt.mutateAsync(reason.trim())
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <Form.Item name="reason" label="Lý do huỷ" rules={[{ required: true, whitespace: true, message: 'Nhập lý do huỷ' }]}>
          <Input.TextArea autoFocus maxLength={300} rows={3} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/** Các phiên bản hoá đơn của một đặt phòng: phát hành, phát hành lại, xem/in, huỷ. */
export function InvoicesCard({ reservation }: { reservation: Reservation }) {
  const query = useInvoices(reservation.code)
  const can = useCan()
  const [viewing, setViewing] = useState<Invoice | null>(null)
  const [voiding, setVoiding] = useState<Invoice | null>(null)
  const issue = useSaveMutation({
    mutationFn: () => api.issueInvoice(reservation.code),
    invalidate: INVOICE_KEYS,
    success: 'Đã phát hành hoá đơn.',
  })
  const invoices = query.data ?? []
  const issued = invoices.find((i) => i.invoiceStatus === 'issued')
  const hasIssued = issued !== undefined
  const allowed = canIssue(reservation)

  const issueButton = hasIssued ? (
    <Popconfirm
      title="Phát hành lại hoá đơn?"
      description="Hoá đơn hiện tại sẽ bị huỷ với lý do “Phát hành lại”."
      okText="Phát hành lại"
      cancelText="Đóng"
      onConfirm={() => issue.mutateAsync().catch(() => undefined)}
    >
      <Button size="small" loading={issue.isPending} disabled={!allowed}>
        Phát hành lại
      </Button>
    </Popconfirm>
  ) : (
    <Button size="small" type="primary" loading={issue.isPending} disabled={!allowed} onClick={() => issue.mutate()}>
      Phát hành hoá đơn
    </Button>
  )

  return (
    <Card
      title="Hoá đơn"
      extra={
        allowed ? (
          issueButton
        ) : (
          <Tooltip title="Chỉ phát hành khi khách đã nhận/trả phòng hoặc đã thanh toán.">
            <span>{issueButton}</span>
          </Tooltip>
        )
      }
    >
      {issued && issued.total !== reservation.quote.total && (
        <Alert
          type="warning"
          showIcon
          className="mb-3"
          title={`Tổng đơn đã đổi thành ${formatVND(reservation.quote.total)} sau khi phát hành ${issued.invoiceNo} (${formatVND(issued.total)}).`}
          description="Bấm “Phát hành lại” để hoá đơn khớp với đơn."
        />
      )}
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Skeleton active title={false} paragraph={{ rows: 2 }} />
      ) : invoices.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa phát hành hoá đơn. Hoá đơn tự phát hành khi trả phòng." />
      ) : (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {invoices.map((invoice) => (
            <li key={invoice.invoiceNo} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className={invoice.invoiceStatus === 'void' ? 'opacity-70' : undefined}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-medium text-ink">{invoice.invoiceNo}</span>
                  <InvoiceStatusTag invoice={invoice} />
                </div>
                <div className="text-xs text-muted">
                  Lần {invoice.version} · {formatDateTime(invoice.issuedAt)} · {formatVND(invoice.total)}
                  {invoice.voidReason ? ` · Huỷ: ${invoice.voidReason}` : ''}
                </div>
              </div>
              <div>
                <Button size="small" type="link" icon={<FileTextOutlined />} onClick={() => setViewing(invoice)}>
                  Xem
                </Button>
                {invoice.invoiceStatus === 'issued' && can('invoice:void') && (
                  <Button size="small" type="link" danger onClick={() => setVoiding(invoice)}>
                    Huỷ
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={viewing !== null}
        title={viewing ? `Hoá đơn ${viewing.invoiceNo}` : 'Hoá đơn'}
        width={760}
        onCancel={() => setViewing(null)}
        footer={[
          <Button key="close" onClick={() => setViewing(null)}>
            Đóng
          </Button>,
          <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
            In hoá đơn
          </Button>,
        ]}
        destroyOnHidden
      >
        {viewing && <InvoiceDocument invoice={viewing} />}
      </Modal>
      <VoidModal key={voiding?.invoiceNo ?? 'none'} invoice={voiding} onClose={() => setVoiding(null)} />
    </Card>
  )
}
