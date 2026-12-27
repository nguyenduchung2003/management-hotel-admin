import { formatVND } from '@/utils/money'
import type { CounterCollectMethod, CounterRefundMethod, PaymentEntry, PaymentKind, PaymentLedger } from '@/types/reservation'

// Quy tắc tiền tại quầy — khớp BillingService.checkCounterMoney của be_admin để form chặn trước khi máy chủ từ chối.

export const COLLECT_METHODS: readonly CounterCollectMethod[] = ['cash', 'bank_transfer', 'card']
export const REFUND_METHODS: readonly CounterRefundMethod[] = ['cash', 'bank_transfer']

type CounterMethod = CounterCollectMethod | CounterRefundMethod

/** Nhãn ở form (rõ hành động hơn nhãn trong sổ). */
export const COUNTER_METHOD_LABELS: Record<CounterMethod, string> = {
  cash: 'Tiền mặt',
  bank_transfer: 'Chuyển khoản',
  card: 'Quẹt thẻ',
  ota: 'Qua OTA',
}

/** `viaOta`: OTA còn giữ tiền của khách nên có thể hoàn qua OTA. */
export const counterMethods = (kind: PaymentKind, viaOta = false): readonly CounterMethod[] =>
  kind === 'refund' ? (viaOta ? ['ota', ...REFUND_METHODS] : REFUND_METHODS) : COLLECT_METHODS

/** Tiền OTA thu hộ còn lại trong sổ đơn. */
export const otaHeld = (ledger: PaymentLedger | undefined) =>
  (ledger?.items ?? []).filter((e) => e.method === 'ota').reduce((sum, e) => sum + (e.kind === 'refund' ? -e.amount : e.amount), 0)

/** Trường mã giao dịch theo phương thức: nhãn, bắt buộc hay không, lấy ở đâu. */
export function referenceMeta(method: CounterMethod | undefined, kind: PaymentKind) {
  if (method === 'bank_transfer') {
    return {
      required: true,
      label: 'Mã giao dịch ngân hàng',
      help:
        kind === 'refund'
          ? 'Mã giao dịch của lệnh chuyển trả cho khách, xem trong app ngân hàng của homestay (mục lịch sử giao dịch).'
          : 'Mã giao dịch trên sao kê / app ngân hàng của homestay (thường bắt đầu bằng FT…). Không dùng nội dung chuyển khoản.',
      requiredMessage: 'Chuyển khoản bắt buộc nhập mã giao dịch ngân hàng',
      placeholder: 'Ví dụ: FT24356123456',
    }
  }
  if (method === 'card') {
    return {
      required: true,
      label: 'Mã chuẩn chi / số hoá đơn POS',
      help: 'In trên phiếu máy POS sau khi quẹt thẻ (dòng "Mã chuẩn chi", "APPR CODE" hoặc "Số HĐ").',
      requiredMessage: 'Quẹt thẻ bắt buộc nhập mã chuẩn chi hoặc số hoá đơn POS',
      placeholder: 'Ví dụ: 123456',
    }
  }
  if (method === 'ota') {
    return {
      required: false,
      label: 'Mã hoàn tiền bên OTA (không bắt buộc)',
      help: 'OTA tự trả lại khách phần tiền OTA đã thu, homestay không chi tiền. Nhớ huỷ đơn trên trang quản lý của OTA.',
      requiredMessage: '',
      placeholder: undefined,
    }
  }
  return {
    required: false,
    label: 'Số phiếu (không bắt buộc)',
    help: 'Số phiếu thu/chi giấy nếu có.',
    requiredMessage: '',
    placeholder: undefined,
  }
}

/**
 * Mã yêu cầu chống ghi trùng: sinh MỘT lần mỗi lần mở form/hộp thoại và gửi lại đúng mã đó nếu bấm lại/thử lại —
 * máy chủ thấy mã đã dùng thì trả kết quả cũ, không ghi dòng thứ hai.
 */
export function newRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Dự phòng khi trang không chạy trong secure context
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Dòng đảo được: không phải tiền payOS (có chứng từ ngân hàng), không phải dòng đảo, chưa bị đảo. */
export const isReversible = (entry: Pick<PaymentEntry, 'method' | 'reversesId' | 'reversedById'>) =>
  entry.method !== 'payos' && entry.reversesId === null && entry.reversedById === null

/** Cờ “trả chung nhiều đơn” chỉ có nghĩa khi có mã giao dịch (không phải tiền mặt). */
export const sharedFlag = (method: CounterMethod | undefined, shared: boolean | undefined) =>
  method !== 'cash' && method !== 'ota' && shared ? true : undefined

/** Dòng mã giao dịch ở bước xem lại; rỗng khi không nhập. */
export const referenceDetail = (method: CounterMethod | undefined, reference?: string, shared?: boolean) =>
  reference?.trim()
    ? [{ label: 'Mã giao dịch', value: `${reference.trim()}${sharedFlag(method, shared) ? ' (trả chung nhiều đơn)' : ''}` }]
    : []

export { moneyInputProps } from '@/utils/money'

/** Luật số tiền: bắt buộc, > 0, ≤ trần (nêu rõ trần trong thông báo). */
export const amountRules = (max: number, overMessage: string) => [
  { required: true, message: 'Nhập số tiền' },
  {
    validator: (_: unknown, value?: number | null) =>
      value === undefined || value === null
        ? Promise.resolve()
        : value < 1
          ? Promise.reject(new Error('Số tiền phải lớn hơn 0'))
          : value > max
            ? Promise.reject(new Error(`${overMessage} (${formatVND(max)})`))
            : Promise.resolve(),
  },
]

