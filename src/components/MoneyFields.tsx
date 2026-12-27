import { Alert, Checkbox, Form, Input, InputNumber, Radio } from 'antd'
import type { NamePath } from 'antd/es/form/interface'
import type { ReactNode } from 'react'
import { CashShiftHint } from '@/components/cash/CashShiftHint'
import type { CounterCollectMethod, PaymentKind } from '@/types/reservation'
import { COUNTER_METHOD_LABELS, counterMethods, moneyInputProps, referenceMeta } from '@/utils/cashier'
import { formatVND } from '@/utils/money'

/**
 * Hình thức thu/hoàn + mã giao dịch, dùng chung cho mọi form tiền tại quầy. Chỉ hiện phương thức hợp lệ theo loại
 * (thu: tiền mặt / chuyển khoản / quẹt thẻ; hoàn: tiền mặt / chuyển khoản); nhãn + bắt buộc của ô mã đổi theo phương thức.
 * Phải nằm trong một antd Form.
 */
export function CounterMethodFields({
  kind,
  methodName = 'method',
  referenceName = 'reference',
  sharedName = 'sharedReference',
  methodLabel,
  viaOta = false,
}: {
  kind: PaymentKind
  methodName?: NamePath
  referenceName?: NamePath
  /** Ô “giao dịch trả chung nhiều đơn”: cho phép trùng mã với đơn khác. */
  sharedName?: NamePath
  methodLabel?: string
  /** Hoàn tiền: thêm lựa chọn “Qua OTA” khi OTA còn giữ tiền của khách. */
  viaOta?: boolean
}) {
  const form = Form.useFormInstance()
  const method = Form.useWatch(methodName, form) as CounterCollectMethod | undefined
  const meta = referenceMeta(method, kind)

  return (
    <>
      <Form.Item
        name={methodName}
        label={methodLabel ?? (kind === 'refund' ? 'Hình thức hoàn' : 'Hình thức thu')}
        rules={[{ required: true, message: kind === 'refund' ? 'Chọn hình thức hoàn' : 'Chọn hình thức thu' }]}
      >
        <Radio.Group
          optionType="button"
          buttonStyle="solid"
          onChange={() => {
            // Đổi phương thức → kiểm lại ô mã theo quy tắc mới (đang hiện lỗi "bắt buộc" của chuyển khoản thì xoá)
            form.setFields([{ name: referenceName, errors: [] }])
          }}
          options={counterMethods(kind, viaOta).map((value) => ({ value, label: COUNTER_METHOD_LABELS[value] }))}
        />
      </Form.Item>
      {method === 'cash' && <CashShiftHint />}
      <Form.Item
        name={referenceName}
        label={meta.label}
        dependencies={[methodName]}
        required={meta.required}
        extra={meta.help}
        normalize={(value?: string) => value?.replace(/\s+/g, ' ').trimStart()}
        rules={[
          { required: meta.required, whitespace: true, message: meta.requiredMessage },
          { max: 100, message: 'Tối đa 100 ký tự' },
        ]}
      >
        <Input maxLength={100} placeholder={meta.placeholder} autoComplete="off" spellCheck={false} />
      </Form.Item>
      {meta.required && (
        <Form.Item name={sharedName} valuePropName="checked" className="-mt-2 mb-4">
          <Checkbox>{kind === 'refund' ? 'Lệnh chuyển này trả chung nhiều đơn' : 'Giao dịch này trả chung nhiều đơn'}</Checkbox>
        </Form.Item>
      )}
    </>
  )
}

/**
 * Ô nhập số tiền VND có dấu chấm ngăn cách. Không kẹp (clamp) về trần: nhập quá trần thì luật của form báo lỗi cạnh ô,
 * để lễ tân thấy mình nhập sai thay vì số tiền bị đổi ngầm.
 */
export function MoneyInput(props: { disabled?: boolean; id?: string; value?: number; onChange?: (v: number | null) => void }) {
  return (
    <InputNumber<number>
      {...props}
      max={1_000_000_000}
      className="w-full!"
      suffix="đ"
      inputMode="numeric"
      formatter={moneyInputProps.formatter}
      parser={moneyInputProps.parser}
    />
  )
}

/**
 * Bước xem lại trước khi ghi tiền: câu tóm tắt rõ hành động, số tiền in đậm cỡ lớn, các dòng chi tiết.
 * `tone` = 'out' cho tiền ra (hoàn) để không nhầm với tiền vào.
 */
export function MoneyReview({
  action,
  amount,
  tone = 'in',
  details,
  note,
}: {
  action: string
  amount: number | null
  tone?: 'in' | 'out' | 'none'
  details: { label: string; value: ReactNode }[]
  note?: ReactNode
}) {
  return (
    <div className="rounded-[4px] bg-mist px-4 py-4" aria-live="polite">
      <div className="text-sm font-medium text-body">{action}</div>
      {amount !== null && (
        <div
          className={
            tone === 'out'
              ? 'mt-1 text-[32px] leading-tight font-bold text-[#6B3FA0] lining-nums tabular-nums'
              : 'mt-1 text-[32px] leading-tight font-bold text-ink lining-nums tabular-nums'
          }
        >
          {tone === 'out' ? '−' : ''}
          {formatVND(amount)}
        </div>
      )}
      <dl className="m-0 mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {details.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-muted">{row.label}</dt>
            <dd className="m-0 break-words text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
      {note && <div className="mt-3 text-sm text-body">{note}</div>}
    </div>
  )
}

/** Lỗi máy chủ hiện ngay trong hộp thoại (nguyên `message`), có role="alert" cho trình đọc màn hình. */
export function MoneyError({ error }: { error: string | null }) {
  if (!error) return null
  return <Alert type="error" showIcon role="alert" className="mb-4" title={error} />
}
