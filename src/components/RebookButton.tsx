import { SwapOutlined } from '@ant-design/icons'
import { Button, Tooltip } from 'antd'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { RebookModal } from '@/components/RebookModal'
import { useCan } from '@/hooks/useCan'
import type { Reservation } from '@/types/reservation'
import { rebookState } from '@/utils/reservationRules'

/** Nút "Đổi hạng / ngày" ở chi tiết đơn. `?doi-hang=1` (từ hộp nhận phòng khi hết phòng) mở sẵn hộp thoại. */
export function RebookButton({ reservation: r }: { reservation: Reservation }) {
  const can = useCan()
  const [params, setParams] = useSearchParams()
  const state = rebookState(r)
  const allowed = can('reservation:update')
  const [modal, setModal] = useState({ open: false, key: 0 })
  // Liên kết có thể bấm ngay khi đang đứng ở trang đơn này, nên theo dõi tham số chứ không chỉ đọc lúc mở trang
  const requested = params.has('doi-hang') && allowed && state.allowed
  const [handled, setHandled] = useState(false)
  if (requested !== handled) {
    setHandled(requested)
    if (requested) setModal((m) => ({ open: true, key: m.key + 1 }))
  }
  if (!allowed || !state.visible) return null

  function close() {
    setModal((m) => ({ ...m, open: false }))
    if (!params.has('doi-hang')) return
    const next = new URLSearchParams(params)
    next.delete('doi-hang')
    setParams(next, { replace: true })
  }

  return (
    <>
      <Tooltip title={state.reason}>
        <span>
          <Button
            size="small"
            icon={<SwapOutlined aria-hidden="true" />}
            disabled={!state.allowed}
            onClick={() => setModal((m) => ({ open: true, key: m.key + 1 }))}
          >
            {r.status === 'checked_in' ? 'Đổi hạng phòng' : 'Đổi hạng / ngày'}
          </Button>
        </span>
      </Tooltip>
      {modal.key > 0 && <RebookModal key={modal.key} reservation={r} open={modal.open} onClose={close} />}
    </>
  )
}
