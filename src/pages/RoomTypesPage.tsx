import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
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
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useRooms, useUnits } from '@/api/queries'
import { ImageListField } from '@/components/ImageField'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { AmenityId, Room, RoomCategory, RoomInput, RoomUnit, RoomUnitInput } from '@/types/homestay'
import { formatVND } from '@/utils/money'
import { AMENITY_LABELS, CATEGORY_LABELS, HOUSEKEEPING_LABELS } from '@/utils/roomLabels'

const ROOM_KEYS = [keys.rooms, keys.board, keys.calendar, keys.stats] as const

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
  slug: '',
  name: '',
  category: 'standard',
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
  amenityIds: ['wifi', 'air-conditioner', 'toiletries', 'non-smoking'],
  featured: false,
}

type RoomForm = Omit<RoomInput, 'description'> & { descriptionText: string }

function RoomDrawer({ room, open, onClose }: { room: Room | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RoomForm>()
  const save = useSaveMutation({
    mutationFn: (input: RoomInput) => (room ? api.updateRoom(room.id, input) : api.createRoom(input)),
    invalidate: ROOM_KEYS,
    success: room ? 'Đã lưu hạng phòng.' : 'Đã thêm hạng phòng. Hãy thêm số phòng cho hạng này.',
  })
  const initial = room ?? EMPTY_ROOM

  async function submit(values: RoomForm) {
    const { descriptionText, ...rest } = values
    const input: RoomInput = {
      ...rest,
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
        layout="vertical"
        requiredMark="optional"
        initialValues={{ ...initial, descriptionText: initial.description.join('\n\n') }}
        onFinish={submit}
        scrollToFirstError
      >
        <Tabs
          items={[
            {
              key: 'info',
              label: 'Thông tin',
              forceRender: true,
              children: (
                <>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    <Form.Item name="name" label="Tên hạng phòng" rules={[{ required: true, whitespace: true, message: 'Nhập tên hạng phòng' }]}>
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
                      extra={room ? 'Đổi slug sẽ đổi link trang phòng trên website.' : 'Tự tạo từ tên.'}
                      rules={[{ required: true, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, message: 'Chữ thường không dấu, số, gạch ngang' }]}
                    >
                      <Input addonBefore="/phong/" maxLength={60} />
                    </Form.Item>
                    <Form.Item name="category" label="Loại phòng" rules={[{ required: true }]}>
                      <Select options={(Object.keys(CATEGORY_LABELS) as RoomCategory[]).map((value) => ({ value, label: CATEGORY_LABELS[value] }))} />
                    </Form.Item>
                    <Form.Item name="featured" label="Nổi bật trên trang chủ" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </div>
                  <Form.Item name="summary" label="Mô tả ngắn" rules={[{ required: true, whitespace: true, message: 'Nhập mô tả ngắn' }]}>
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
                  <Form.Item name="basePrice" label="Giá đặt trực tiếp / đêm" rules={[{ required: true, message: 'Nhập giá' }]} extra="Gói không hoàn huỷ tự giảm theo hệ số gói giá.">
                    <InputNumber<number> min={10000} step={10000} className="w-full!" suffix="đ" formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} parser={(v) => Number((v ?? '').replace(/\D/g, ''))} />
                  </Form.Item>
                  <Form.Item name="listPrice" label="Giá niêm yết (gạch ngang)" extra="Giá trên OTA, 0 = không hiển thị.">
                    <InputNumber<number> min={0} step={10000} className="w-full!" suffix="đ" formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} parser={(v) => Number((v ?? '').replace(/\D/g, ''))} />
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
                  <Form.Item name="bedType" label="Loại giường" rules={[{ required: true, whitespace: true, message: 'Nhập loại giường' }]}>
                    <Input maxLength={40} placeholder="1 giường Queen" />
                  </Form.Item>
                  <Form.Item name="view" label="Hướng nhìn" rules={[{ required: true, whitespace: true, message: 'Nhập hướng nhìn' }]}>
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
                <Form.Item name="images" label="Ảnh phòng" rules={[{ required: true, type: 'array', min: 1, message: 'Cần ít nhất một ảnh' }]}>
                  <ImageListField />
                </Form.Item>
              ),
            },
            {
              key: 'amenities',
              label: 'Tiện nghi',
              forceRender: true,
              children: (
                <Form.Item name="amenityIds" label="Tiện nghi trong phòng">
                  <Checkbox.Group className="grid! grid-cols-1 gap-2 sm:grid-cols-2">
                    {(Object.keys(AMENITY_LABELS) as AmenityId[]).map((id) => (
                      <Checkbox key={id} value={id}>
                        {AMENITY_LABELS[id]}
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

const EMPTY_UNIT: RoomUnitInput = { number: '', floor: 1, roomId: '', housekeeping: 'clean', outOfService: false }

function UnitModal({ unit, rooms, open, onClose }: { unit: RoomUnit | null; rooms: Room[]; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RoomUnitInput>()
  const save = useSaveMutation({
    mutationFn: (input: RoomUnitInput) => (unit ? api.updateUnit(unit.id, input) : api.createUnit(input)),
    invalidate: [keys.units, ...ROOM_KEYS],
    success: unit ? `Đã lưu phòng ${unit.number}.` : 'Đã thêm phòng.',
  })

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
        layout="vertical"
        initialValues={unit ?? { ...EMPTY_UNIT, roomId: rooms[0]?.id }}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({ ...values, note: values.note?.trim() || undefined })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <div className="grid grid-cols-2 gap-x-4">
          <Form.Item name="number" label="Số phòng" rules={[{ required: true, pattern: /^[A-Za-z0-9.-]{1,10}$/, message: 'Ví dụ: 201' }]}>
            <Input maxLength={10} autoFocus />
          </Form.Item>
          <Form.Item name="floor" label="Tầng" rules={[{ required: true }]}>
            <InputNumber min={0} max={50} className="w-full!" />
          </Form.Item>
        </div>
        <Form.Item name="roomId" label="Hạng phòng" rules={[{ required: true }]}>
          <Select options={rooms.map((room) => ({ value: room.id, label: room.name }))} />
        </Form.Item>
        <Form.Item name="housekeeping" label="Tình trạng dọn phòng">
          <Select options={Object.entries(HOUSEKEEPING_LABELS).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="outOfService" valuePropName="checked" extra="Phòng ngừng phục vụ không được bán và không hiện để nhận phòng.">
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
  const rooms = useRooms()
  const units = useUnits()
  const [editingRoom, setEditingRoom] = useState<Room | null | undefined>(undefined)
  const [editingUnit, setEditingUnit] = useState<RoomUnit | null | undefined>(undefined)
  const removeRoom = useSaveMutation({ mutationFn: api.deleteRoom, invalidate: ROOM_KEYS, success: 'Đã xoá hạng phòng.' })
  const removeUnit = useSaveMutation({ mutationFn: api.deleteUnit, invalidate: [keys.units, ...ROOM_KEYS], success: 'Đã xoá phòng.' })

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
              {room.name} {room.featured && <Tag color="gold" className="ml-1">Nổi bật</Tag>}
            </div>
            <div className="text-xs text-muted">
              {CATEGORY_LABELS[room.category]} · {room.areaM2} m² · {room.bedType}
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
          {room.listPrice > room.basePrice && <div className="text-xs text-muted line-through">{formatVND(room.listPrice)}</div>}
        </div>
      ),
    },
    {
      title: 'Số phòng',
      key: 'units',
      render: (_, room) => {
        const own = unitsOf(room.id)
        return own.length === 0 ? (
          <span className="text-sm text-warning">Chưa có phòng — chưa bán được</span>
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
      render: (_, room) => (
        <span className="flex justify-end gap-1">
          <Button size="small" icon={<EditOutlined />} onClick={() => setEditingRoom(room)}>
            Sửa
          </Button>
          <Popconfirm
            title={`Xoá hạng ${room.name}?`}
            description="Chỉ xoá được hạng chưa có đặt phòng nào."
            okText="Xoá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => removeRoom.mutateAsync(room.id).catch(() => undefined)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá ${room.name}`} />
          </Popconfirm>
        </span>
      ),
    },
  ]

  const unitColumns: ColumnsType<RoomUnit> = [
    { title: 'Phòng', dataIndex: 'number', key: 'number', render: (n: string) => <span className="font-serif text-base font-semibold">{n}</span>, sorter: (a, b) => a.number.localeCompare(b.number) },
    { title: 'Tầng', dataIndex: 'floor', key: 'floor', align: 'right', sorter: (a, b) => a.floor - b.floor },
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
        u.outOfService ? <Tag>Ngừng phục vụ</Tag> : <Tag color={u.housekeeping === 'clean' ? 'green' : 'orange'}>{HOUSEKEEPING_LABELS[u.housekeeping]}</Tag>,
    },
    { title: 'Ghi chú', dataIndex: 'note', key: 'note', responsive: ['lg'], render: (note?: string) => note ?? <span className="text-muted">—</span> },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, unit) => (
        <span className="flex justify-end gap-1">
          <Button size="small" icon={<EditOutlined />} onClick={() => setEditingUnit(unit)}>
            Sửa
          </Button>
          <Popconfirm
            title={`Xoá phòng ${unit.number}?`}
            okText="Xoá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => removeUnit.mutateAsync(unit.id).catch(() => undefined)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá phòng ${unit.number}`} />
          </Popconfirm>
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
            <Button
              icon={<PlusOutlined />}
              onClick={() => (rooms.data?.length ? setEditingUnit(null) : void message.info('Thêm hạng phòng trước.'))}
            >
              Thêm số phòng
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditingRoom(null)}>
              Thêm hạng phòng
            </Button>
          </>
        }
      />

      {rooms.isError ? (
        <QueryError error={rooms.error} onRetry={() => rooms.refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          <Card title="Hạng phòng" styles={{ body: { padding: 0 } }} extra={<span className="text-sm text-muted">Giá, ảnh, mô tả hiện trên trang Phòng &amp; Suite</span>}>
            <Table<Room>
              rowKey="id"
              columns={roomColumns}
              dataSource={rooms.data}
              loading={rooms.isPending}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          </Card>
          <Card title="Số phòng (phòng vật lý)" styles={{ body: { padding: 0 } }} extra={<span className="text-sm text-muted">Dùng khi nhận phòng và trên sơ đồ phòng</span>}>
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
      <UnitModal
        key={editingUnit?.id ?? 'new-unit'}
        unit={editingUnit ?? null}
        rooms={rooms.data ?? []}
        open={editingUnit !== undefined}
        onClose={() => setEditingUnit(undefined)}
      />
    </>
  )
}
