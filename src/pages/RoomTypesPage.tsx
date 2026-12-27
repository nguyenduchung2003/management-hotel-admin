import { DeleteOutlined, DollarOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Card,
  Checkbox,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Skeleton,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useAmenities, useFloors, useRooms, useUnits } from '@/api/queries'
import { RemoveAction } from '@/components/HistoryActions'
import { ImageListField } from '@/components/ImageField'
import { NextPriceTag } from '@/components/NextPriceTag'
import { LookupLabel, LookupSelect } from '@/components/LookupSelect'
import { PageHeader } from '@/components/PageHeader'
import { PriceDrawer } from '@/components/PriceDrawer'
import { QueryError } from '@/components/QueryError'
import { ShortageNotice } from '@/components/ShortageNotice'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Floor, FloorInput, Room, RoomInput, RoomUnit, RoomUnitInput } from '@/types/homestay'
import { PriceInput } from '@/components/PriceInput'
import { ROOM_PRICE, weekendText } from '@/utils/catalogPrice'
import { formatVND, priceRules } from '@/utils/money'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { shortageOf } from '@/utils/shortage'

/** Hạng phòng đổi thì số hạng phòng đang dùng mỗi tiện nghi cũng đổi. */
const ROOM_KEYS = [keys.rooms, keys.amenities, keys.board, keys.calendar, keys.stats, keys.priceLogs, keys.priceCalendar] as const
/** Đổi tầng làm đổi tên tầng trên phòng và sơ đồ phòng. */
const FLOOR_KEYS = [keys.floors, keys.units, keys.board] as const

/** "Deluxe Balcony" → "deluxe-balcony" */
function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const EMPTY_ROOM: RoomInput = {
  active: true,
  slug: '',
  name: '',
  category: '',
  summary: '',
  description: [],
  images: [],
  areaM2: 20,
  maxAdults: 2,
  maxChildren: 0,
  bedType: '',
  view: '',
  listPrice: 0,
  basePrice: 500000,
  weekendPrice: null,
  // Gợi ý chọn sẵn; mã đã xoá hoặc vào Lịch sử bị bỏ lúc lưu
  amenityIds: ['wifi', 'air-conditioner', 'toiletries', 'non-smoking'],
  featured: false,
}

type RoomForm = Omit<RoomInput, 'description'> & { descriptionText: string }

/** Tab chứa từng trường; trường không liệt kê nằm ở "Giá & sức chứa". */
const FIELD_TABS: Record<string, string> = {
  name: 'info',
  slug: 'info',
  category: 'info',
  featured: 'info',
  active: 'info',
  summary: 'info',
  descriptionText: 'info',
  images: 'images',
  amenityIds: 'amenities',
}

function RoomDrawer({ room, open, onClose }: { room: Room | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RoomForm>()
  const { message } = App.useApp()
  const [tab, setTab] = useState('info')
  const amenities = useAmenities()
  const save = useSaveMutation({
    mutationFn: (input: RoomInput) => (room ? api.updateRoom(room.id, input) : api.createRoom(input)),
    invalidate: ROOM_KEYS,
    success: room ? 'Đã lưu hạng phòng.' : 'Đã thêm hạng phòng. Hãy thêm số phòng cho hạng này.',
  })
  const initial = room ?? EMPTY_ROOM

  async function submit(values: RoomForm) {
    const { descriptionText, ...rest } = values
    // Danh sách có thể chưa tải xong lúc bấm Lưu: phải có mới biết mã nào còn dùng được
    const known = amenities.data ?? (await amenities.refetch()).data
    if (!known) {
      message.error('Chưa tải được danh sách tiện nghi nên chưa lưu được. Hãy thử lại.')
      return
    }
    const input: RoomInput = {
      ...rest,
      // Tab tiện nghi chưa tải xong thì trường chưa gắn vào form — giữ nguyên giá trị cũ. Bỏ mã không còn trong danh mục.
      amenityIds: (rest.amenityIds ?? initial.amenityIds).filter((code) => known.some((a) => a.code === code)),
      ...(!room && { weekendPrice: rest.weekendPrice ?? null }),
      // Ô giá niêm yết bỏ trống = không hiển thị: gửi rõ 0, không gửi null
      listPrice: rest.listPrice ?? 0,
      description: descriptionText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
    }
    try {
      await save.mutateAsync(input)
      onClose()
    } catch {
      // đã báo lỗi
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      afterOpenChange={(visible) => !visible && setTab('info')}
      size={720}
      destroyOnHidden
      title={room ? `Sửa hạng phòng · ${room.name}` : 'Thêm hạng phòng'}
      extra={
        <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
          Lưu
        </Button>
      }
    >
      <Form<RoomForm>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        requiredMark="optional"
        initialValues={{ ...initial, category: room?.category, descriptionText: initial.description.join('\n\n') }}
        onFinish={submit}
        // Lỗi có thể nằm ở tab khác: mở tab đó rồi mới cuộn tới trường, nếu không bấm Lưu như không có gì xảy ra
        onFinishFailed={({ errorFields }) => {
          const field = errorFields[0]?.name
          if (!field) return
          setTab(FIELD_TABS[String(field[0])] ?? 'price')
          setTimeout(() => form.scrollToField(field, { block: 'center', focus: true }))
        }}
      >
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: 'info',
              label: 'Thông tin',
              forceRender: true,
              children: (
                <>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    <Form.Item
                      name="name"
                      label="Tên hạng phòng"
                      rules={[
                        {
                          required: true,
                          whitespace: true,
                          message: 'Nhập tên hạng phòng',
                        },
                      ]}
                    >
                      <Input
                        maxLength={60}
                        onBlur={(e) => {
                          if (!form.getFieldValue('slug')) form.setFieldValue('slug', slugify(e.target.value))
                        }}
                      />
                    </Form.Item>
                    <Form.Item
                      name="slug"
                      label="Đường dẫn trên website"
                      extra={room ? 'Đổi slug sẽ đổi link trang phòng trên website.' : 'Tự tạo từ tên. Trùng với hạng khác thì tự thêm giờ tạo vào sau.'}
                      rules={[
                        {
                          required: true,
                          pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/,
                          message: 'Chữ thường không dấu, số, gạch ngang',
                        },
                      ]}
                    >
                      <Input prefix={<span className="text-muted">/phong/</span>} maxLength={60} />
                    </Form.Item>
                    <Form.Item name="category" label="Loại phòng" rules={[{ required: true, message: 'Chọn loại phòng' }]}>
                      <LookupSelect type="room_category" placeholder="Chọn loại phòng" />
                    </Form.Item>
                    <Form.Item name="featured" label="Nổi bật trên trang chủ" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      name="active"
                      label="Đang bán"
                      valuePropName="checked"
                      extra="Tắt: hạng phòng ẩn khỏi website và không nhận đơn mới; đơn đã có vẫn giữ nguyên."
                    >
                      <Switch />
                    </Form.Item>
                  </div>
                  <Form.Item
                    name="summary"
                    label="Mô tả ngắn"
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: 'Nhập mô tả ngắn',
                      },
                    ]}
                  >
                    <Input.TextArea rows={2} maxLength={240} showCount />
                  </Form.Item>
                  <Form.Item name="descriptionText" label="Mô tả chi tiết" extra="Cách đoạn bằng một dòng trống.">
                    <Input.TextArea rows={6} maxLength={3000} />
                  </Form.Item>
                </>
              ),
            },
            {
              key: 'price',
              label: 'Giá & sức chứa',
              forceRender: true,
              children: (
                <div className="grid gap-x-4 sm:grid-cols-2">
                  {room ? (
                    <p className="mb-4 text-sm text-muted sm:col-span-2">
                      Giá đặt trực tiếp hiện tại: <b className="text-ink">{formatVND(room.basePrice)}</b> / đêm ngày thường
                      {room.weekendPrice !== null && (
                        <>
                          , <b className="text-ink">{formatVND(room.weekendPrice)}</b> / đêm cuối tuần
                        </>
                      )}
                      . Đổi giá ở nút “Giá” để lưu lịch sử và hẹn ngày áp dụng.
                    </p>
                  ) : (
                    <>
                      <Form.Item
                        name="basePrice"
                        label="Giá đặt trực tiếp / đêm ngày thường"
                        rules={priceRules({ label: 'Giá đặt trực tiếp', ...ROOM_PRICE, requiredMessage: 'Nhập giá' })}
                        extra="Gói không hoàn huỷ tự giảm theo hệ số gói giá."
                      >
                        <PriceInput />
                      </Form.Item>
                      <Form.Item
                        name="weekendPrice"
                        label="Giá cuối tuần / đêm"
                        rules={priceRules({ label: 'Giá cuối tuần', ...ROOM_PRICE, required: false })}
                        extra="Bỏ trống = như ngày thường. Chọn các đêm cuối tuần ở nút “Giá” sau khi tạo, mặc định theo Cài đặt."
                      >
                        <PriceInput placeholder="Như ngày thường" />
                      </Form.Item>
                    </>
                  )}
                  <Form.Item
                    name="listPrice"
                    label="Giá niêm yết (gạch ngang)"
                    extra="Giá trên OTA. Bỏ trống hoặc 0 = không hiển thị."
                    rules={priceRules({ label: 'Giá niêm yết', min: 0, max: 100_000_000, required: false })}
                  >
                    <PriceInput placeholder="0" />
                  </Form.Item>
                  <Form.Item name="maxAdults" label="Người lớn tối đa" rules={[{ required: true }]}>
                    <InputNumber min={1} max={8} className="w-full!" />
                  </Form.Item>
                  <Form.Item name="maxChildren" label="Trẻ em tối đa" rules={[{ required: true }]}>
                    <InputNumber min={0} max={6} className="w-full!" />
                  </Form.Item>
                  <Form.Item name="areaM2" label="Diện tích" rules={[{ required: true }]}>
                    <InputNumber min={5} max={500} className="w-full!" suffix="m²" />
                  </Form.Item>
                  <Form.Item
                    name="bedType"
                    label="Loại giường"
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: 'Nhập loại giường',
                      },
                    ]}
                  >
                    <Input maxLength={40} placeholder="1 giường Queen" />
                  </Form.Item>
                  <Form.Item
                    name="view"
                    label="Hướng nhìn"
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: 'Nhập hướng nhìn',
                      },
                    ]}
                  >
                    <Input maxLength={40} placeholder="Ban công phố cổ" />
                  </Form.Item>
                </div>
              ),
            },
            {
              key: 'images',
              label: 'Hình ảnh',
              forceRender: true,
              children: (
                <Form.Item
                  name="images"
                  label="Ảnh phòng"
                  rules={[
                    {
                      required: true,
                      type: 'array',
                      min: 1,
                      message: 'Cần ít nhất một ảnh',
                    },
                  ]}
                >
                  <ImageListField />
                </Form.Item>
              ),
            },
            {
              key: 'amenities',
              label: 'Tiện nghi',
              forceRender: true,
              children: amenities.isError ? (
                <QueryError error={amenities.error} onRetry={() => amenities.refetch()} />
              ) : amenities.isPending ? (
                <Skeleton active paragraph={{ rows: 6 }} />
              ) : (
                <Form.Item
                  name="amenityIds"
                  label="Tiện nghi trong phòng"
                  extra={
                    amenities.data.length === 0
                      ? 'Chưa có tiện nghi nào — thêm ở trang Tiện nghi.'
                      : 'Tiện nghi có giá được cộng tự động vào báo giá (phụ thu) của hạng phòng.'
                  }
                >
                  <Checkbox.Group className="grid! grid-cols-1 gap-2 sm:grid-cols-2">
                    {amenities.data.map((amenity) => (
                      <Checkbox key={amenity.id} value={amenity.code}>
                        {amenity.name}
                        {amenities.data.some((a) => a.id !== amenity.id && a.name.toLowerCase() === amenity.name.toLowerCase()) && (
                          <span className="ml-1 text-xs text-muted">({amenity.code})</span>
                        )}
                        {amenity.price > 0 && (
                          <span className="ml-1 text-xs text-muted">
                            (+{formatVND(amenity.price)}/{amenity.priceUnit === 'per_night' ? 'đêm' : 'lượt'})
                          </span>
                        )}
                        {!amenity.active && (
                          <span className="ml-1 text-xs text-muted">· {amenity.issuedAt ? 'đang tắt' : 'bản nháp'}, không tính phụ thu</span>
                        )}
                      </Checkbox>
                    ))}
                  </Checkbox.Group>
                </Form.Item>
              ),
            },
          ]}
        />
      </Form>
    </Drawer>
  )
}

const EMPTY_FLOOR: Partial<FloorInput> = { name: '', note: '' }

function FloorModal({ floor, floors, open, onClose }: { floor: Floor | null; floors: Floor[]; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<FloorInput>()
  const save = useSaveMutation({
    mutationFn: (input: FloorInput) => (floor ? api.updateFloor(floor.id, input) : api.createFloor(input)),
    invalidate: FLOOR_KEYS,
    success: floor ? `Đã lưu ${floor.name}.` : 'Đã thêm tầng.',
  })
  // Tầng mới: gợi ý thứ tự ngay trên tầng cao nhất.
  const nextLevel = floors.length ? Math.min(200, Math.max(...floors.map((f) => f.level)) + 1) : 1

  return (
    <Modal
      open={open}
      title={floor ? `Sửa ${floor.name}` : 'Thêm tầng'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<FloorInput>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        initialValues={floor ?? { ...EMPTY_FLOOR, level: nextLevel, name: `Tầng ${nextLevel}` }}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({
              ...values,
              name: values.name.trim(),
              note: values.note?.trim() || undefined,
            })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <div className="grid grid-cols-[1fr_140px] gap-x-4">
          <Form.Item name="name" label="Tên tầng" rules={[{ required: true, whitespace: true, message: 'Nhập tên tầng' }]}>
            <Input maxLength={50} autoFocus placeholder="Ví dụ: Tầng 2, Tầng áp mái" />
          </Form.Item>
          <Form.Item name="level" label="Thứ tự" rules={[{ required: true, message: 'Nhập thứ tự' }]} extra="Tầng hầm dùng số âm.">
            <InputNumber min={-5} max={200} precision={0} className="w-full!" />
          </Form.Item>
        </div>
        <Form.Item name="note" label="Ghi chú">
          <Input maxLength={200} placeholder="Ví dụ: Có thang máy, khu giặt là" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

const EMPTY_UNIT: Partial<RoomUnitInput> = {
  number: '',
  roomId: '',
  housekeeping: 'clean',
  outOfService: false,
}

function UnitModal({
  unit,
  rooms,
  floors,
  open,
  onClose,
}: {
  unit: RoomUnit | null
  rooms: Room[]
  floors: Floor[]
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<RoomUnitInput>()
  const { modal } = App.useApp()
  const save = useSaveMutation({
    mutationFn: (input: RoomUnitInput) => (unit ? api.updateUnit(unit.id, input) : api.createUnit(input)),
    invalidate: [keys.units, keys.floors, ...ROOM_KEYS],
    success: unit ? `Đã lưu phòng ${unit.number}.` : 'Đã thêm phòng.',
    handleError: (error, input) => {
      const codes = shortageOf(error)
      if (!codes || input.acceptShortage) return false
      if (input.outOfService && !unit?.outOfService) confirmShortage(input, error.message, codes)
      else form.setFields([{ name: 'roomId', errors: [error.message] }])
      return true
    },
  })

  /** Phòng hỏng thật thì vẫn phải ngừng: nêu rõ đơn nào bị thiếu phòng rồi mới cho gửi lại. */
  function confirmShortage(input: RoomUnitInput, message: string, codes: string[]) {
    modal.confirm({
      title: `Ngừng phục vụ phòng ${input.number} sẽ thiếu phòng cho đơn đã nhận`,
      content: (
        <ShortageNotice message={message} codes={codes}>
          Nếu vẫn ngừng, hãy đổi hạng / dời ngày cho các đơn này ở chi tiết đơn (nút “Đổi hạng / ngày”), hoặc huỷ bớt. Phòng chỉ hỏng vài hôm thì khoá theo ngày ở Sơ đồ phòng.
        </ShortageNotice>
      ),
      okText: 'Vẫn ngừng phục vụ',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      focusable: { autoFocusButton: 'cancel' },
      onOk: () =>
        save.mutateAsync({ ...input, acceptShortage: true }).then(onClose, () => undefined),
    })
  }

  return (
    <Modal
      open={open}
      title={unit ? `Sửa phòng ${unit.number}` : 'Thêm phòng'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<RoomUnitInput>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        initialValues={unit ?? { ...EMPTY_UNIT, roomId: rooms[0]?.id, floorId: floors[0]?.id }}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({
              ...values,
              note: values.note?.trim() || undefined,
            })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <div className="grid grid-cols-2 gap-x-4">
          <Form.Item
            name="number"
            label="Số phòng"
            rules={[
              {
                required: true,
                pattern: /^[A-Za-z0-9.-]{1,10}$/,
                message: 'Ví dụ: 201',
              },
            ]}
          >
            <Input maxLength={10} autoFocus />
          </Form.Item>
          <Form.Item name="floorId" label="Tầng" rules={[{ required: true, message: 'Chọn tầng' }]}>
            <Select options={floors.map((f) => ({ value: f.id, label: f.name }))} notFoundContent="Chưa có tầng — hãy thêm tầng trước" />
          </Form.Item>
        </div>
        <Form.Item name="roomId" label="Hạng phòng" rules={[{ required: true }]}>
          <Select options={rooms.map((room) => ({ value: room.id, label: room.name }))} />
        </Form.Item>
        <Form.Item name="housekeeping" label="Tình trạng dọn phòng">
          <Select
            options={Object.entries(HOUSEKEEPING_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
        <Form.Item name="outOfService" valuePropName="checked" extra="Phòng ngừng phục vụ không được bán và không hiện để nhận phòng. Chỉ nghỉ vài ngày thì dùng “Khoá phòng” ở Sơ đồ phòng.">
          <Checkbox>Ngừng phục vụ (sửa chữa, bảo trì)</Checkbox>
        </Form.Item>
        <Form.Item name="note" label="Ghi chú">
          <Input maxLength={200} placeholder="Ví dụ: Thay điều hoà đến 20/12" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

export default function RoomTypesPage() {
  useDocumentTitle('Hạng phòng & số phòng')
  const { message } = App.useApp()
  const can = useCan()
  const actionsFixed = useActionsFixed()
  const rooms = useRooms()
  const units = useUnits()
  const floors = useFloors()
  const [editingRoom, setEditingRoom] = useState<Room | null | undefined>(undefined)
  const [pricingRoom, setPricingRoom] = useState<Room | null>(null)
  const [editingUnit, setEditingUnit] = useState<RoomUnit | null | undefined>(undefined)
  const [editingFloor, setEditingFloor] = useState<Floor | null | undefined>(undefined)
  const removeFloor = useSaveMutation({
    mutationFn: api.deleteFloor,
    invalidate: FLOOR_KEYS,
    success: 'Đã xoá tầng.',
  })
  const toggleRoom = useSaveMutation({
    mutationFn: (vars: { room: Room; active: boolean }) => api.setRoomActive(vars.room.id, vars.active),
    invalidate: ROOM_KEYS,
    success: 'Đã cập nhật trạng thái bán.',
  })
  const removeUnit = useSaveMutation({
    mutationFn: api.deleteUnit,
    invalidate: [keys.units, keys.floors, ...ROOM_KEYS],
    success: 'Đã xoá phòng.',
  })

  const unitsOf = (roomId: string) => (units.data ?? []).filter((u) => u.roomId === roomId).sort((a, b) => a.number.localeCompare(b.number))

  const roomColumns: ColumnsType<Room> = [
    {
      title: 'Hạng phòng',
      key: 'name',
      render: (_, room) => (
        <div className="flex items-center gap-3">
          <img src={room.images[0]} alt="" className="h-14 w-20 shrink-0 bg-mist object-cover" />
          <div className="min-w-0">
            <div className="font-semibold text-ink">
              {room.name}{' '}
              {room.featured && (
                <Tag color="gold" className="ml-1">
                  Nổi bật
                </Tag>
              )}
              {!room.active && <Tag className="ml-1">Ngừng bán</Tag>}
            </div>
            <div className="text-xs text-muted">
              <LookupLabel type="room_category" code={room.category} /> · {room.areaM2} m² · {room.bedType}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Sức chứa',
      key: 'cap',
      responsive: ['md'],
      render: (_, room) => `${room.maxAdults} NL${room.maxChildren ? ` + ${room.maxChildren} TE` : ''}`,
    },
    {
      title: 'Giá / đêm',
      key: 'price',
      align: 'right',
      render: (_, room) => (
        <div>
          <div className="font-semibold text-ink">{formatVND(room.basePrice)}</div>
          {room.weekendPrice !== null && <div className="text-xs text-body">Cuối tuần {formatVND(room.weekendPrice)}</div>}
          {room.weekendDays !== null && (
            <div className="text-xs text-muted">Cuối tuần riêng: {weekendText(room.weekendDays) ?? 'không có'}</div>
          )}
          {room.listPrice > room.basePrice && <div className="text-xs text-muted line-through">{formatVND(room.listPrice)}</div>}
        </div>
      ),
    },
    { title: 'Giá hẹn', key: 'nextPrice', render: (_, room) => <NextPriceTag module="room-types" price={room.nextPrice} /> },
    {
      title: 'Đang bán',
      key: 'active',
      render: (_, room) => (
        <Switch
          size="small"
          disabled={!can('room-type:update')}
          checked={room.active}
          loading={toggleRoom.isPending && toggleRoom.variables?.room.id === room.id}
          aria-label={`Đang bán ${room.name}`}
          onChange={(active) => toggleRoom.mutate({ room, active })}
        />
      ),
    },
    {
      title: 'Số phòng',
      key: 'units',
      render: (_, room) => {
        const own = unitsOf(room.id)
        return own.length === 0 ? (
          <span className="block max-w-32 text-sm text-[#A34700]">Chưa có phòng, chưa bán được</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {own.map((u) => (
              <Tag key={u.id} className={u.outOfService ? 'line-through opacity-60' : ''}>
                {u.number}
              </Tag>
            ))}
          </span>
        )
      },
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      fixed: actionsFixed,
      render: (_, room) => (
        <span className="flex justify-end gap-1">
          <Button size="small" icon={<DollarOutlined />} onClick={() => setPricingRoom(room)}>
            Giá
          </Button>
          {can('room-type:update') && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditingRoom(room)}>
              Sửa
            </Button>
          )}
          {can('room-type:delete') && (
            <RemoveAction
              type="room-type"
              id={room.id}
              name={`hạng ${room.name}`}
              deletable={!room.used}
              note={
                <>
                  Các số phòng của hạng đi theo và trở lại cùng hạng khi khôi phục.
                  {room.used && ' Bị chặn nếu còn đơn chưa kết thúc; muốn ngừng bán ngay thì tắt “Đang bán”.'}
                </>
              }
            />
          )}
        </span>
      ),
    },
  ]

  const unitColumns: ColumnsType<RoomUnit> = [
    {
      title: 'Phòng',
      dataIndex: 'number',
      key: 'number',
      render: (n: string) => <span className="font-serif text-base font-semibold">{n}</span>,
      sorter: (a, b) => a.number.localeCompare(b.number),
    },
    {
      title: 'Tầng',
      dataIndex: 'floorName',
      key: 'floor',
      sorter: (a, b) => a.floor - b.floor,
      filters: floors.data?.map((f) => ({ text: f.name, value: f.id })),
      onFilter: (value, u) => u.floorId === value,
    },
    {
      title: 'Hạng phòng',
      dataIndex: 'roomId',
      key: 'room',
      render: (id: string) => rooms.data?.find((r) => r.id === id)?.name ?? '—',
      filters: rooms.data?.map((r) => ({ text: r.name, value: r.id })),
      onFilter: (value, u) => u.roomId === value,
    },
    {
      title: 'Tình trạng',
      key: 'state',
      render: (_, u) =>
        u.outOfService ? (
          <Tag>Ngừng phục vụ</Tag>
        ) : (
          <Tag color={u.housekeeping === 'clean' ? 'green' : 'orange'}>{HOUSEKEEPING_LABELS[u.housekeeping]}</Tag>
        ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      responsive: ['lg'],
      render: (note?: string) => note ?? <span className="text-muted">—</span>,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, unit) => (
        <span className="flex justify-end gap-1">
          {can('room:update') && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditingUnit(unit)}>
              Sửa
            </Button>
          )}
          {can('room:delete') && (
            <Popconfirm
              title={`Xoá phòng ${unit.number}?`}
              description={
                <span className="block max-w-72">
                  Bị chặn nếu phòng đang có khách ở hoặc số phòng còn lại không đủ cho đơn đã nhận. Đơn và hoá đơn cũ vẫn giữ số phòng đã ghi. Muốn tạm ngừng thì sửa và chọn "Ngừng phục
                  vụ".
                </span>
              }
              okText="Xoá"
              okButtonProps={{ danger: true }}
              cancelText="Đóng"
              onConfirm={() => removeUnit.mutateAsync(unit.id).catch(() => undefined)}
            >
              <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá phòng ${unit.number}`} />
            </Popconfirm>
          )}
        </span>
      ),
    },
  ]

  const floorColumns: ColumnsType<Floor> = [
    {
      title: 'Tầng',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <span className="font-semibold text-ink">{name}</span>,
    },
    { title: 'Thứ tự', dataIndex: 'level', key: 'level', align: 'right' },
    {
      title: 'Số phòng',
      dataIndex: 'roomCount',
      key: 'roomCount',
      align: 'right',
      render: (n: number) => (n ? n : <span className="text-muted">Chưa có phòng</span>),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      responsive: ['lg'],
      render: (note?: string) => note || <span className="text-muted">—</span>,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, floor) => (
        <span className="flex justify-end gap-1">
          {can('room:update') && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditingFloor(floor)}>
              Sửa
            </Button>
          )}
          {can('room:delete') && (
            <Popconfirm
              title={`Xoá ${floor.name}?`}
              description="Chỉ xoá được tầng không còn phòng nào — chuyển hoặc xoá các phòng của tầng trước."
              okText="Xoá"
              okButtonProps={{ danger: true }}
              cancelText="Đóng"
              onConfirm={() => removeFloor.mutateAsync(floor.id).catch(() => undefined)}
            >
              <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá ${floor.name}`} />
            </Popconfirm>
          )}
        </span>
      ),
    },
  ]

  const totalSellable = (rooms.data ?? []).reduce((n, r) => n + r.totalUnits, 0)

  return (
    <>
      <PageHeader
        title="Hạng phòng & số phòng"
        subtitle={rooms.data ? `${rooms.data.length} hạng phòng · ${totalSellable} phòng đang bán trên website` : undefined}
        extra={
          <>
            {can('room:create') && (
              <Button
                icon={<PlusOutlined />}
                onClick={() =>
                  !rooms.data?.length
                    ? void message.info('Thêm hạng phòng trước.')
                    : !floors.data?.length
                      ? void message.info('Thêm tầng trước.')
                      : setEditingUnit(null)
                }
              >
                Thêm số phòng
              </Button>
            )}
            {can('room-type:create') && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditingRoom(null)}>
                Thêm hạng phòng
              </Button>
            )}
          </>
        }
      />

      {rooms.isError ? (
        <QueryError error={rooms.error} onRetry={() => rooms.refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          <Card
            title="Hạng phòng"
            styles={{ body: { padding: 0 } }}
            extra={
              can('room-type:view') && (
                <Link to="/lich-gia" className="text-sm">
                  Lịch giá & dịp lễ
                </Link>
              )
            }
          >
            <Table<Room>
              rowKey="id"
              columns={roomColumns}
              dataSource={rooms.data}
              loading={rooms.isPending}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          </Card>
          <Card
            title="Tầng"
            styles={{ body: { padding: 0 } }}
            extra={
              can('room:create') && (
                <Button size="small" icon={<PlusOutlined />} onClick={() => setEditingFloor(null)}>
                  Thêm tầng
                </Button>
              )
            }
          >
            {floors.isError ? (
              <div className="p-4">
                <QueryError error={floors.error} onRetry={() => floors.refetch()} />
              </div>
            ) : (
              <Table<Floor>
                rowKey="id"
                columns={floorColumns}
                dataSource={floors.data}
                loading={floors.isPending}
                pagination={false}
                scroll={{ x: 'max-content' }}
                locale={{
                  emptyText: 'Chưa có tầng nào. Thêm tầng trước khi thêm số phòng.',
                }}
              />
            )}
          </Card>
          <Card
            title="Số phòng (phòng vật lý)"
            styles={{ body: { padding: 0 } }}
            extra={<span className="text-sm text-muted">Dùng khi nhận phòng và trên sơ đồ phòng</span>}
          >
            {units.isError ? (
              <div className="p-4">
                <QueryError error={units.error} onRetry={() => units.refetch()} />
              </div>
            ) : (
              <Table<RoomUnit>
                rowKey="id"
                columns={unitColumns}
                dataSource={[...(units.data ?? [])].sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number))}
                loading={units.isPending}
                pagination={false}
                scroll={{ x: 'max-content' }}
              />
            )}
          </Card>
        </div>
      )}

      <RoomDrawer
        key={editingRoom?.id ?? 'new'}
        room={editingRoom ?? null}
        open={editingRoom !== undefined}
        onClose={() => setEditingRoom(undefined)}
      />
      <PriceDrawer
        module="room-types"
        target={
          pricingRoom && {
            id: pricingRoom.id,
            name: pricingRoom.name,
            value: pricingRoom.basePrice,
            weekendValue: pricingRoom.weekendPrice,
            // Lấy từ danh sách mới nhất: lưu xong bảng giá vẫn đang mở
            weekendDays: (rooms.data?.find((room) => room.id === pricingRoom.id) ?? pricingRoom).weekendDays,
          }
        }
        invalidate={ROOM_KEYS}
        onClose={() => setPricingRoom(null)}
      />
      <UnitModal
        key={editingUnit?.id ?? 'new-unit'}
        unit={editingUnit ?? null}
        rooms={rooms.data ?? []}
        floors={floors.data ?? []}
        open={editingUnit !== undefined}
        onClose={() => setEditingUnit(undefined)}
      />
      <FloorModal
        key={editingFloor?.id ?? 'new-floor'}
        floor={editingFloor ?? null}
        floors={floors.data ?? []}
        open={editingFloor !== undefined}
        onClose={() => setEditingFloor(undefined)}
      />
    </>
  )
}
