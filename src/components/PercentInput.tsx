import { InputNumber, type InputNumberProps } from 'antd'

/**
 * Ô nhập phần trăm, giữ đúng phần thập phân: gõ "1.5" hay "1,5" đều là 1,5%.
 * KHÔNG dùng PriceInput cho %: ở đó dấu chấm là ngăn cách hàng nghìn nên "1.5" thành 15.
 * Không đặt min/max để InputNumber khỏi tự kẹp số — kiểm bằng rules của form.
 */
export function PercentInput(props: Omit<InputNumberProps<number>, 'min' | 'max'>) {
  return <InputNumber<number> step={1} {...props} className="w-full!" suffix="%" inputMode="decimal" decimalSeparator="," />
}
