import { Button, Form, Modal, type FormInstance } from 'antd'
import { useRef, useState, type ReactNode } from 'react'
import { MoneyError } from '@/components/MoneyFields'
import { newRequestId } from '@/utils/cashier'

/**
 * Hộp thoại tiền hai bước: điền form → "Xem lại" (tóm tắt, số tiền in đậm) → nút xác nhận mới gửi.
 *
 * Chống thao tác nhầm / ghi trùng:
 * - `requestId` sinh MỘT lần khi hộp thoại được mount (cha đặt `key` mới mỗi lần mở) và gửi lại đúng mã đó khi bấm lại
 *   hoặc thử lại sau lỗi → máy chủ không ghi hai dòng.
 * - Đang gửi thì chặn bấm lần hai (ref, không chờ React render lại), không cho đóng bằng Esc / bấm nền / nút X.
 * - Lỗi máy chủ hiện nguyên văn trong hộp thoại và quay về bước form để sửa.
 */
export function MoneyModal<T extends object>({
  open,
  title,
  form,
  initialValues,
  onClose,
  onSubmit,
  review,
  confirmText,
  danger = false,
  reviewText = 'Xem lại',
  skipReview = false,
  children,
  width,
  canProceed = true,
}: {
  open: boolean
  title: ReactNode
  form: FormInstance<T>
  initialValues?: Partial<T>
  onClose: () => void
  onSubmit: (values: T, requestId: string) => Promise<unknown>
  /** Nội dung bước xem lại từ giá trị form đã hợp lệ. */
  review: (values: T) => ReactNode
  confirmText: string | ((values: T) => string)
  danger?: boolean
  reviewText?: string
  /** Không cần bước xem lại (thao tác không có tiền) — nút chính gửi luôn. */
  skipReview?: boolean
  children: ReactNode
  width?: number
  /** false = dữ liệu cần thiết chưa sẵn sàng (đang tải sổ…) → khoá nút chính. */
  canProceed?: boolean
}) {
  const [requestId] = useState(newRequestId)
  const [reviewing, setReviewing] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  async function submit(values: T) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    try {
      await onSubmit(values, requestId)
      onClose()
    } catch (e) {
      setError((e as Error).message || 'Không ghi được, vui lòng thử lại.')
      setReviewing(null)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  async function next() {
    try {
      const values = (await form.validateFields()) as T
      // validateFields chỉ trả các trường đang hiện; gộp với toàn bộ giá trị để không mất trường ẩn có điều kiện
      const all = { ...form.getFieldsValue(true), ...values } as T
      setError(null)
      if (skipReview) void submit(all)
      else setReviewing(all)
    } catch {
      // antd đã hiện lỗi cạnh từng ô
    }
  }

  const confirmLabel = reviewing ? (typeof confirmText === 'function' ? confirmText(reviewing) : confirmText) : ''

  return (
    <Modal
      open={open}
      title={title}
      width={width}
      onCancel={() => {
        if (!busy.current) onClose()
      }}
      mask={{ closable: false }}
      keyboard={!pending}
      closable={!pending}
      destroyOnHidden
      footer={
        reviewing ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setReviewing(null)} disabled={pending}>
              Sửa lại
            </Button>
            <Button type="primary" danger={danger} loading={pending} disabled={pending || !canProceed} onClick={() => void submit(reviewing)}>
              {confirmLabel}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={onClose} disabled={pending}>
              Đóng
            </Button>
            <Button type="primary" danger={danger && skipReview} loading={pending} disabled={pending || !canProceed} onClick={() => void next()}>
              {skipReview && typeof confirmText === 'string' ? confirmText : reviewText}
            </Button>
          </div>
        )
      }
    >
      <MoneyError error={error} />
      {reviewing && review(reviewing)}
      {/* Form vẫn mount khi xem lại để giữ giá trị; chỉ ẩn đi */}
      <div hidden={reviewing !== null}>
        <Form<T>
          form={form}
          layout="vertical"
          requiredMark
          initialValues={initialValues}
          disabled={pending}
          onFinish={() => {
            if (canProceed) void next()
          }}
        >
          {children}
          {/* Enter trong ô nhập → sang bước xem lại */}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </Form>
      </div>
    </Modal>
  )
}
