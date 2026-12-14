import { Alert, Modal, Radio, Skeleton } from 'antd'
import { useState } from 'react'
import { useReservationActions } from '@/api/mutations'
import { useRoomBoard } from '@/api/queries'
import { QueryError } from '@/components/QueryError'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { cn } from '@/utils/cn'

export interface CheckInTarget {
  code: string
  roomId: string
  roomName: string
  guestName: string
  /** Phòng hiện tại khi đổi phòng. */
  currentUnitId?: string
}

/** Chọn phòng vật lý khi nhận phòng (hoặc đổi phòng cho khách đang ở). */
export function CheckInModal({
  target,
  mode,
  onClose,
}: {
  target: CheckInTarget | null
  mode: 'check_in' | 'move'
  onClose: () => void
}) {
  const board = useRoomBoard()
  const actions = useReservationActions()
  const [picked, setPicked] = useState<string | undefined>()

  const free = (board.data?.units ?? []).filter(
    (u) => target && u.unit.roomId === target.roomId && u.state === 'vacant' && u.unit.id !== target.currentUnitId,
  )
  const defaultUnit = free.find((u) => u.unit.housekeeping === 'clean') ?? free[0]
  const selected = picked ?? defaultUnit?.unit.id
  const selectedUnit = free.find((u) => u.unit.id === selected)
  const mutation = mode === 'check_in' ? actions.checkIn : actions.moveRoom

  function close() {
    setPicked(undefined)
    onClose()
  }

  async function submit() {
    if (!target || !selected) return
    try {
      await mutation.mutateAsync({ code: target.code, unitId: selected })
      close()
    } catch {
      // thông báo lỗi đã hiện ở onError
    }
  }

  return (
    <Modal
      open={target !== null}
      title={target ? `${mode === 'check_in' ? 'Nhận phòng' : 'Đổi phòng'} · ${target.guestName}` : ''}
      okText={selectedUnit ? `${mode === 'check_in' ? 'Nhận phòng' : 'Chuyển sang phòng'} ${selectedUnit.unit.number}` : 'Chọn phòng'}
      okButtonProps={{ disabled: !selected }}
      cancelText="Đóng"
      confirmLoading={mutation.isPending}
      onOk={submit}
      onCancel={close}
      destroyOnHidden
    >
      {target && <p className="mt-0 mb-4 text-sm text-muted">{target.code} · {target.roomName}</p>}
      {board.isError ? (
        <QueryError error={board.error} onRetry={() => board.refetch()} />
      ) : board.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} title={false} />
      ) : free.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          title={`Hạng ${target?.roomName} không còn phòng trống`}
          description="Trả phòng cho khách đã đi hoặc đổi hạng phòng trước khi nhận phòng."
        />
      ) : (
        <>
          <Radio.Group
            value={selected}
            onChange={(event) => setPicked(event.target.value as string)}
            className="grid! grid-cols-3 gap-2 sm:grid-cols-4"
            aria-label="Chọn phòng"
          >
            {free.map(({ unit }) => (
              <Radio.Button
                key={unit.id}
                value={unit.id}
                className={cn('h-auto! rounded-[3px]! border! py-2! text-center! leading-tight! before:hidden!')}
              >
                <span className="block font-serif text-lg font-semibold lining-nums">{unit.number}</span>
                <span className={cn('block text-xs', unit.housekeeping === 'clean' ? 'text-muted' : 'text-warning')}>
                  {HOUSEKEEPING_LABELS[unit.housekeeping]}
                </span>
              </Radio.Button>
            ))}
          </Radio.Group>
          {selectedUnit && selectedUnit.unit.housekeeping !== 'clean' && (
            <Alert
              className="mt-4"
              type="warning"
              showIcon
              title={`Phòng ${selectedUnit.unit.number} chưa dọn xong`}
              description="Vẫn có thể nhận phòng nếu khách đồng ý chờ dọn."
            />
          )}
        </>
      )}
    </Modal>
  )
}
