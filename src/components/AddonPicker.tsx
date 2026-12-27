import { Checkbox, InputNumber } from 'antd'
import type { Addon } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { isAddonUnits } from '@/utils/reservationRules'

/** `quantity` null = ô số lượng đang để trống (chưa hợp lệ). */
export interface AddonPick {
  addonId: string
  quantity: number | null
}

/** Chọn dịch vụ thêm kèm số lượng. Dùng trong antd Form.Item (nhận value / onChange / id). */
export function AddonPicker({
  addons,
  id,
  value = [],
  onChange,
}: {
  addons: Addon[]
  id?: string
  value?: AddonPick[]
  onChange?: (value: AddonPick[]) => void
}) {
  if (addons.length === 0) return <p className="m-0 text-sm text-muted">Chưa có dịch vụ nào đang bán.</p>
  return (
    <div id={id} role="group" aria-label="Dịch vụ thêm" className="flex flex-col gap-2">
      {addons.map((addon) => {
        const pick = value.find((item) => item.addonId === addon.id)
        const inputId = `${id ?? 'addons'}-${addon.id}-quantity`
        return (
          <div key={addon.id} className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Checkbox
              checked={pick !== undefined}
              onChange={(event) =>
                onChange?.(
                  event.target.checked ? [...value, { addonId: addon.id, quantity: 1 }] : value.filter((item) => item.addonId !== addon.id),
                )
              }
            >
              {addon.name} — {formatVND(addon.price)}
              {addon.unit === 'per_night' ? ' / đêm' : ''}
            </Checkbox>
            {pick && (
              <span className="flex items-center gap-2 text-sm">
                <label htmlFor={inputId}>
                  Số lượng<span className="sr-only"> {addon.name}</span>
                </label>
                <InputNumber<number>
                  id={inputId}
                  className="w-20!"
                  value={pick.quantity}
                  precision={0}
                  inputMode="numeric"
                  status={isAddonUnits(pick.quantity) ? undefined : 'error'}
                  onChange={(quantity) =>
                    onChange?.(value.map((item) => (item.addonId === addon.id ? { ...item, quantity: quantity ?? null } : item)))
                  }
                />
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
