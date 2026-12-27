import type { CatalogPrice, PricedModule } from '@/types/homestay'
import { catalogPriceText } from '@/utils/catalogPrice'
import { formatVND } from '@/utils/money'
import { formatDate } from '@/utils/stay'

/** Giá hẹn gần nhất của một mục danh mục. */
export function NextPriceTag({ module, price }: { module: PricedModule; price: CatalogPrice | null }) {
  if (!price) return <span className="text-muted">—</span>
  return (
    <span className="inline-flex flex-col rounded-[2px] bg-gold-tint px-2 py-1 text-xs text-[#6E4C17]">
      <span>Từ {formatDate(price.effectiveFrom)}</span>
      <span className="font-semibold">{catalogPriceText(module, price)}</span>
      {price.weekendValue !== null && <span>Cuối tuần {formatVND(price.weekendValue)}</span>}
    </span>
  )
}
