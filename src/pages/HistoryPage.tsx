import { DeleteOutlined, UndoOutlined } from '@ant-design/icons'
import { App, Button, Card, Popconfirm, Table, Tabs, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { historyKeys, useHistory } from '@/api/queries'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import { useActionsFixed } from '@/hooks/useActionsFixed'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { HistoryItem, HistoryReason, HistoryType } from '@/types/homestay'
import { formatDate, formatDateTime } from '@/utils/stay'

/** Quyền khớp HistoryType của be_admin. */
const TABS: { type: HistoryType; label: string; view: string; manage: string; dates?: string }[] = [
  { type: 'room-type', label: 'Hạng phòng', view: 'room-type:view', manage: 'room-type:delete' },
  { type: 'price-season', label: 'Lịch giá, dịp lễ', view: 'room-type:view', manage: 'room-type:update', dates: 'Khoảng đêm' },
  { type: 'amenity', label: 'Tiện nghi', view: 'amenity:view', manage: 'amenity:delete' },
  { type: 'rate-plan', label: 'Gói giá', view: 'rate-plan:view', manage: 'rate-plan:delete' },
  { type: 'addon', label: 'Dịch vụ thêm', view: 'addon:view', manage: 'addon:delete' },
  { type: 'promotion', label: 'Mã ưu đãi', view: 'promotion:view', manage: 'promotion:delete', dates: 'Hạn nhập mã' },
]

const REASONS: Record<HistoryReason, { label: string; color: string }> = {
  deleted: { label: 'Đã xoá', color: 'red' },
  archived: { label: 'Đã cất', color: 'default' },
  expired: { label: 'Hết hạn', color: 'gold' },
}

const PAGE_SIZE = 20

function rangeText({ startDate, endDate }: HistoryItem): string {
  if (startDate && endDate) return `${formatDate(startDate)} – ${formatDate(endDate)}`
  if (endDate) return `Đến hết ${formatDate(endDate)}`
  return startDate ? `Từ ${formatDate(startDate)}` : '—'
}

function HistoryTable({ tab }: { tab: (typeof TABS)[number] }) {
  const { type, dates } = tab
  const editable = useCan()(tab.manage)
  const { modal } = App.useApp()
  const actionsFixed = useActionsFixed()
  const [page, setPage] = useState(1)
  const query = useHistory(type, page, PAGE_SIZE)
  const restore = useSaveMutation({
    mutationFn: async (item: HistoryItem) => {
      const { note } = await api.restoreHistoryItem(type, item.id)
      if (note) modal.warning({ title: `Đã khôi phục ${item.name}, còn thiếu vài phòng`, content: note, okText: 'Đã hiểu' })
    },
    invalidate: historyKeys(type),
    success: 'Đã khôi phục, đang ở trạng thái tắt. Bật lại ở trang danh mục khi cần bán.',
  })
  const purge = useSaveMutation({
    mutationFn: (item: HistoryItem) => api.purgeHistoryItem(type, item.id),
    invalidate: historyKeys(type),
    success: 'Đã xoá vĩnh viễn.',
  })

  const columns: ColumnsType<HistoryItem> = [
    {
      title: 'Mục',
      key: 'name',
      render: (_, item) => (
        <div className="max-w-sm">
          <div className="font-semibold text-ink">{item.name}</div>
          {item.code && <div className="text-xs text-muted">{item.code}</div>}
        </div>
      ),
    },
    ...(dates ? [{ title: dates, key: 'dates', render: (_: unknown, item: HistoryItem) => rangeText(item) }] : []),
    { title: 'Lý do', key: 'reason', render: (_, { reason }) => <Tag color={REASONS[reason].color}>{REASONS[reason].label}</Tag> },
    {
      title: 'Vào lịch sử',
      key: 'at',
      render: (_, item) => (
        <div>
          {formatDateTime(item.at)}
          {item.by && <div className="text-xs text-muted">{item.by}</div>}
        </div>
      ),
    },
    ...(editable
      ? ([
          {
            title: '',
            key: 'actions',
            align: 'right',
            fixed: actionsFixed,
            render: (_, item) => (
              <span className="flex items-center justify-end gap-2">
                {!item.purgeable && (
                  <span className="text-xs text-muted">{item.used ? 'Đã có đơn dùng, không xoá được' : 'Đã phát hành, không xoá được'}</span>
                )}
                {item.restorable && (
                  <Button
                    size="small"
                    icon={<UndoOutlined />}
                    aria-label={`Khôi phục ${item.name}`}
                    loading={restore.isPending && restore.variables?.id === item.id}
                    onClick={() => restore.mutate(item)}
                  >
                    Khôi phục
                  </Button>
                )}
                {item.purgeable && (
                  <Popconfirm
                    title={`Xoá vĩnh viễn ${item.name}?`}
                    description={<span className="block max-w-72">Mất hẳn cùng bảng giá của mục này, không khôi phục lại được.</span>}
                    okText="Xoá vĩnh viễn"
                    okButtonProps={{ danger: true }}
                    cancelText="Đóng"
                    onConfirm={() => purge.mutateAsync(item).catch(() => undefined)}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} aria-label={`Xoá vĩnh viễn ${item.name}`}>
                      Xoá vĩnh viễn
                    </Button>
                  </Popconfirm>
                )}
              </span>
            ),
          },
        ] satisfies ColumnsType<HistoryItem>)
      : []),
  ]

  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} />
  return (
    <Card styles={{ body: { padding: 0 } }}>
      <Table<HistoryItem>
        rowKey="id"
        columns={columns}
        dataSource={query.data?.items}
        loading={query.isFetching}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Chưa có gì trong lịch sử.' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: query.data?.total ?? 0,
          showSizeChanger: false,
          hideOnSinglePage: true,
          showTotal: (total) => `${total} mục`,
          onChange: setPage,
        }}
      />
    </Card>
  )
}

export default function HistoryPage() {
  useDocumentTitle('Lịch sử')
  const can = useCan()
  const [params, setParams] = useSearchParams()
  const tabs = TABS.filter((tab) => can(tab.view))
  const active = tabs.find((tab) => tab.type === params.get('tab')) ?? tabs[0]

  return (
    <>
      <PageHeader
        title="Lịch sử"
        subtitle="Mục đã xoá, đã cất hoặc hết hạn. Khách không thấy các mục này; đơn và hoá đơn cũ vẫn giữ nguyên."
      />
      <Tabs
        activeKey={active?.type}
        onChange={(type) => setParams({ tab: type }, { replace: true })}
        destroyOnHidden
        items={tabs.map((tab) => ({ key: tab.type, label: tab.label, children: <HistoryTable tab={tab} /> }))}
      />
    </>
  )
}
