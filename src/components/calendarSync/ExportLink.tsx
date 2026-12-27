import { CopyOutlined } from '@ant-design/icons'
import { App, Button, Input, Popconfirm } from 'antd'
import { useRef } from 'react'
import type { InputRef } from 'antd'
import * as api from '@/api/calendarSync'
import { useSaveMutation } from '@/api/mutations'
import type { SyncRoomType } from '@/types/calendarSync'

/** Đường dẫn .ics homestay đưa cho kênh: tạo, sao chép, đổi mã. */
export function ExportLink({ type, canManage }: { type: SyncRoomType; canManage: boolean }) {
  const { message } = App.useApp()
  const input = useRef<InputRef>(null)
  const make = useSaveMutation({
    mutationFn: (rotate: boolean) => api.createExport(type.id, rotate),
    invalidate: [api.calendarSyncKeys.overview],
    success: 'Đã tạo đường dẫn mới. Dán vào phần nhập lịch của từng kênh.',
  })

  async function copy() {
    try {
      await navigator.clipboard.writeText(type.exportUrl ?? '')
      void message.success('Đã sao chép đường dẫn.')
    } catch {
      // Trang chạy http trong mạng nội bộ: trình duyệt chặn clipboard
      input.current?.select()
      void message.info('Trình duyệt chặn sao chép. Đường dẫn đã được chọn sẵn, bấm Ctrl+C.')
    }
  }

  const id = `export-${type.id}`
  if (!canManage) {
    return <p className="m-0 text-sm text-muted">{type.hasExport ? 'Đã tạo đường dẫn lịch của homestay cho hạng này.' : 'Chưa tạo đường dẫn lịch của homestay.'}</p>
  }
  if (!type.exportUrl) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="m-0 text-sm text-body">Chưa có đường dẫn để kênh biết những đêm đã hết phòng.</p>
        <Button loading={make.isPending} onClick={() => !make.isPending && make.mutate(false)}>
          Tạo đường dẫn
        </Button>
      </div>
    )
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">
        Đường dẫn dán vào kênh, để kênh biết đêm đã hết phòng
      </label>
      <div className="flex flex-wrap gap-2">
        <Input ref={input} id={id} readOnly value={type.exportUrl} onFocus={(e) => e.target.select()} className="min-w-0 flex-[1_1_220px]" />
        <Button icon={<CopyOutlined aria-hidden="true" />} onClick={() => void copy()} aria-label={`Sao chép đường dẫn lịch ${type.name}`}>
          Sao chép
        </Button>
        <Popconfirm
          title="Đổi mã đường dẫn?"
          description={<span className="block max-w-72">Đường dẫn cũ ngừng ngay. Phải dán đường dẫn mới vào mọi kênh của hạng này, nếu không kênh sẽ bán trùng.</span>}
          okText="Đổi mã"
          okButtonProps={{ danger: true }}
          cancelText="Đóng"
          onConfirm={() => make.mutateAsync(true).catch(() => undefined)}
        >
          <Button loading={make.isPending} aria-label={`Đổi mã đường dẫn lịch ${type.name}`}>
            Đổi mã
          </Button>
        </Popconfirm>
      </div>
    </div>
  )
}
