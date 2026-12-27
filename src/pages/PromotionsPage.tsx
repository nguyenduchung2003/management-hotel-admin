import { EditOutlined, PlusOutlined, SendOutlined } from '@ant-design/icons'
import { Alert, App, Button, Card, Checkbox, DatePicker, Drawer, Form, Input, InputNumber, Select, Switch, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, usePromotions } from '@/api/queries'
import { RemoveAction } from '@/components/HistoryActions'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Promotion } from '@/types/reservation'
import { PercentInput } from '@/components/PercentInput'
import { PriceInput } from '@/components/PriceInput'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatPercent, formatVND, priceRules } from '@/utils/money'
import { scheduleState, type ScheduleState } from '@/utils/roomLabels'
import { DATE_FORMAT, formatDate, formatDateTime, todayISO } from '@/utils/stay'

const EMPTY: Promotion = {
  code: '',
  label: '',
  type: 'percent',
  value: 10,
  minNights: 1,
  active: true,
}

const ISSUED_LABELS: Record<ScheduleState, { label: string; color: string }> = {
  live: { label: 'Đang áp dụng', color: 'green' },
  scheduled: { label: 'Chờ đến ngày', color: 'blue' },
  off: { label: 'Đang tắt', color: 'default' },
  ended: { label: 'Hết hạn', color: 'default' },
}

const discountText = (p: Promotion) => (p.type === 'percent' ? formatPercent(p.value) : formatVND(p.value))
const maxDiscountText = (p: Promotion) => (p.type === 'percent' && p.maxDiscount ? `tối đa ${formatVND(p.maxDiscount)}` : '')

/** Khoảng ngày ở được áp dụng; rỗng khi mã không giới hạn. */
function stayRange(p: Promotion): string {
  if (p.stayFrom && p.stayTo) return `ở từ ${formatDate(p.stayFrom)} đến ${formatDate(p.stayTo)}`
  if (p.stayFrom) return `ở từ ${formatDate(p.stayFrom)}`
  return p.stayTo ? `ở đến ${formatDate(p.stayTo)}` : ''
}

/** "3/50 lượt"; mã không giới hạn chỉ nêu số đã dùng. */
function UsageCell({ promotion: p }: { promotion: Promotion }) {
  const used = p.usedCount ?? 0
  if (p.maxUses === undefined) {
    return (
      <span>
        {used} <span className="text-xs text-muted">/ không giới hạn</span>
      </span>
    )
  }
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="font-medium text-ink" aria-label={`Đã dùng ${used} trên ${p.maxUses} lượt`}>
        {used}/{p.maxUses}
      </span>
      {used >= p.maxUses && <Tag className="m-0!">Hết lượt</Tag>}
    </span>
  )
}

function dateRange(p: Promotion): string {
  if (!p.endsAt) return p.startsAt ? `Từ ${formatDate(p.startsAt)}, chưa có ngày kết thúc` : 'Chưa có ngày kết thúc'
  return p.startsAt ? `${formatDate(p.startsAt)} – ${formatDate(p.endsAt)}` : `Đến hết ${formatDate(p.endsAt)}`
}

function PromotionStatus({ promotion: p }: { promotion: Promotion }) {
  const { label, color } =
    p.state === 'draft'
      ? { label: 'Nháp', color: 'gold' }
      : ISSUED_LABELS[p.state === 'expired' ? 'ended' : scheduleState({ ...p, active: p.active !== false })]
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Tag color={color} className="m-0!">
        {label}
      </Tag>
      <span className="text-xs text-muted lining-nums">{dateRange(p)}</span>
    </span>
  )
}

export default function PromotionsPage() {
  useDocumentTitle('Mã ưu đãi')
  const can = useCan()
  const { message, modal } = App.useApp()
  const actionsFixed = useActionsFixed()
  const query = usePromotions()
  const [editing, setEditing] = useState<Promotion | null | undefined>(undefined)
  const [form] = Form.useForm<Promotion>()
  const type = Form.useWatch('type', form)
  const isNew = editing === null
  // Đã phát hành: khách đã nhận mã, chỉ còn bật/tắt, gia hạn và thêm lượt (máy chủ cũng chặn)
  const locked = editing?.state === 'issued'
  /** Giới hạn lượt của mã đã phát hành (undefined = không giới hạn). */
  const issuedUses = locked ? editing?.maxUses : undefined

  const save = useSaveMutation({
    mutationFn: (input: Promotion) => (isNew ? api.createPromotion(input) : api.updatePromotion(input)),
    invalidate: [keys.promotions, keys.priceLogs],
    success: 'Đã lưu mã ưu đãi.',
  })
  const issue = useSaveMutation({
    mutationFn: api.issuePromotion,
    invalidate: [keys.promotions],
    success: 'Đã phát hành mã.',
  })

  function confirmIssue(p: Promotion) {
    if (!p.endsAt || p.endsAt < todayISO()) {
      void message.warning(p.endsAt ? 'Ngày kết thúc đã qua, sửa lại trước khi phát hành.' : 'Nhập ngày kết thúc trước khi phát hành.')
      setEditing(p)
      return
    }
    modal.confirm({
      title: `Phát hành mã ${p.code}?`,
      content: (
        <div className="flex flex-col gap-2">
          <p className="m-0">
            Giảm <b>{discountText(p)}</b>
            {maxDiscountText(p) && ` (${maxDiscountText(p)})`} cho kỳ lưu trú từ {p.minNights} đêm{stayRange(p) && `, ${stayRange(p)}`}
            {p.memberOnly && ', chỉ dành cho thành viên'}. {p.maxUses ? `Tối đa ${p.maxUses} lượt dùng` : 'Không giới hạn lượt dùng'}.{' '}
            {dateRange(p)}.
          </p>
          <p className="m-0">
            Khách dùng được mã trong thời hạn này. Sau khi phát hành chỉ còn bật/tắt, gia hạn và thêm lượt, không sửa được mức giảm hay điều
            kiện, và không quay lại nháp.
          </p>
        </div>
      ),
      okText: 'Phát hành',
      cancelText: 'Đóng',
      onOk: () => issue.mutateAsync(p.code).catch(() => undefined),
    })
  }

  const columns: ColumnsType<Promotion> = [
    {
      title: 'Mã',
      dataIndex: 'code',
      key: 'code',
      render: (code: string) => <span className="font-semibold tracking-wide text-ink">{code}</span>,
    },
    {
      title: 'Tên hiển thị',
      key: 'label',
      render: (_, p) => (
        <>
          {p.label} {p.memberOnly && <Tag className="ml-1">Chỉ thành viên</Tag>}
        </>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'state',
      render: (_, p) => <PromotionStatus promotion={p} />,
    },
    {
      title: 'Mức giảm',
      key: 'value',
      align: 'right',
      render: (_, p) => (
        <div>
          <div className="font-semibold text-ink">{discountText(p)}</div>
          {maxDiscountText(p) && <div className="text-xs text-muted">{maxDiscountText(p)}</div>}
        </div>
      ),
    },
    {
      title: 'Điều kiện',
      key: 'nights',
      render: (_, p) => (
        <div>
          Từ {p.minNights} đêm
          {stayRange(p) && <div className="text-xs text-muted first-letter:uppercase">{stayRange(p)}</div>}
        </div>
      ),
    },
    { title: 'Đã dùng', key: 'uses', align: 'right', render: (_, p) => <UsageCell promotion={p} /> },
    {
      title: '',
      key: 'actions',
      align: 'right',
      fixed: actionsFixed,
      render: (_, p) => (
        <span className="flex justify-end gap-1">
          {can('promotion:update') && p.state === 'draft' && (
            <Button size="small" type="primary" ghost icon={<SendOutlined />} onClick={() => confirmIssue(p)}>
              Phát hành
            </Button>
          )}
          {can('promotion:update') && p.state !== 'expired' && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(p)}>
              {p.state === 'issued' ? 'Bật/tắt, gia hạn' : 'Sửa'}
            </Button>
          )}
          {can('promotion:delete') && p.id !== undefined && (
            <RemoveAction
              type="promotion"
              id={p.id}
              name={`mã ${p.code}`}
              deletable={p.state === 'draft'}
              note={p.state !== 'draft' && 'Bị chặn nếu còn đơn chưa kết thúc dùng mã hoặc mã đang gắn với một ưu đãi trên website.'}
            />
          )}
        </span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Mã ưu đãi"
        subtitle="Mã mới là nháp, khách chỉ dùng được sau khi phát hành. Phát hành rồi thì chỉ bật/tắt, gia hạn và thêm lượt; hết hạn thì tự vào Lịch sử."
        extra={
          can('promotion:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
              Tạo mã
            </Button>
          )
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<Promotion>
            rowKey="code"
            columns={columns}
            dataSource={query.data}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có mã ưu đãi nào.' }}
          />
        </Card>
      )}

      <Drawer
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        size={520}
        destroyOnHidden
        title={isNew ? 'Tạo mã ưu đãi' : `${locked ? 'Mã' : 'Sửa mã'} ${editing?.code ?? ''}`}
        extra={
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
            {locked ? 'Lưu' : 'Lưu nháp'}
          </Button>
        }
      >
        <Form<Promotion>
          form={form}
          // Giữ lại thì mở mã khác vẫn còn dữ liệu của mã trước, bấm Lưu là ghi nhầm mã
          preserve={false}
          layout="vertical"
          initialValues={editing ? { ...editing, active: editing.active !== false } : EMPTY}
          onFinish={async (values) => {
            try {
              await save.mutateAsync({
                ...values,
                code: values.code.trim().toUpperCase(),
              })
              setEditing(undefined)
            } catch {
              // đã báo lỗi
            }
          }}
        >
          {locked && (
            <Alert
              type="info"
              showIcon
              className="mb-4!"
              title={editing?.issuedAt ? `Đã phát hành ${formatDateTime(editing.issuedAt)}${editing.issuedBy ? ` bởi ${editing.issuedBy}` : ''}` : 'Đã phát hành'}
              description="Chỉ bật/tắt, gia hạn và tăng số lượt được. Muốn đổi mức giảm hay điều kiện, hãy tắt mã này và tạo mã mới."
            />
          )}
          <Form.Item
            name="code"
            label="Mã"
            normalize={(v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')}
            rules={[
              {
                required: true,
                pattern: /^[A-Z0-9]{3,20}$/,
                message: '3–20 chữ in hoa hoặc số',
              },
            ]}
            extra={isNew ? 'Khách nhập mã này khi đặt phòng.' : 'Không đổi được mã — tạo mã mới nếu cần.'}
          >
            <Input maxLength={20} disabled={!isNew} placeholder="TET2027" />
          </Form.Item>
          <Form.Item name="label" label="Tên hiển thị" rules={[{ required: true, whitespace: true, message: 'Nhập tên' }]}>
            <Input maxLength={80} disabled={locked} placeholder="Tết sum vầy −20%" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="type" label="Loại giảm">
              <Select
                disabled={locked}
                // 1,5% không có nghĩa khi tính bằng đồng (và ngược lại) → đổi loại thì nhập lại mức giảm
                onChange={() => form.setFieldsValue({ value: undefined, maxDiscount: undefined })}
                options={[
                  { value: 'percent', label: 'Theo %' },
                  { value: 'fixed', label: 'Số tiền cố định' },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="value"
              label="Mức giảm"
              rules={[
                ...priceRules({
                  label: 'Mức giảm',
                  min: 1,
                  max: type === 'percent' ? 90 : 100_000_000,
                  unit: type === 'percent' ? '%' : 'đ',
                }),
                {
                  validator: (_, value?: number | null) =>
                    type === 'percent' && value != null && Number(value.toFixed(2)) !== value
                      ? Promise.reject(new Error('Tối đa 2 chữ số thập phân'))
                      : Promise.resolve(),
                },
              ]}
            >
              {type === 'percent' ? <PercentInput disabled={locked} /> : <PriceInput disabled={locked} />}
            </Form.Item>
          </div>
          {type === 'percent' && (
            <Form.Item
              name="maxDiscount"
              label="Giảm tối đa mỗi đơn"
              extra="Bỏ trống = không giới hạn. Nên đặt khi khách có thể ở dài ngày."
              rules={priceRules({ label: 'Mức giảm tối đa', min: 1_000, max: 100_000_000, required: false })}
            >
              <PriceInput disabled={locked} placeholder="Không giới hạn" />
            </Form.Item>
          )}
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item name="minNights" label="Áp dụng từ số đêm" rules={[{ required: true, message: 'Nhập số đêm' }]}>
              <InputNumber min={1} max={30} disabled={locked} className="w-full!" suffix="đêm" />
            </Form.Item>
            <Form.Item
              name="maxUses"
              label="Số lượt tối đa"
              extra={
                isNew
                  ? 'Mỗi đơn là một lượt, đơn huỷ không tính. Bỏ trống = không giới hạn.'
                  : `Đã dùng ${editing?.usedCount ?? 0} lượt. ${
                      !locked
                        ? 'Bỏ trống = không giới hạn.'
                        : issuedUses === undefined
                          ? 'Mã đã phát hành không giới hạn lượt, không đặt lại giới hạn được.'
                          : 'Chỉ tăng được, hoặc bỏ trống = không giới hạn.'
                    }`
              }
              rules={[
                {
                  validator: (_, value?: number | null) => {
                    if (value === undefined || value === null) return Promise.resolve()
                    if (!Number.isInteger(value) || value < 1) return Promise.reject(new Error('Nhập số nguyên từ 1'))
                    if (value > 1_000_000) return Promise.reject(new Error('Tối đa 1.000.000 lượt'))
                    return issuedUses !== undefined && value < issuedUses
                      ? Promise.reject(new Error(`Chỉ tăng được, đang là ${issuedUses} lượt`))
                      : Promise.resolve()
                  },
                },
              ]}
            >
              <InputNumber
                disabled={locked && issuedUses === undefined}
                className="w-full!"
                suffix="lượt"
                inputMode="numeric"
                placeholder="Không giới hạn"
              />
            </Form.Item>
          </div>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item
              name="stayFrom"
              label="Ở từ đêm"
              extra="Bỏ trống = không giới hạn."
              getValueProps={toPicker}
              normalize={fromPicker}
            >
              <DatePicker format="DD/MM/YYYY" disabled={locked} className="w-full" />
            </Form.Item>
            <Form.Item
              name="stayTo"
              label="Ở đến đêm"
              extra="Mọi đêm của đơn phải nằm trong khoảng này, tính cả đêm cuối."
              getValueProps={toPicker}
              normalize={fromPicker}
              dependencies={['stayFrom']}
              rules={[
                ({ getFieldValue }) => ({
                  validator: (_, value?: string) => {
                    const start = getFieldValue('stayFrom') as string | undefined
                    return !value || !start || value >= start
                      ? Promise.resolve()
                      : Promise.reject(new Error('Đêm cuối phải sau hoặc trùng đêm đầu'))
                  },
                }),
              ]}
            >
              <DatePicker format="DD/MM/YYYY" disabled={locked} className="w-full" />
            </Form.Item>
          </div>
          <Form.Item name="memberOnly" valuePropName="checked" extra="Chỉ khách đã đăng nhập tài khoản mới dùng được mã.">
            <Checkbox disabled={locked}>Chỉ dành cho thành viên</Checkbox>
          </Form.Item>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item name="startsAt" label="Ngày bắt đầu nhập mã" extra="Bỏ trống = từ lúc phát hành." getValueProps={toPicker} normalize={fromPicker}>
              <DatePicker format="DD/MM/YYYY" disabled={locked} className="w-full" />
            </Form.Item>
            <Form.Item
              name="endsAt"
              label="Ngày kết thúc nhập mã"
              extra={locked && editing?.endsAt ? 'Chỉ lùi về sau được.' : 'Khách dùng được đến hết ngày này. Bắt buộc khi phát hành.'}
              getValueProps={toPicker}
              normalize={fromPicker}
              dependencies={['startsAt']}
              rules={[
                { required: locked && Boolean(editing?.endsAt), message: 'Mã đã phát hành phải có ngày kết thúc' },
                ({ getFieldValue }) => ({
                  validator: (_, value?: string) => {
                    const start = getFieldValue('startsAt') as string | undefined
                    return !value || !start || value >= start
                      ? Promise.resolve()
                      : Promise.reject(new Error('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu'))
                  },
                }),
              ]}
            >
              <DatePicker
                format="DD/MM/YYYY"
                className="w-full"
                disabledDate={(d) => d.format(DATE_FORMAT) < ((locked && editing?.endsAt) || todayISO())}
              />
            </Form.Item>
          </div>
          {locked && (
            <Form.Item name="active" label="Cho khách dùng mã" valuePropName="checked" extra="Tắt để ngừng áp dụng ngay, bật lại bất cứ lúc nào.">
              <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
            </Form.Item>
          )}
        </Form>
      </Drawer>
    </>
  )
}
