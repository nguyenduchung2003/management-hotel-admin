import { DollarOutlined, EditOutlined, HistoryOutlined, PlusOutlined } from '@ant-design/icons'
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tag,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useAmenities, useAmenityPrices } from '@/api/queries'
import { IssueAction, RemoveAction } from '@/components/HistoryActions'
import { PriceInput } from '@/components/PriceInput'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Amenity, AmenityPrice, AmenityPriceInput, PriceUnit } from '@/types/homestay'
import { MAX_SERVICE_PRICE as MAX_PRICE, UNIT_OPTIONS, unitPriceText as priceText } from '@/utils/catalogPrice'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { priceRules } from '@/utils/money'
import { formatDate, formatDateTime, todayISO } from '@/utils/stay'

/** Đổi tiện nghi/giá thì form hạng phòng, báo giá và nhật ký giá cũng cần dữ liệu mới. */
const AMENITY_KEYS = [keys.amenities, keys.rooms, keys.priceLogs, ['quote']] as const

interface AmenityFormValues {
  name: string
  price: number
  priceUnit: PriceUnit
  active: boolean
}

function AmenityModal({ amenity, open, onClose }: { amenity: Amenity | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<AmenityFormValues>()
  const save = useSaveMutation({
    mutationFn: (values: AmenityFormValues) => {
      return amenity
        ? api.updateAmenity(amenity.id, { name: values.name.trim(), active: values.active })
        : api.createAmenity({
            name: values.name.trim(),
            price: values.price,
            priceUnit: values.priceUnit,
            active: values.active,
          })
    },
    invalidate: AMENITY_KEYS,
    success: amenity ? 'Đã lưu tiện nghi.' : 'Đã thêm bản nháp. Bấm “Phát hành” để khách thấy.',
  })

  return (
    <Modal
      open={open}
      title={amenity ? `Sửa tiện nghi · ${amenity.name}` : 'Thêm tiện nghi'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<AmenityFormValues>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        initialValues={
          amenity
            ? {
                name: amenity.name,
                price: amenity.price,
                priceUnit: amenity.priceUnit,
                active: amenity.active,
              }
            : { name: '', price: 0, priceUnit: 'per_night', active: true }
        }
        onFinish={async (values) => {
          try {
            await save.mutateAsync(values)
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <Form.Item name="name" label="Tên tiện nghi" extra={amenity ? `Mã: ${amenity.code}` : 'Được trùng tên: mã tự tạo từ tên và giờ tạo nên không trùng.'} rules={[{ required: true, whitespace: true, message: 'Nhập tên tiện nghi' }]}>
          <Input
            maxLength={80}
            autoFocus
            placeholder="Ví dụ: Máy lọc không khí"
          />
        </Form.Item>
        {amenity ? (
          <p className="mb-4 text-sm text-muted">
            Giá hiện tại: <b className="text-ink">{priceText(amenity.price, amenity.priceUnit)}</b> — đổi giá ở nút “Giá” để lưu lịch sử và
            hẹn ngày áp dụng.
          </p>
        ) : (
          <div className="grid gap-x-3 sm:grid-cols-2">
            <Form.Item
              name="price"
              label="Giá phụ thu"
              rules={priceRules({ label: 'Giá', min: 0, max: MAX_PRICE, requiredMessage: 'Nhập giá (0 = miễn phí)' })}
              extra="0 = không phụ thu."
            >
              <PriceInput />
            </Form.Item>
            <Form.Item name="priceUnit" label="Đơn vị tính" rules={[{ required: true }]}>
              <Select options={UNIT_OPTIONS} />
            </Form.Item>
          </div>
        )}
        {amenity?.issuedAt && (
          <Form.Item
            name="active"
            label="Hiển thị cho khách"
            valuePropName="checked"
            extra="Tắt = tạm ẩn: website không hiện và không tính phụ thu, vẫn giữ trong hạng phòng."
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}

interface PriceFormValues {
  price: number
  priceUnit: PriceUnit
  effectiveFrom: string
  note?: string
}

function PriceDrawer({ amenity, onClose }: { amenity: Amenity | null; onClose: () => void }) {
  const [form] = Form.useForm<PriceFormValues>()
  const can = useCan()
  const editable = can('amenity:update')
  const prices = useAmenityPrices(amenity?.id ?? null)
  const invalidate = amenity ? [...AMENITY_KEYS, keys.amenityPrices(amenity.id)] : AMENITY_KEYS
  const add = useSaveMutation({
    mutationFn: (input: AmenityPriceInput) => api.addAmenityPrice(amenity!.id, input),
    invalidate,
    success: 'Đã lưu giá mới.',
  })
  const cancel = useSaveMutation({
    mutationFn: (priceId: number) => api.cancelAmenityPrice(amenity!.id, priceId),
    invalidate,
    success: 'Đã huỷ giá hẹn.',
  })
  const today = todayISO()

  const columns: ColumnsType<AmenityPrice> = [
    {
      title: 'Áp dụng từ',
      dataIndex: 'effectiveFrom',
      key: 'effectiveFrom',
      render: (date: string, row) => (
        <span className="flex flex-wrap items-center gap-1">
          {date === '2000-01-01' ? 'Ban đầu' : formatDate(date)}
          {row.current && <Tag color="green">Đang áp dụng</Tag>}
          {date > today && <Tag color="gold">Đã hẹn</Tag>}
        </span>
      ),
    },
    {
      title: 'Giá',
      key: 'price',
      align: 'right',
      render: (_, row) => priceText(row.price, row.priceUnit),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      render: (note: string | null) => note || '—',
    },
    {
      title: 'Người đổi',
      key: 'by',
      render: (_, row) => (
        <span className="text-xs">
          {row.changedBy}
          <br />
          <span className="text-muted">{formatDateTime(row.createdAt)}</span>
        </span>
      ),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, row) =>
        editable && row.effectiveFrom > today ? (
          <Popconfirm
            title="Huỷ giá hẹn này?"
            description={`Giá ${priceText(row.price, row.priceUnit)} từ ${formatDate(row.effectiveFrom)} sẽ không được áp dụng.`}
            okText="Huỷ giá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => cancel.mutateAsync(row.id).catch(() => undefined)}
          >
            <Button size="small" danger>
              Huỷ
            </Button>
          </Popconfirm>
        ) : null,
    },
  ]

  return (
    <Drawer open={amenity !== null} onClose={onClose} size={720} destroyOnHidden title={amenity ? `Giá · ${amenity.name}` : 'Giá'}>
      {amenity && (
        <>
          <Alert
            type="info"
            showIcon
            className="mb-4"
            title="Giá áp dụng theo ngày nhận phòng của đơn. Đơn đã tạo và hoá đơn đã phát hành giữ nguyên giá lúc đặt."
          />
          {editable && (
            <Card size="small" title="Đặt giá mới" className="mb-4">
              <Form<PriceFormValues>
                form={form}
                preserve={false}
                layout="vertical"
                initialValues={{
                  price: amenity.price,
                  priceUnit: amenity.priceUnit,
                  effectiveFrom: today,
                }}
                onFinish={async (values) => {
                  try {
                    await add.mutateAsync({
                      ...values,
                      note: values.note?.trim() || undefined,
                    })
                    form.setFieldsValue({ note: undefined })
                  } catch {
                    // đã báo lỗi
                  }
                }}
              >
                <div className="grid gap-x-3 sm:grid-cols-3">
                  <Form.Item name="price" label="Giá" rules={priceRules({ label: 'Giá', min: 0, max: MAX_PRICE })}>
                    <PriceInput />
                  </Form.Item>
                  <Form.Item name="priceUnit" label="Đơn vị tính" rules={[{ required: true }]}>
                    <Select options={UNIT_OPTIONS} />
                  </Form.Item>
                  <Form.Item
                    name="effectiveFrom"
                    label="Áp dụng từ ngày"
                    rules={[{ required: true, message: 'Chọn ngày' }]}
                    getValueProps={toPicker}
                    normalize={fromPicker}
                  >
                    <DatePicker
                      format="DD/MM/YYYY"
                      className="w-full"
                      allowClear={false}
                      disabledDate={(d) => d.isBefore(dayjs().startOf('day'))}
                    />
                  </Form.Item>
                </div>
                <Form.Item name="note" label="Ghi chú" extra="Trùng ngày với giá đã có thì giá mới thay giá đó.">
                  <Input maxLength={200} placeholder="Ví dụ: Điều chỉnh theo mùa cao điểm" />
                </Form.Item>
                <div className="flex justify-end">
                  <Button type="primary" htmlType="submit" loading={add.isPending}>
                    Lưu giá
                  </Button>
                </div>
              </Form>
            </Card>
          )}

          <div className="mb-2 flex items-center justify-between">
            <h2 className="m-0 text-base font-semibold text-ink">Lịch sử giá</h2>
            {can('price-log:view') && (
              <Link to={`/nhat-ky-gia?entityType=amenity&entityId=${amenity.id}`}>Xem nhật ký thay đổi</Link>
            )}
          </div>
          {prices.isError ? (
            <QueryError error={prices.error} onRetry={() => prices.refetch()} />
          ) : (
            <Table<AmenityPrice>
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={prices.data}
              loading={prices.isPending}
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{ emptyText: 'Chưa có giá nào.' }}
            />
          )}
        </>
      )}
    </Drawer>
  )
}

export default function AmenitiesPage() {
  useDocumentTitle('Tiện nghi')
  const can = useCan()
  const actionsFixed = useActionsFixed()
  const query = useAmenities()
  const [editing, setEditing] = useState<Amenity | null | undefined>(undefined)
  const [pricing, setPricing] = useState<Amenity | null>(null)

  const columns: ColumnsType<Amenity> = [
    {
      title: 'Mã',
      dataIndex: 'code',
      key: 'code',
      render: (code: string) => <span className="font-mono text-sm text-ink">{code}</span>,
    },
    {
      title: 'Tên',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, amenity) => (
        <span className="flex flex-wrap items-center gap-1">
          <span className="font-semibold text-ink">{name}</span>
          {!amenity.issuedAt ? <Tag color="gold">Nháp</Tag> : !amenity.active && <Tag>Tạm tắt</Tag>}
        </span>
      ),
    },
    {
      title: 'Giá hiện tại',
      key: 'price',
      align: 'right',
      sorter: (a, b) => a.price - b.price,
      render: (_, amenity) =>
        amenity.price > 0 ? (
          <span className="font-medium text-ink">{priceText(amenity.price, amenity.priceUnit)}</span>
        ) : (
          <span className="text-muted">Miễn phí</span>
        ),
    },
    {
      title: 'Giá hẹn',
      key: 'nextPrice',
      render: (_, amenity) =>
        amenity.nextPrice ? (
          <Tag color="gold">
            Từ {dayjs(amenity.nextPrice.effectiveFrom).format('DD/MM')}: {priceText(amenity.nextPrice.price, amenity.nextPrice.priceUnit)}
          </Tag>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      title: 'Số hạng phòng đang dùng',
      dataIndex: 'roomTypeCount',
      key: 'roomTypeCount',
      align: 'right',
      sorter: (a, b) => a.roomTypeCount - b.roomTypeCount,
      render: (n: number) => (n ? n : <span className="text-muted">Chưa dùng</span>),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      fixed: actionsFixed,
      render: (_, amenity) => (
        <span className="flex justify-end gap-1">
          {can('amenity:update') && !amenity.issuedAt && (
            <IssueAction
              type="amenity"
              id={amenity.id}
              name={amenity.name}
              note={amenity.price > 0 && 'Phụ thu được cộng vào giá các hạng phòng có gắn tiện nghi này.'}
            />
          )}
          <Button size="small" icon={<DollarOutlined />} onClick={() => setPricing(amenity)}>
            Giá
          </Button>
          {can('amenity:update') && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(amenity)}>
              Sửa
            </Button>
          )}
          {can('amenity:delete') && (
            <RemoveAction
              type="amenity"
              id={amenity.id}
              name={amenity.name}
              deletable={!amenity.issuedAt}
              note={amenity.roomTypeCount > 0 && `Đang gắn ở ${amenity.roomTypeCount} hạng phòng: các hạng này không còn hiện và không tính phụ thu cho đơn mới.`}
            />
          )}
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Tiện nghi"
        subtitle={
          query.data
            ? `${query.data.length} tiện nghi · tiện nghi có giá được cộng tự động (phụ thu) vào báo giá của các hạng phòng có nó`
            : undefined
        }
        extra={
          <>
            {can('price-log:view') && (
              <Link to="/nhat-ky-gia?entityType=amenity">
                <Button icon={<HistoryOutlined />}>Nhật ký giá</Button>
              </Link>
            )}
            {can('amenity:create') && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
                Thêm tiện nghi
              </Button>
            )}
          </>
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<Amenity>
            rowKey="id"
            columns={columns}
            dataSource={query.data}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có tiện nghi nào.' }}
          />
        </Card>
      )}

      <AmenityModal
        key={editing?.id ?? 'new'}
        amenity={editing ?? null}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
      />
      <PriceDrawer key={pricing?.id ?? 'none'} amenity={pricing} onClose={() => setPricing(null)} />
    </>
  )
}
