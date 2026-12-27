import { Button, Card, Checkbox, Radio } from 'antd'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { useHomestayInfo } from '@/api/queries'
import { sortDays, WEEKEND_OPTIONS, weekendText } from '@/utils/catalogPrice'

/** Đêm cuối tuần của một hạng phòng: theo Cài đặt (null) hoặc chọn riêng. Lưu riêng, không đi kèm giá mới. */
export function WeekendDaysCard({ roomId, saved, invalidate }: { roomId: string; saved: number[] | null; invalidate: readonly (readonly unknown[])[] }) {
  const common = useHomestayInfo().data?.weekendDays
  // undefined = chưa sửa gì, hiện giá trị đã lưu
  const [draft, setDraft] = useState<number[] | null | undefined>(undefined)
  const value = draft === undefined ? saved : draft
  const own = value !== null
  const changed = JSON.stringify(value) !== JSON.stringify(saved)
  const save = useSaveMutation({
    mutationFn: (days: number[] | null) => api.setRoomWeekendDays(roomId, days),
    invalidate,
    success: 'Đã lưu đêm cuối tuần. Báo giá và đơn mới áp dụng ngay.',
  })

  return (
    <Card size="small" title="Đêm tính giá cuối tuần" className="mb-4!">
      <Radio.Group
        aria-label="Đêm tính giá cuối tuần"
        disabled={save.isPending}
        value={own ? 'own' : 'common'}
        // Chuyển sang riêng thì bắt đầu từ các đêm đang áp dụng, chỉ sửa phần khác
        onChange={(e) => setDraft(e.target.value === 'own' ? (saved ?? common ?? []) : null)}
        className="flex flex-wrap gap-x-5 gap-y-2"
        options={[
          { value: 'common', label: `Theo cài đặt chung${common ? ` (${weekendText(common) ?? 'không có'})` : ''}` },
          { value: 'own', label: 'Riêng cho hạng này' },
        ]}
      />
      {own && (
        <Checkbox.Group
          value={value}
          disabled={save.isPending}
          onChange={(days) => setDraft(sortDays(days))}
          className="mt-3! flex flex-wrap gap-x-5 gap-y-2"
          options={WEEKEND_OPTIONS}
        />
      )}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <p className="m-0 max-w-md text-sm text-muted">
          {own
            ? 'Hạng này không đổi theo Cài đặt nữa. Không chọn đêm nào = mọi đêm tính giá ngày thường.'
            : 'Đổi ở Cài đặt thì hạng này đổi theo.'}{' '}
          Đơn đã đặt giữ nguyên giá.
        </p>
        <Button
          type="primary"
          disabled={!changed}
          loading={save.isPending}
          onClick={() => save.mutate(value, { onSuccess: () => setDraft(undefined) })}
        >
          Lưu đêm cuối tuần
        </Button>
      </div>
    </Card>
  )
}
