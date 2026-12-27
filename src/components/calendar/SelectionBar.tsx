import { Button } from 'antd'
import { stayText, type NightSelection } from '@/utils/newStay'
import { CreateStayButton } from './CreateStayButton'

/** Khoảng đêm đang chọn, ghim đáy màn hình. Đứng ngay sau lưới nên nhấn Tab từ ô vừa chọn là tới nút Tạo đơn. */
export function SelectionBar({ selection, onClear }: { selection: NightSelection | null; onClear: () => void }) {
  return (
    <div role="status" className="sticky bottom-3 z-20">
      {selection && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-gold-ink bg-white px-4 py-3">
          <div className="min-w-0 text-sm">
            <div className="font-semibold text-ink">
              {selection.row.label}: {stayText(selection.start, selection.end)}
            </div>
            <div className="text-muted">
              {selection.open ? 'Ở nhiều đêm: bấm tiếp vào đêm cuối trên cùng hàng.' : 'Bấm ô khác để chọn lại.'}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={onClear}>Bỏ chọn</Button>
            <CreateStayButton stay={selection}>Tạo đơn</CreateStayButton>
          </div>
        </div>
      )}
    </div>
  )
}
