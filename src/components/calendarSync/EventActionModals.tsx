import { Form, Input, Modal, Select } from 'antd'
import { useRef, useState } from 'react'
import * as api from '@/api/calendarSync'
import { useSaveMutation } from '@/api/mutations'
import { useUnits } from '@/api/queries'
import type { SyncEvent } from '@/types/calendarSync'
import { formatDate } from '@/utils/stay'

/** Ghép với đơn đã nhập, hoặc đổi phòng đang giữ: đều là một ô nhập. Cha đặt `key` mới mỗi lần mở. */
export function EventActionModal({ event, kind, open, onClose }: { event: SyncEvent; kind: 'link' | 'move'; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<{ code?: string; roomId?: number }>()
  const units = useUnits()
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false) // bấm đúp: isPending chưa kịp đổi
  const link = kind === 'link'
  const save = useSaveMutation({
    mutationFn: (v: { code?: string; roomId?: number }) =>
      link ? api.linkEvent(event.id, (v.code ?? '').trim()) : api.moveEvent(event.id, v.roomId ?? 0),
    invalidate: api.SYNC_REFRESH,
    success: link ? 'Đã ghép với đơn.' : 'Đã đổi phòng giữ chỗ.',
    handleError: (e) => {
      setError(e.message)
      return true
    },
  })
  const rooms = (units.data ?? []).filter((u) => Number(u.roomId) === event.roomTypeId && !u.outOfService && !event.rooms.includes(u.number))

  return (
    <Modal
      open={open}
      title={link ? 'Ghép với đơn đã nhập' : 'Đổi phòng đang giữ'}
      okText={link ? 'Ghép đơn' : 'Đổi phòng'}
      cancelText="Đóng"
      confirmLoading={save.isPending}
      closable={!save.isPending}
      mask={{ closable: false }}
      onCancel={() => !save.isPending && onClose()}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        disabled={save.isPending}
        onFinish={async (v) => {
          if (busy.current) return
          busy.current = true
          setError(null)
          try {
            await save.mutateAsync(v)
            onClose()
          } catch {
            // lỗi đã hiện trong hộp thoại
          }
          busy.current = false
        }}
      >
        {error && (
          <p role="alert" className="mt-0 mb-4 rounded-[4px] border border-danger bg-[#FBEAE7] px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-0 mb-4 text-sm text-body">
          {event.channelName}, {event.roomTypeName}, {formatDate(event.checkIn)} đến {formatDate(event.checkOut)}.{' '}
          {link ? 'Ghép xong, phòng chỉ còn trừ theo đơn, không trừ thêm theo lịch.' : `Đang giữ phòng ${event.rooms.join(', ')}.`}
        </p>
        {link ? (
          <Form.Item name="code" label="Mã đơn" rules={[{ required: true, whitespace: true, message: 'Nhập mã đơn' }]} className="mb-0!">
            <Input maxLength={40} autoComplete="off" spellCheck={false} placeholder="Mã đơn trong phần mềm" />
          </Form.Item>
        ) : (
          <Form.Item name="roomId" label="Phòng mới" rules={[{ required: true, message: 'Chọn phòng' }]} className="mb-0!">
            <Select
              loading={units.isPending}
              placeholder="Chọn phòng"
              notFoundContent="Hạng này không còn phòng khác"
              options={rooms.map((u) => ({ value: Number(u.id), label: `Phòng ${u.number}` }))}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}
