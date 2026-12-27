import { DollarOutlined, EditOutlined, HistoryOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Card, Form, Input, Modal, Select, Switch, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useAddons } from '@/api/queries'
import { IssueAction, RemoveAction } from '@/components/HistoryActions'
import { NextPriceTag } from '@/components/NextPriceTag'
import { PageHeader } from '@/components/PageHeader'
import { PriceDrawer } from '@/components/PriceDrawer'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { AddonItem } from '@/types/homestay'
import type { AddonInput } from '@/types/reservation'
import { PriceInput } from '@/components/PriceInput'
import { MAX_SERVICE_PRICE, UNIT_OPTIONS, unitPriceText } from '@/utils/catalogPrice'
import { priceRules } from '@/utils/money'

const ADDON_KEYS = [keys.addons, keys.priceLogs] as const
const EMPTY: AddonInput = { name: '', price: 100000, unit: 'per_stay', active: true }

function AddonModal({ addon, open, onClose }: { addon: AddonItem | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<AddonInput>()
  const issued = Boolean(addon?.issuedAt)
  const save = useSaveMutation({
    mutationFn: (input: AddonInput) =>
      addon ? api.updateAddon(addon.id, { name: input.name, active: input.active }) : api.createAddon(input),
    invalidate: ADDON_KEYS,
    success: addon ? 'Đã lưu dịch vụ.' : 'Đã thêm bản nháp. Bấm “Phát hành” để bán.',
  })

  return (
    <Modal
      open={open}
      title={addon ? `Sửa dịch vụ · ${addon.name}` : 'Thêm dịch vụ'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<AddonInput>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        requiredMark="optional"
        initialValues={addon ? { name: addon.name, active: addon.active } : EMPTY}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({
              ...values,
              name: values.name.trim(),
            })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <Form.Item name="name" label="Tên dịch vụ" extra={addon ? `Mã: ${addon.code}` : 'Được trùng tên: mã tự tạo từ tên và giờ tạo nên không trùng.'} rules={[{ required: true, whitespace: true, message: 'Nhập tên dịch vụ' }]}>
          <Input maxLength={80} autoFocus placeholder="Ví dụ: Đưa đón sân bay" />
        </Form.Item>
        {addon ? (
          <p className="mb-4 text-sm text-muted">
            Giá hiện tại: <b className="text-ink">{unitPriceText(addon.price, addon.unit)}</b>. Đổi giá ở nút “Giá” để lưu lịch sử và hẹn
            ngày áp dụng.
          </p>
        ) : (
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item name="price" label="Giá" extra="0 = miễn phí." rules={priceRules({ label: 'Giá', min: 0, max: MAX_SERVICE_PRICE })}>
              <PriceInput />
            </Form.Item>
            <Form.Item name="unit" label="Tính theo" rules={[{ required: true, message: 'Chọn cách tính' }]}>
              <Select options={UNIT_OPTIONS} />
            </Form.Item>
          </div>
        )}
        {issued && (
          <Form.Item
            name="active"
            label="Đang bán"
            valuePropName="checked"
            extra="Tắt: khách không thấy, không chọn được cho đơn mới. Đơn đã có giữ nguyên giá đã chụp."
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}

export default function AddonsPage() {
  useDocumentTitle('Dịch vụ thêm')
  const can = useCan()
  const actionsFixed = useActionsFixed()
  const query = useAddons()
  const [editing, setEditing] = useState<AddonItem | null | undefined>(undefined)
  const [pricing, setPricing] = useState<AddonItem | null>(null)
  const toggle = useSaveMutation({
    mutationFn: ({ addon, active }: { addon: AddonItem; active: boolean }) =>
      api.updateAddon(addon.id, { name: addon.name, active }),
    invalidate: ADDON_KEYS,
    success: 'Đã cập nhật trạng thái bán.',
  })
  const canUpdate = can('addon:update')

  const columns: ColumnsType<AddonItem> = [
    {
      title: 'Dịch vụ',
      key: 'name',
      render: (_, addon) => (
        <div>
          <div className="font-semibold text-ink">{addon.name}</div>
          <div className="text-xs text-muted">{addon.code}</div>
        </div>
      ),
    },
    {
      title: 'Giá hiện tại',
      key: 'price',
      align: 'right',
      sorter: (a, b) => a.price - b.price,
      render: (_, addon) => <span className="font-semibold text-ink">{unitPriceText(addon.price, addon.unit)}</span>,
    },
    { title: 'Giá hẹn', key: 'nextPrice', render: (_, addon) => <NextPriceTag module="addons" price={addon.nextPrice} /> },
    {
      title: 'Đang bán',
      key: 'active',
      render: (_, addon) =>
        !addon.issuedAt ? (
          <Tag color="gold">Nháp</Tag>
        ) : canUpdate ? (
          <Switch
            size="small"
            checked={addon.active}
            loading={toggle.isPending && toggle.variables?.addon.id === addon.id}
            aria-label={`Đang bán ${addon.name}`}
            onChange={(active) => toggle.mutate({ addon, active })}
          />
        ) : addon.active ? (
          <Tag color="green">Đang bán</Tag>
        ) : (
          <Tag>Ngừng bán</Tag>
        ),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      fixed: actionsFixed,
      render: (_, addon) => (
        <span className="flex justify-end gap-1">
          {canUpdate && !addon.issuedAt && <IssueAction type="addon" id={addon.id} name={addon.name} note="Mã dịch vụ cũng không đổi được nữa." />}
          <Button size="small" icon={<DollarOutlined />} onClick={() => setPricing(addon)}>
            Giá
          </Button>
          {canUpdate && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(addon)}>
              Sửa
            </Button>
          )}
          {can('addon:delete') && (
            <RemoveAction type="addon" id={addon.id} name={addon.name} deletable={!addon.issuedAt} />
          )}
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Dịch vụ thêm"
        subtitle="Khách chọn thêm khi đặt phòng (đưa đón, trang trí…). Dịch vụ mới là nháp, phát hành rồi mới bán. Đơn đã đặt giữ nguyên giá."
        extra={
          <>
            {can('price-log:view') && (
              <Link to="/nhat-ky-gia?entityType=addon">
                <Button icon={<HistoryOutlined />}>Nhật ký giá</Button>
              </Link>
            )}
            {can('addon:create') && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
                Thêm dịch vụ
              </Button>
            )}
          </>
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<AddonItem>
            rowKey="id"
            columns={columns}
            dataSource={query.data}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có dịch vụ thêm nào.' }}
          />
        </Card>
      )}
      <AddonModal key={editing?.id ?? 'new'} addon={editing ?? null} open={editing !== undefined} onClose={() => setEditing(undefined)} />
      <PriceDrawer
        module="addons"
        target={pricing && { id: pricing.id, name: pricing.name, value: pricing.price, unit: pricing.unit }}
        invalidate={ADDON_KEYS}
        onClose={() => setPricing(null)}
      />
    </>
  )
}
