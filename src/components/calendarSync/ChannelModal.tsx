import { Form, Input, Modal, Select } from 'antd'
import { useRef, useState } from 'react'
import * as api from '@/api/calendarSync'
import { useSaveMutation } from '@/api/mutations'
import type { SyncChannel, SyncOverview } from '@/types/calendarSync'

interface Values {
  roomTypeId: number
  otaChannel: string
  name?: string
  url?: string
}

/** Thêm hoặc sửa một kênh lịch. Cha đặt `key` mới mỗi lần mở. `onSaved` nhận id khi cần tải lịch ngay. */
export function ChannelModal({
  open,
  channel,
  roomTypeId,
  data,
  onClose,
  onSaved,
}: {
  open: boolean
  channel: SyncChannel | null
  roomTypeId?: number
  data: SyncOverview
  onClose: () => void
  onSaved: (id: number) => void
}) {
  const [form] = Form.useForm<Values>()
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false) // bấm đúp: isPending chưa kịp đổi
  const save = useSaveMutation({
    mutationFn: async (v: Values) => {
      const name = v.name?.trim() || undefined
      const url = v.url?.trim() || undefined
      if (!channel) return api.createChannel({ roomTypeId: v.roomTypeId, otaChannel: v.otaChannel, name, url: url ?? '' })
      await api.updateChannel(channel.id, { name, url, active: channel.active })
      return url && channel.active ? channel.id : null
    },
    invalidate: [api.calendarSyncKeys.all],
    success: channel ? 'Đã lưu kênh.' : 'Đã thêm kênh, đang tải lịch…',
    handleError: (e) => {
      setError(e.message)
      return true
    },
  })

  return (
    <Modal
      open={open}
      title={channel ? `Sửa kênh ${channel.channelName}` : 'Thêm kênh'}
      okText={channel ? 'Lưu' : 'Thêm và tải lịch'}
      cancelText="Đóng"
      confirmLoading={save.isPending}
      cancelButtonProps={{ disabled: save.isPending }}
      closable={!save.isPending}
      mask={{ closable: false }}
      onCancel={() => !save.isPending && onClose()}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<Values>
        form={form}
        layout="vertical"
        disabled={save.isPending}
        initialValues={channel ? { roomTypeId: channel.roomTypeId, otaChannel: channel.otaChannel, name: channel.name ?? '' } : { roomTypeId }}
        onFinish={async (values) => {
          if (busy.current) return
          busy.current = true
          setError(null)
          try {
            const id = await save.mutateAsync(values)
            onClose()
            if (id !== null) onSaved(id)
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
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="roomTypeId" label="Hạng phòng" rules={[{ required: true, message: 'Chọn hạng phòng' }]}>
            <Select
              disabled={channel !== null || save.isPending}
              placeholder="Chọn hạng phòng"
              options={data.roomTypes.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Form.Item>
          <Form.Item name="otaChannel" label="Trang đặt phòng" rules={[{ required: true, message: 'Chọn trang đặt phòng' }]}>
            <Select
              disabled={channel !== null || save.isPending}
              placeholder="Chọn trang"
              options={data.otaChannels.map((o) => ({ value: o.code, label: o.label }))}
            />
          </Form.Item>
        </div>
        {channel && <p className="-mt-2 mb-4 text-sm text-muted">Muốn đổi hạng phòng hoặc trang đặt phòng: xoá kênh này rồi thêm lại.</p>}
        <Form.Item
          name="url"
          label={channel ? 'Đường dẫn lịch mới (bỏ trống để giữ)' : 'Đường dẫn lịch (.ics) lấy từ kênh'}
          extra={channel ? `Đang dùng: ${channel.maskedUrl}` : 'Bắt đầu bằng https://. Ai có đường dẫn này đều xem được lịch, đừng gửi cho người khác.'}
          rules={[
            { required: !channel, whitespace: true, message: 'Dán đường dẫn lịch của kênh' },
            { pattern: /^\s*(https?|webcal):\/\/\S+\s*$/i, message: 'Đường dẫn phải bắt đầu bằng https://' },
          ]}
        >
          <Input maxLength={2000} autoComplete="off" spellCheck={false} inputMode="url" placeholder="https://…" />
        </Form.Item>
        <Form.Item name="name" label="Tên gợi nhớ (không bắt buộc)" extra="Hữu ích khi một hạng có nhiều tin đăng trên cùng một trang." className="mb-0!">
          <Input maxLength={80} autoComplete="off" placeholder="Ví dụ: Tin đăng phòng 201" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
