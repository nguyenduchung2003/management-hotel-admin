import { DollarOutlined, EditOutlined, HistoryOutlined, PlusOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Checkbox, Form, Input, InputNumber, Modal, Switch, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useRatePlans } from '@/api/queries'
import { FactorInput } from '@/components/FactorInput'
import { IssueAction, RemoveAction } from '@/components/HistoryActions'
import { NextPriceTag } from '@/components/NextPriceTag'
import { PageHeader } from '@/components/PageHeader'
import { PriceDrawer } from '@/components/PriceDrawer'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { RatePlan, RatePlanInput } from '@/types/homestay'
import { factorRules, factorText } from '@/utils/catalogPrice'

const PLAN_KEYS = [keys.ratePlans, keys.priceLogs] as const
const EMPTY: RatePlanInput = {
  name: '',
  description: '',
  priceFactor: 1,
  includesBreakfast: false,
  refundable: true,
  freeCancelDays: 3,
  depositPercent: null,
  active: true,
}

/** Dữ liệu PUT: không gồm hệ số giá (đổi ở nút "Giá"). */
function toInput(plan: RatePlan): RatePlanInput {
  return {
    name: plan.name,
    description: plan.description,
    includesBreakfast: plan.includesBreakfast,
    refundable: plan.refundable,
    freeCancelDays: plan.freeCancelDays,
    depositPercent: plan.depositPercent,
    active: plan.active,
  }
}

function RatePlanModal({ plan, open, onClose }: { plan: RatePlan | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RatePlanInput>()
  const issued = Boolean(plan?.issuedAt)
  const refundable = Form.useWatch('refundable', form)
  const save = useSaveMutation({
    mutationFn: (input: RatePlanInput) => (plan ? api.updateRatePlan(plan.id, input) : api.createRatePlan(input)),
    invalidate: PLAN_KEYS,
    success: plan ? 'Đã lưu gói giá.' : 'Đã thêm bản nháp. Bấm “Phát hành” để bán.',
  })

  return (
    <Modal
      open={open}
      title={plan ? `Sửa gói giá · ${plan.name}` : 'Thêm gói giá'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<RatePlanInput>
        form={form}
        // Giữ lại thì lần thêm sau vẫn còn dữ liệu của lần trước
        preserve={false}
        layout="vertical"
        requiredMark="optional"
        initialValues={plan ? { ...toInput(plan), freeCancelDays: plan.freeCancelDays ?? 3 } : EMPTY}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({
              ...values,
              name: values.name.trim(),
              description: values.description?.trim() || undefined,
              freeCancelDays: values.refundable ? values.freeCancelDays : null,
              depositPercent: values.refundable ? (values.depositPercent ?? null) : null,
            })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        {issued && (
          <Alert
            type="info"
            showIcon
            className="mb-4!"
            title="Gói đã phát hành nên điều kiện huỷ bị khoá. Muốn đổi, hãy tạo gói mới rồi đưa gói này vào lịch sử. Bữa sáng và tỷ lệ cọc vẫn sửa được."
          />
        )}
        <Form.Item
          name="name"
          label="Tên gói"
          extra={plan ? `Mã: ${plan.code}` : 'Được trùng tên: mã tự tạo từ tên và giờ tạo nên không trùng.'}
          rules={[{ required: true, whitespace: true, message: 'Nhập tên gói' }]}
        >
          <Input maxLength={60} autoFocus placeholder="Ví dụ: Kèm bữa sáng" />
        </Form.Item>
        <Form.Item name="description" label="Mô tả cho khách">
          <Input.TextArea rows={2} maxLength={200} showCount />
        </Form.Item>
        {plan ? (
          <p className="mb-4 text-sm text-muted">
            Hệ số hiện tại: <b className="text-ink">{factorText(plan.priceFactor)}</b>. Đổi ở nút “Giá” để lưu lịch sử và hẹn ngày áp dụng.
          </p>
        ) : (
          <Form.Item
            name="priceFactor"
            label="Hệ số giá"
            extra="Nhân với giá hạng phòng: 1 = giá gốc, 0,9 = giảm 10%, 1,15 = cộng 15%."
            rules={factorRules}
            className="sm:max-w-60"
          >
            <FactorInput />
          </Form.Item>
        )}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="includesBreakfast"
            valuePropName="checked"
            extra={issued ? 'Chỉ áp dụng cho đơn đặt từ nay. Đơn đã có giữ như lúc đặt.' : undefined}
          >
            <Checkbox>Bao gồm bữa sáng</Checkbox>
          </Form.Item>
          <Form.Item name="refundable" valuePropName="checked">
            <Checkbox disabled={issued}>Cho phép huỷ hoàn tiền</Checkbox>
          </Form.Item>
        </div>
        {refundable && (
          <Form.Item name="freeCancelDays" label="Huỷ miễn phí trước ngày nhận phòng" rules={[{ required: true, message: 'Nhập số ngày' }]}>
            <InputNumber min={0} max={60} precision={0} disabled={issued} className="w-40!" suffix="ngày" />
          </Form.Item>
        )}
        {refundable && (
          <Form.Item
            name="depositPercent"
            label="Tỷ lệ đặt cọc online riêng"
            extra="Bỏ trống = theo tỷ lệ chung ở Cài đặt homestay. 0 = gói này luôn trả đủ. Đơn đã đặt giữ nguyên số cọc."
          >
            <InputNumber min={0} max={90} precision={0} className="w-40!" suffix="%" placeholder="Theo chung" />
          </Form.Item>
        )}
        {issued && (
          <Form.Item
            name="active"
            label="Đang bán"
            valuePropName="checked"
            extra="Tắt: khách không thấy gói, không đặt mới được. Đơn đã có giữ nguyên giá đã chụp."
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}

export default function RatePlansPage() {
  useDocumentTitle('Gói giá')
  const can = useCan()
  const actionsFixed = useActionsFixed()
  const query = useRatePlans()
  const [editing, setEditing] = useState<RatePlan | null | undefined>(undefined)
  const [pricing, setPricing] = useState<RatePlan | null>(null)
  const toggle = useSaveMutation({
    mutationFn: ({ plan, active }: { plan: RatePlan; active: boolean }) => api.updateRatePlan(plan.id, { ...toInput(plan), active }),
    invalidate: PLAN_KEYS,
    success: 'Đã cập nhật trạng thái bán.',
  })
  const canUpdate = can('rate-plan:update')

  const columns: ColumnsType<RatePlan> = [
    {
      title: 'Gói giá',
      key: 'name',
      render: (_, plan) => (
        <div className="max-w-md">
          <div className="font-semibold text-ink">{plan.name}</div>
          <div className="text-xs text-muted">
            {plan.code}
            {plan.description && ` · ${plan.description}`}
          </div>
        </div>
      ),
    },
    {
      title: 'Đang bán',
      key: 'active',
      render: (_, plan) =>
        !plan.issuedAt ? (
          <Tag color="gold">Nháp</Tag>
        ) : canUpdate ? (
          <Switch
            size="small"
            checked={plan.active}
            loading={toggle.isPending && toggle.variables?.plan.id === plan.id}
            aria-label={`Đang bán ${plan.name}`}
            onChange={(active) => toggle.mutate({ plan, active })}
          />
        ) : plan.active ? (
          <Tag color="green">Đang bán</Tag>
        ) : (
          <Tag>Ngừng bán</Tag>
        ),
    },
    {
      title: 'Hệ số hiện tại',
      dataIndex: 'priceFactor',
      key: 'factor',
      align: 'right',
      render: (f: number) => <span className="font-semibold text-ink">{factorText(f)}</span>,
    },
    { title: 'Hệ số hẹn', key: 'nextPrice', render: (_, plan) => <NextPriceTag module="rate-plans" price={plan.nextPrice} /> },
    {
      title: 'Điều kiện',
      key: 'terms',
      render: (_, plan) => (
        <span className="flex flex-wrap gap-1">
          <Tag>{plan.includesBreakfast ? 'Gồm bữa sáng' : 'Không gồm bữa sáng'}</Tag>
          <Tag>{plan.refundable ? `Huỷ miễn phí trước ${plan.freeCancelDays ?? 0} ngày` : 'Không hoàn huỷ'}</Tag>
          {plan.refundable && plan.depositPercent !== null && (
            <Tag>{plan.depositPercent > 0 ? `Cọc riêng ${plan.depositPercent}%` : 'Không nhận cọc'}</Tag>
          )}
        </span>
      ),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      fixed: actionsFixed,
      render: (_, plan) => (
        <span className="flex justify-end gap-1">
          {canUpdate && !plan.issuedAt && (
            <IssueAction type="rate-plan" id={plan.id} name={plan.name} note="Điều kiện huỷ cũng không đổi được nữa." />
          )}
          <Button size="small" icon={<DollarOutlined />} onClick={() => setPricing(plan)}>
            Giá
          </Button>
          {canUpdate && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(plan)}>
              Sửa
            </Button>
          )}
          {can('rate-plan:delete') && (
            <RemoveAction type="rate-plan" id={plan.id} name={plan.name} deletable={!plan.issuedAt} />
          )}
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Gói giá"
        subtitle="Mỗi gói nhân giá hạng phòng với một hệ số và có điều kiện huỷ riêng. Gói mới là nháp, phát hành rồi khách mới chọn được."
        extra={
          <>
            {can('price-log:view') && (
              <Link to="/nhat-ky-gia?entityType=rate_plan">
                <Button icon={<HistoryOutlined />}>Nhật ký giá</Button>
              </Link>
            )}
            {can('rate-plan:create') && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
                Thêm gói giá
              </Button>
            )}
          </>
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<RatePlan>
            rowKey="id"
            columns={columns}
            dataSource={query.data}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có gói giá nào.' }}
          />
        </Card>
      )}
      <RatePlanModal key={editing?.id ?? 'new'} plan={editing ?? null} open={editing !== undefined} onClose={() => setEditing(undefined)} />
      <PriceDrawer
        module="rate-plans"
        target={pricing && { id: pricing.id, name: pricing.name, value: pricing.priceFactor }}
        invalidate={PLAN_KEYS}
        onClose={() => setPricing(null)}
      />
    </>
  )
}
