import { formatVND } from '@/utils/money'

/** Tổng đơn trước → sau khi sửa và số khách còn phải trả / được hoàn. `net` bỏ trống = chưa biết thực thu. */
export function FolioTotals({ currentTotal, newTotal, net }: { currentTotal: number; newTotal: number; net?: number }) {
  const diff = net === undefined ? 0 : newTotal - net
  const rows = [
    { label: 'Tổng đơn hiện tại', value: currentTotal },
    { label: 'Tổng đơn mới', value: newTotal, strong: true },
    ...(net === undefined
      ? []
      : [
          { label: 'Khách đã trả (thực thu)', value: net },
          diff < 0 ? { label: 'Phải hoàn cho khách', value: -diff, strong: true } : { label: 'Khách còn thiếu', value: diff, strong: diff > 0 },
        ]),
  ]
  return (
    <div className="text-sm">
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 lining-nums tabular-nums">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className={row.strong ? 'font-semibold text-ink' : 'text-muted'}>{row.label}</dt>
            <dd className={row.strong ? 'm-0 text-right font-semibold text-ink' : 'm-0 text-right text-body'}>{formatVND(row.value)}</dd>
          </div>
        ))}
      </dl>
      {diff < 0 && (
        <p className="mt-2 mb-0 text-body">
          Lưu ở đây chưa phải là đã hoàn tiền. Hệ thống mở việc “Thu thừa” trong Đối soát thanh toán, hoàn cho khách tại đó.
        </p>
      )}
    </div>
  )
}
