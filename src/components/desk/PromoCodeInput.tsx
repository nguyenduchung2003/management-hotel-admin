import { AutoComplete } from 'antd'
import { useUsablePromotions } from '@/api/desk'
import { formatVND } from '@/utils/money'

/** Ô mã ưu đãi: gõ tay, hoặc chọn trong các mã đang dùng được cho hạng phòng và kỳ ở này (máy chủ lọc). */
export function PromoCodeInput({
  id,
  value,
  onChange,
  query,
  disabled,
}: {
  id?: string
  value?: string
  onChange?: (code: string) => void
  query: { roomId: string; ratePlanId: string; checkIn: string; checkOut: string } | null
  disabled?: boolean
}) {
  const promotions = useUsablePromotions(query)
  const list = promotions.data ?? []
  return (
    <>
      <AutoComplete
        id={id}
        value={value}
        onChange={(code: string) => onChange?.(code)}
        disabled={disabled}
        allowClear
        maxLength={20}
        placeholder="Chọn hoặc gõ mã"
        className="w-full"
        showSearch={{ filterOption: (input, option) => String(option?.value ?? '').includes(input.trim().toUpperCase()) }}
        options={list.map((p) => ({
          value: p.code,
          label: (
            <span className="block py-0.5 whitespace-normal">
              <span className="flex justify-between gap-3">
                <b className="text-ink">{p.code}</b>
                <span className="lining-nums tabular-nums">giảm {formatVND(p.discount)}</span>
              </span>
              <span className="block text-xs text-muted">
                {p.label}
                {p.memberOnly && ' · chỉ dành cho thành viên'}
              </span>
            </span>
          ),
        }))}
      />
      {query && promotions.isSuccess && !value && (
        <span className="mt-1 block text-sm text-muted">
          {list.length > 0 ? `${list.length} mã đang dùng được cho đơn này, bấm vào ô để chọn.` : 'Không có mã nào dùng được cho đơn này.'}
        </span>
      )}
    </>
  )
}
