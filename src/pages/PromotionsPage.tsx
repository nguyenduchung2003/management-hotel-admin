import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Card, Drawer, Form, Input, InputNumber, Popconfirm, Select, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, usePromotions } from '@/api/queries'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { ScheduleFields } from '@/components/ScheduleFields'
import { ScheduleTag } from '@/components/ScheduleTag'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Promotion } from '@/types/reservation'
import { formatVND } from '@/utils/money'

const EMPTY: Promotion = { code: '', label: '', type: 'percent', value: 10, minNights: 1, active: true }

export default function PromotionsPage() {
  useDocumentTitle('Mã ưu đãi')
  const query = usePromotions()
  const [editing, setEditing] = useState<Promotion | null | undefined>(undefined)
  const [form] = Form.useForm<Promotion>()
  const type = Form.useWatch('type', form)
  const isNew = editing === null

  const save = useSaveMutation({
    mutationFn: (input: Promotion) => (isNew ? api.createPromotion(input) : api.updatePromotion(input)),
    invalidate: [keys.promotions],
    success: 'Đã lưu mã ưu đãi.',
  })
  const remove = useSaveMutation({ mutationFn: api.deletePromotion, invalidate: [keys.promotions], success: 'Đã xoá mã.' })

  const columns: ColumnsType<Promotion> = [
    { title: 'Mã', dataIndex: 'code', key: 'code', render: (code: string) => <span className="font-semibold tracking-wide text-ink">{code}</span> },
    { title: 'Tên hiển thị', dataIndex: 'label', key: 'label' },
    {
      title: 'Mức giảm',
      key: 'value',
      align: 'right',
      render: (_, p) => <span className="font-semibold text-ink">{p.type === 'percent' ? `${p.value}%` : formatVND(p.value)}</span>,
    },
    { title: 'Từ số đêm', dataIndex: 'minNights', key: 'nights', align: 'right' },
    { title: 'Hiệu lực', key: 'schedule', render: (_, p) => <ScheduleTag item={{ ...p, active: p.active !== false }} /> },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, p) => (
        <span className="flex justify-end gap-1">
          <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(p)}>
            Sửa
          </Button>
          <Popconfirm
            title={`Xoá mã ${p.code}?`}
            description="Đặt phòng đã dùng mã vẫn giữ nguyên số tiền."
            okText="Xoá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => remove.mutateAsync(p.code).catch(() => undefined)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá mã ${p.code}`} />
          </Popconfirm>
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Mã ưu đãi"
        subtitle="Mã khách nhập khi đặt phòng. Đặt khoảng ngày để mã tự hết hạn sau dịp lễ."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
            Tạo mã
          </Button>
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<Promotion> rowKey="code" columns={columns} dataSource={query.data} loading={query.isPending} pagination={false} scroll={{ x: 'max-content' }} />
        </Card>
      )}

      <Drawer
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        size={520}
        destroyOnHidden
        title={isNew ? 'Tạo mã ưu đãi' : `Sửa mã ${editing?.code ?? ''}`}
        extra={
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
            Lưu
          </Button>
        }
      >
        <Form<Promotion>
          form={form}
          layout="vertical"
          initialValues={editing ? { ...editing, active: editing.active !== false } : EMPTY}
          onFinish={async (values) => {
            try {
              await save.mutateAsync({ ...values, code: values.code.trim().toUpperCase() })
              setEditing(undefined)
            } catch {
              // đã báo lỗi
            }
          }}
        >
          <Form.Item
            name="code"
            label="Mã"
            normalize={(v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')}
            rules={[{ required: true, pattern: /^[A-Z0-9]{3,20}$/, message: '3–20 chữ in hoa hoặc số' }]}
            extra={isNew ? 'Khách nhập mã này khi đặt phòng.' : 'Không đổi được mã — tạo mã mới nếu cần.'}
          >
            <Input maxLength={20} disabled={!isNew} placeholder="TET2027" />
          </Form.Item>
          <Form.Item name="label" label="Tên hiển thị" rules={[{ required: true, whitespace: true, message: 'Nhập tên' }]}>
            <Input maxLength={80} placeholder="Tết sum vầy −20%" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="type" label="Loại giảm">
              <Select options={[{ value: 'percent', label: 'Theo %' }, { value: 'fixed', label: 'Số tiền cố định' }]} />
            </Form.Item>
            <Form.Item name="value" label="Mức giảm" rules={[{ required: true, message: 'Nhập mức giảm' }]}>
              <InputNumber<number>
                min={1}
                max={type === 'percent' ? 90 : 100_000_000}
                className="w-full!"
                suffix={type === 'percent' ? '%' : 'đ'}
                formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                parser={(v) => Number((v ?? '').replace(/\D/g, ''))}
              />
            </Form.Item>
          </div>
          <Form.Item name="minNights" label="Áp dụng từ số đêm" rules={[{ required: true }]}>
            <InputNumber min={1} max={30} className="w-full!" suffix="đêm" />
          </Form.Item>
          <ScheduleFields />
        </Form>
      </Drawer>
    </>
  )
}
