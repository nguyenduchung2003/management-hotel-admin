import { InputNumber, type InputNumberProps } from 'antd'

/** Ô nhập hệ số giá ("0,9" hay "0.9" đều được). Không đặt min/max để InputNumber khỏi tự kẹp số — kiểm bằng `factorRules`. */
export function FactorInput(props: Omit<InputNumberProps<number>, 'min' | 'max'>) {
  return <InputNumber<number> step={0.05} {...props} className="w-full!" prefix="×" inputMode="decimal" decimalSeparator="," />
}
