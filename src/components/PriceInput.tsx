import { InputNumber, type InputNumberProps } from 'antd'
import { moneyInputProps } from '@/utils/money'

/**
 * Ô nhập giá danh mục. Form.Item truyền value/onChange vào đây — chuyển tiếp xuống InputNumber.
 * - Xoá trắng = rỗng (không thành 0), nên gõ lại không bị dính số 0 (lỗi cũ: "800000" ra 8.000.000).
 * - Không đặt min/max: InputNumber sẽ tự kẹp số khi rời ô (gõ 200 triệu thành 100 triệu mà không báo). Sàn / trần
 *   kiểm bằng {@link priceRules} để báo lỗi cạnh ô.
 */
export function PriceInput(props: Omit<InputNumberProps<number>, 'min' | 'max'>) {
  return (
    <InputNumber<number>
      step={10_000}
      {...props}
      className="w-full!"
      suffix="đ"
      inputMode="numeric"
      precision={0}
      formatter={moneyInputProps.formatter}
      parser={moneyInputProps.parser}
    />
  )
}
