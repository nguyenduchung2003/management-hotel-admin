import { Badge, Button, Card, Descriptions, Drawer, Form, Input, Segmented, Select, Table, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useInquiries, useSubscribers } from '@/api/queries'
import { useLookups } from '@/api/lookups'
import { DeleteConfirm } from '@/components/DeleteConfirm'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Inquiry, InquirySource, InquiryStatus, InquiryUpdateInput, Subscriber, SubscriberQuery } from '@/types/admin'

const PAGE_SIZE = 20

const STATUS_LABELS: Record<InquiryStatus, { label: string; color?: string }> = {
  new: { label: 'Mới', color: 'gold' },
  in_progress: { label: 'Đang xử lý', color: 'blue' },
  done: { label: 'Đã xong', color: 'green' },
  spam: { label: 'Spam' },
}
const STATUSES = Object.keys(STATUS_LABELS) as InquiryStatus[]

const SOURCE_LABELS: Record<InquirySource, string> = {
  contact: 'Trang liên hệ',
  service: 'Dịch vụ',
  offer: 'Ưu đãi',
}

const formatTime = (at: string | null) => (at ? dayjs(at).format('DD/MM/YYYY HH:mm') : '—')

function InquiryDrawer({ inquiry, onClose }: { inquiry: Inquiry | null; onClose: () => void }) {
  const can = useCan()
  const [form] = Form.useForm<InquiryUpdateInput>()
  const save = useSaveMutation({
    mutationFn: (input: InquiryUpdateInput) =>
      inquiry ? api.updateInquiry(inquiry.id, input) : Promise.reject(new Error('Chưa chọn yêu cầu.')),
    invalidate: [keys.inquiries],
    success: 'Đã cập nhật yêu cầu.',
  })
  const editable = can('inquiry:update')

  return (
    <Drawer
      open={inquiry !== null}
      onClose={onClose}
      size={560}
      destroyOnHidden
      title={inquiry ? `${inquiry.code} · ${inquiry.fullName}` : ''}
      extra={
        editable && (
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
            Lưu
          </Button>
        )
      }
    >
      {inquiry && (
        <>
          <Descriptions
            column={1}
            size="small"
            className="mb-5"
            items={[
              { key: 'topic', label: 'Chủ đề', children: inquiry.topic },
              {
                key: 'source',
                label: 'Nguồn',
                children: SOURCE_LABELS[inquiry.source],
              },
              {
                key: 'phone',
                label: 'Điện thoại',
                children: inquiry.phone ? <a href={`tel:${inquiry.phone}`}>{inquiry.phone}</a> : '–',
              },
              {
                key: 'email',
                label: 'Email',
                children: inquiry.email ? <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a> : '—',
              },
              {
                key: 'date',
                label: 'Ngày mong muốn',
                children: inquiry.preferredDate ? dayjs(inquiry.preferredDate).format('DD/MM/YYYY') : '—',
              },
              {
                key: 'account',
                label: 'Tài khoản khách',
                children: inquiry.userId ? `#${inquiry.userId}` : 'Khách vãng lai',
              },
              {
                key: 'created',
                label: 'Gửi lúc',
                children: formatTime(inquiry.createdAt),
              },
              {
                key: 'handled',
                label: 'Xử lý gần nhất',
                children: inquiry.handledBy ? `${inquiry.handledBy} · ${formatTime(inquiry.handledAt)}` : 'Chưa ai xử lý',
              },
            ]}
          />
          <h2 className="mb-2 text-sm font-semibold text-ink">Nội dung</h2>
          <p className="mb-6 border border-line bg-white p-3 text-sm leading-relaxed whitespace-pre-wrap text-ink">{inquiry.message}</p>
          <Form<InquiryUpdateInput>
            form={form}
            layout="vertical"
            disabled={!editable}
            initialValues={{
              inquiryStatus: inquiry.inquiryStatus,
              adminNote: inquiry.adminNote ?? '',
            }}
            onFinish={async (values) => {
              try {
                await save.mutateAsync({
                  inquiryStatus: values.inquiryStatus,
                  adminNote: values.adminNote?.trim() ?? '',
                })
                onClose()
              } catch {
                // đã báo lỗi
              }
            }}
          >
            <Form.Item name="inquiryStatus" label="Trạng thái">
              <Select
                options={STATUSES.map((value) => ({
                  value,
                  label: STATUS_LABELS[value].label,
                }))}
              />
            </Form.Item>
            <Form.Item name="adminNote" label="Ghi chú nội bộ" extra="Khách không thấy ghi chú này. Để trống để xoá ghi chú.">
              <Input.TextArea rows={4} maxLength={2000} showCount />
            </Form.Item>
          </Form>
        </>
      )}
    </Drawer>
  )
}

function InquiriesTab() {
  const can = useCan()
  const [status, setStatus] = useState<InquiryStatus | 'all'>('new')
  const [source, setSource] = useState<InquirySource | undefined>(undefined)
  const [topic, setTopic] = useState<string | undefined>(undefined)
  const topics = useLookups('contact_topic')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<number | null>(null)
  const query = useInquiries({
    status: status === 'all' ? undefined : status,
    source,
    topic,
    keyword: keyword || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const remove = useSaveMutation({
    mutationFn: api.deleteInquiry,
    invalidate: [keys.inquiries],
    success: 'Đã xoá yêu cầu.',
  })
  const counts = query.data?.counts
  const total = counts ? STATUSES.reduce((n, s) => n + counts[s], 0) : undefined
  const opened = query.data?.items.find((i) => i.id === openId) ?? null

  const columns: ColumnsType<Inquiry> = [
    {
      title: 'Khách',
      key: 'guest',
      render: (_, i) => (
        <div>
          <div className="font-semibold text-ink">{i.fullName}</div>
          <div className="text-xs text-muted">
            {i.phone}
            {i.email && ` · ${i.email}`}
          </div>
        </div>
      ),
    },
    {
      title: 'Chủ đề',
      key: 'topic',
      render: (_, i) => (
        <div className="max-w-md">
          <div className="text-ink">{i.topic}</div>
          <div className="truncate text-xs text-muted">{i.message}</div>
        </div>
      ),
    },
    {
      title: 'Nguồn',
      dataIndex: 'source',
      key: 'source',
      responsive: ['md'],
      render: (s: InquirySource) => SOURCE_LABELS[s],
    },
    {
      title: 'Trạng thái',
      dataIndex: 'inquiryStatus',
      key: 'status',
      render: (s: InquiryStatus) => <Tag color={STATUS_LABELS[s].color}>{STATUS_LABELS[s].label}</Tag>,
    },
    {
      title: 'Gửi lúc',
      dataIndex: 'createdAt',
      key: 'createdAt',
      responsive: ['lg'],
      render: formatTime,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, i) => (
        <span className="flex justify-end gap-1">
          <Button size="small" onClick={() => setOpenId(i.id)}>
            Xem
          </Button>
          {can('inquiry:delete') && (
            <DeleteConfirm
              title={`Xoá yêu cầu ${i.code}?`}
              description="Yêu cầu bị ẩn khỏi hộp thư và không khôi phục được trên giao diện. Với yêu cầu rác, đánh dấu Spam là đủ."
              label={`Xoá yêu cầu ${i.code}`}
              onConfirm={() => remove.mutateAsync(i.id)}
            />
          )}
        </span>
      ),
    },
  ]

  const statusOption = (value: InquiryStatus | 'all', label: string, count?: number) => ({
    value,
    label: (
      <span className="flex items-center gap-1.5">
        {label}
        {count !== undefined && (
          <Badge count={count} showZero overflowCount={999} color={value === 'new' && count ? '#8F6420' : '#646A66'} />
        )}
      </span>
    ),
  })

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            aria-label="Lọc theo trạng thái"
            value={status}
            onChange={(value) => {
              setStatus(value as InquiryStatus | 'all')
              setPage(1)
            }}
            options={[statusOption('all', 'Tất cả', total), ...STATUSES.map((s) => statusOption(s, STATUS_LABELS[s].label, counts?.[s]))]}
          />
        </div>
        <Select<InquirySource>
          allowClear
          placeholder="Mọi nguồn"
          aria-label="Lọc theo nguồn"
          className="w-40"
          value={source}
          onChange={(value) => {
            setSource(value)
            setPage(1)
          }}
          options={(Object.keys(SOURCE_LABELS) as InquirySource[]).map((value) => ({
            value,
            label: SOURCE_LABELS[value],
          }))}
        />
        <Select<string>
          allowClear
          placeholder="Mọi chủ đề"
          aria-label="Lọc theo chủ đề"
          className="w-52"
          loading={topics.isPending}
          value={topic}
          onChange={(value) => {
            setTopic(value)
            setPage(1)
          }}
          options={(topics.data ?? []).map((item) => ({ value: item.code, label: item.active ? item.label : `${item.label} (đã tắt)` }))}
        />
        <Input.Search
          allowClear
          placeholder="Mã, tên, điện thoại, email, chủ đề…"
          aria-label="Tìm yêu cầu"
          className="max-w-xs"
          onSearch={(value) => {
            setKeyword(value.trim())
            setPage(1)
          }}
        />
      </div>
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <Table<Inquiry>
          rowKey="id"
          columns={columns}
          dataSource={query.data?.items}
          loading={query.isFetching}
          scroll={{ x: 'max-content' }}
          onRow={(i) => ({ onDoubleClick: () => setOpenId(i.id) })}
          rowClassName={(i) => (i.inquiryStatus === 'new' ? 'font-medium' : '')}
          locale={{
            emptyText: keyword || source || topic || status !== 'all' ? 'Không có yêu cầu nào khớp bộ lọc.' : 'Hộp thư trống.',
          }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: query.data?.total,
            hideOnSinglePage: true,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      )}
      <InquiryDrawer key={opened?.id ?? 'none'} inquiry={opened} onClose={() => setOpenId(null)} />
    </>
  )
}

function SubscribersTab() {
  const can = useCan()
  const [status, setStatus] = useState<SubscriberQuery['status']>('subscribed')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const query = useSubscribers({ status, keyword: keyword || undefined, page, pageSize: 50 })
  const remove = useSaveMutation({
    mutationFn: api.deleteSubscriber,
    invalidate: [keys.subscribers],
    success: 'Đã xoá email.',
  })

  const columns: ColumnsType<Subscriber> = [
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (email: string) => <span className="font-medium text-ink">{email}</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'subscribed',
      key: 'subscribed',
      render: (on: boolean) => (on ? <Tag color="green">Đang nhận tin</Tag> : <Tag>Đã huỷ</Tag>),
    },
    { title: 'Đăng ký lúc', dataIndex: 'createdAt', key: 'createdAt', render: formatTime },
    {
      title: 'Huỷ lúc',
      dataIndex: 'unsubscribedAt',
      key: 'unsubscribedAt',
      responsive: ['md'],
      render: formatTime,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, s) =>
        can('inquiry:delete') && (
          <DeleteConfirm
            title={`Xoá ${s.email}?`}
            description="Email bị xoá khỏi danh sách nhận tin (theo yêu cầu xoá dữ liệu của khách). Nếu khách đăng ký lại sẽ tạo bản ghi mới."
            label={`Xoá email ${s.email}`}
            onConfirm={() => remove.mutateAsync(s.id)}
          />
        ),
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            aria-label="Lọc người nhận tin"
            value={status ?? 'all'}
            onChange={(value) => {
              setStatus(value === 'all' ? undefined : (value as SubscriberQuery['status']))
              setPage(1)
            }}
            options={[
              { value: 'subscribed', label: 'Đang nhận tin' },
              { value: 'unsubscribed', label: 'Đã huỷ' },
              { value: 'all', label: 'Tất cả' },
            ]}
          />
        </div>
        <Input.Search
          allowClear
          placeholder="Tìm email…"
          aria-label="Tìm email"
          className="max-w-xs"
          onSearch={(value) => {
            setKeyword(value.trim())
            setPage(1)
          }}
        />
        {query.data && <span className="ml-auto text-sm text-muted">{query.data.activeCount} email đang nhận tin</span>}
      </div>
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <Table<Subscriber>
          rowKey="id"
          columns={columns}
          dataSource={query.data?.items}
          loading={query.isFetching}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Chưa có email nào.' }}
          pagination={{
            current: page,
            pageSize: 50,
            total: query.data?.total,
            hideOnSinglePage: true,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      )}
    </>
  )
}

export default function InquiriesPage() {
  useDocumentTitle('Hộp thư liên hệ')
  return (
    <>
      <PageHeader
        title="Hộp thư liên hệ"
        subtitle="Yêu cầu khách gửi từ website (liên hệ, dịch vụ, ưu đãi) và danh sách đăng ký nhận tin."
      />
      <Card styles={{ body: { padding: 0 } }}>
        <Tabs
          tabBarStyle={{ padding: '0 16px', marginBottom: 0 }}
          destroyOnHidden
          items={[
            { key: 'inquiries', label: 'Yêu cầu liên hệ', children: <InquiriesTab /> },
            {
              key: 'newsletter',
              label: 'Đăng ký nhận tin',
              children: <SubscribersTab />,
            },
          ]}
        />
      </Card>
    </>
  )
}
