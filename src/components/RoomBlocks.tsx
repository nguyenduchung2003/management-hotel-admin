import { LockOutlined } from '@ant-design/icons'
import { App, Button, DatePicker, Form, Input, Modal, Popconfirm } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys } from '@/api/queries'
import { ShortageNotice } from '@/components/ShortageNotice'
import { useCan } from '@/hooks/useCan'
import type { BoardUnit, RoomBlock, RoomBlockInput } from '@/types/reservation'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { blockRange } from '@/utils/roomBlocks'
import { shortageOf } from '@/utils/shortage'
import { addDays, DATE_FORMAT, formatDate, formatStayDate, todayISO } from '@/utils/stay'

const REFRESH = [keys.board, keys.calendar, keys.stats]

interface Values {
  startDate: string
  endDate: string
  reason: string
}

/** Tạo hoặc sửa một khoá phòng. Cha đặt `key` mới mỗi lần mở. */
function RoomBlockModal({ item, block, open, onClose }: { item: BoardUnit; block: RoomBlock | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<Values>()
  const { modal } = App.useApp()
  const [error, setError] = useState<string | null>(null)
  const { unit, stay } = item
  const today = todayISO()
  // Khoá đã bắt đầu thì giữ đêm đầu; phòng có khách thì chỉ khoá từ ngày khách trả
  const started = block !== null && block.startDate < today
  const earliest = stay && stay.checkOut > today ? stay.checkOut : stay?.overdue && stay.checkOut < today ? addDays(today, 1) : today
  const start = Form.useWatch('startDate', form) as string | undefined
  const end = Form.useWatch('endDate', form) as string | undefined

  const save = useSaveMutation({
    mutationFn: (input: RoomBlockInput) => (block ? api.updateRoomBlock(block.id, input) : api.createRoomBlock(input)),
    invalidate: REFRESH,
    success: block ? `Đã lưu khoá phòng ${unit.number}.` : `Đã khoá phòng ${unit.number}.`,
    handleError: (e, input) => {
      const codes = shortageOf(e)
      if (codes && !input.acceptShortage) confirmShortage(input, e.message, codes)
      else setError(e.message)
      return true
    },
  })

  function confirmShortage(input: RoomBlockInput, message: string, codes: string[]) {
    modal.confirm({
      title: `Khoá phòng ${unit.number} sẽ thiếu phòng cho đơn đã nhận`,
      content: (
        <ShortageNotice message={message} codes={codes}>
          Nếu vẫn khoá, hãy đổi hạng / dời ngày cho các đơn này ở chi tiết đơn (nút “Đổi hạng / ngày”), hoặc huỷ bớt.
        </ShortageNotice>
      ),
      okText: 'Vẫn khoá phòng',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      focusable: { autoFocusButton: 'cancel' },
      onOk: () => save.mutateAsync({ ...input, acceptShortage: true }).then(onClose, () => undefined),
    })
  }

  return (
    <Modal
      open={open}
      title={`${block ? 'Sửa khoá' : 'Khoá'} phòng ${unit.number}`}
      okText={block ? 'Lưu' : 'Khoá phòng'}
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
        initialValues={block ?? { startDate: earliest, endDate: earliest, reason: '' }}
        onFinish={async (values) => {
          setError(null)
          try {
            await save.mutateAsync({ ...values, reason: values.reason.trim(), unitId: unit.id })
            onClose()
          } catch {
            // đã hiện lỗi trong hộp thoại hoặc hộp xác nhận thiếu phòng
          }
        }}
      >
        {error && (
          <p role="alert" className="mt-0 mb-4 rounded-[4px] border border-danger bg-[#FBEAE7] px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-0 mb-4 text-sm text-body">
          Phòng không được bán và không xếp khách trong các đêm bị khoá.
          {stay && ` Khách đang ở tới ${formatDate(stay.checkOut)}, chỉ khoá được từ đêm ${formatDate(earliest)}.`}
        </p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="startDate"
            label="Từ đêm"
            getValueProps={toPicker}
            normalize={fromPicker}
            rules={[{ required: true, message: 'Chọn đêm bắt đầu' }]}
            extra={started ? 'Khoá đã bắt đầu nên giữ nguyên.' : undefined}
          >
            <DatePicker
              format="DD/MM/YYYY"
              className="w-full"
              allowClear={false}
              disabled={started || save.isPending}
              disabledDate={(date) => date.format(DATE_FORMAT) < earliest}
              onChange={(value) => {
                const day = value?.format(DATE_FORMAT)
                if (day && (!end || end < day)) form.setFieldValue('endDate', day)
              }}
            />
          </Form.Item>
          <Form.Item
            name="endDate"
            label="Đến hết đêm"
            getValueProps={toPicker}
            normalize={fromPicker}
            rules={[{ required: true, message: 'Chọn đêm khoá cuối' }]}
            extra={end ? `Bán lại từ ${formatStayDate(addDays(end, 1))}.` : undefined}
          >
            <DatePicker
              format="DD/MM/YYYY"
              className="w-full"
              allowClear={false}
              disabledDate={(date) => {
                const day = date.format(DATE_FORMAT)
                return day < today || (start !== undefined && day < start)
              }}
              defaultPickerValue={dayjs(start ?? earliest)}
            />
          </Form.Item>
        </div>
        <Form.Item name="reason" label="Lý do" rules={[{ required: true, whitespace: true, message: 'Nhập lý do khoá phòng' }]}>
          <Input maxLength={200} placeholder="Ví dụ: Thay điều hoà" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/** Mục "Khoá phòng theo ngày" trong ngăn chi tiết phòng: xem, tạo, sửa, gỡ. */
export function RoomBlocks({ item }: { item: BoardUnit }) {
  const can = useCan()
  const canEdit = can('room:update')
  const [modal, setModal] = useState<{ block: RoomBlock | null; open: boolean; key: number }>({ block: null, open: false, key: 0 })
  const remove = useSaveMutation({
    mutationFn: api.removeRoomBlock,
    invalidate: REFRESH,
    success: `Đã gỡ khoá phòng ${item.unit.number}.`,
  })
  const show = (block: RoomBlock | null) => setModal((m) => ({ block, open: true, key: m.key + 1 }))
  if (!canEdit && item.blocks.length === 0) return null

  return (
    <section className="mb-6" aria-labelledby="room-blocks">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 id="room-blocks" className="m-0 text-[15px] font-semibold text-ink">
          Khoá phòng theo ngày
        </h3>
        {canEdit && (
          <Button size="small" icon={<LockOutlined aria-hidden="true" />} onClick={() => show(null)}>
            Khoá phòng
          </Button>
        )}
      </div>
      {item.blocks.length === 0 ? (
        <p className="m-0 text-sm text-muted">Chưa khoá đêm nào.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {item.blocks.map((block) => (
            <li key={block.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0 text-sm">
                <div className="font-medium text-ink lining-nums first-letter:uppercase">{blockRange(block)}</div>
                <div className="break-words text-body">{block.reason}</div>
                <div className="text-xs text-muted">{block.source === 'ical' ? 'Tự giữ theo lịch của kênh' : `Người khoá: ${block.createdBy}`}</div>
              </div>
              {block.source === 'ical' && can('channel:view') && (
                <Link to="/dong-bo-lich" className="shrink-0 text-sm">
                  Đồng bộ lịch
                </Link>
              )}
              {canEdit && block.source !== 'ical' && (
                <div className="flex shrink-0 gap-1">
                  <Button size="small" onClick={() => show(block)} aria-label={`Sửa khoá ${blockRange(block)}`}>
                    Sửa
                  </Button>
                  <Popconfirm
                    title={`Gỡ khoá phòng ${item.unit.number}?`}
                    description="Phòng được bán lại từ đêm nay."
                    okText="Gỡ khoá"
                    cancelText="Đóng"
                    onConfirm={() => remove.mutateAsync(block.id).catch(() => undefined)}
                  >
                    <Button size="small" danger loading={remove.isPending && remove.variables === block.id} aria-label={`Gỡ khoá ${blockRange(block)}`}>
                      Gỡ
                    </Button>
                  </Popconfirm>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {modal.key > 0 && (
        <RoomBlockModal key={modal.key} item={item} block={modal.block} open={modal.open} onClose={() => setModal((m) => ({ ...m, open: false }))} />
      )}
    </section>
  )
}
