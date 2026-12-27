import type { BookingQuote } from '@/types/reservation'
import { formatVND } from '@/utils/money'

/** Báo giá theo đúng các dòng máy chủ tính: tiền phòng mỗi nhóm đêm cùng giá một dòng. */
export function QuoteSummary({ quote }: { quote: BookingQuote }) {
  const prices = new Set(quote.nightly.filter((night) => night.charged).map((night) => night.price))
  return (
    <div className="text-sm">
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {quote.lines.map((line, index) => (
          <li key={`${index}-${line.label}`} className="flex justify-between gap-4">
            <span className="min-w-0">{line.label}</span>
            <span className={line.amount < 0 ? 'font-medium whitespace-nowrap text-[#2E7D5B]' : 'font-medium whitespace-nowrap text-ink'}>
              {formatVND(line.amount)}
            </span>
          </li>
        ))}
        {prices.size > 1 && (
          <li className="flex justify-between gap-4 text-muted">
            <span>Giá phòng trung bình mỗi đêm (các đêm khác giá)</span>
            <span className="whitespace-nowrap">{formatVND(quote.pricePerNight)}</span>
          </li>
        )}
        <li className="flex justify-between gap-4 text-muted">
          <span>Thuế & phí</span>
          <span>Đã bao gồm</span>
        </li>
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="font-semibold text-ink">Tổng cộng</span>
        <span className="text-xl font-bold text-gold-dark">{formatVND(quote.total)}</span>
      </div>
    </div>
  )
}
