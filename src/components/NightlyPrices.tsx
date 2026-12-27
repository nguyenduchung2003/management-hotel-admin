import type { NightPrice } from '@/types/reservation'
import { cn } from '@/utils/cn'
import { formatVND } from '@/utils/money'
import { formatStayDate } from '@/utils/stay'

/** "Ngày thường" không cần ghi; chỉ nêu lý do khi giá khác ngày thường. */
const kindText = (night: NightPrice) => (night.kind === 'weekend' ? 'Cuối tuần' : night.kind === 'season' ? (night.label ?? 'Dịp lễ') : null)

/** Giá từng đêm; đêm đã bỏ khi rút ngắn kỳ ở vẫn hiện, gạch ngang kèm chữ "Đã bỏ". */
export function NightlyPrices({ nights, className }: { nights: NightPrice[]; className?: string }) {
  return (
    <ul className={cn('m-0 list-none p-0 text-sm', className)}>
      {nights.map((night, index) => {
        const kind = kindText(night)
        return (
          // Một ngày có thể có hai dòng: đêm đã bỏ rồi gia hạn lại
          <li key={`${index}-${night.date}`} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5">
            <span className="min-w-0">
              <span className={night.charged ? undefined : 'text-muted line-through'}>{formatStayDate(night.date)}</span>
              {kind && <span className="text-muted"> · {kind}</span>}
              {!night.charged && <span className="font-medium text-danger"> · Đã bỏ</span>}
            </span>
            <span
              className={cn('whitespace-nowrap lining-nums tabular-nums', night.charged ? 'font-medium text-ink' : 'text-muted line-through')}
            >
              {formatVND(night.price)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
