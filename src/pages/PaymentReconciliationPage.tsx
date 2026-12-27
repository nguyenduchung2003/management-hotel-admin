import { Badge, Card, Input, Segmented, Select, Tabs } from 'antd'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useBankTransactions, usePaymentIssues } from '@/api/queries'
import { BankTransactionTable } from '@/components/BankTransactionTable'
import { PageHeader } from '@/components/PageHeader'
import { PaymentIssueTable } from '@/components/PaymentIssues'
import { QueryError } from '@/components/QueryError'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { BankTxOutcome, PaymentIssueKind, PaymentIssueResolution } from '@/types/reservation'
import { ISSUE_KIND_LABELS, TX_OUTCOME_LABELS } from '@/utils/reservationLabels'

const PAGE_SIZE = 20

function IssuesTab() {
  const [resolution, setResolution] = useState<PaymentIssueResolution | 'all'>('open')
  const [kind, setKind] = useState<PaymentIssueKind | undefined>(undefined)
  const [page, setPage] = useState(1)
  const query = usePaymentIssues({ resolution, kind, page, pageSize: PAGE_SIZE })
  const counts = query.data?.counts

  const option = (value: PaymentIssueResolution | 'all', label: string, count?: number) => ({
    value,
    label: (
      <span className="flex items-center gap-1.5">
        {label}
        {count !== undefined && (
          <Badge count={count} showZero overflowCount={999} color={value === 'open' && count ? '#8F6420' : '#646A66'} />
        )}
      </span>
    ),
  })

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <Segmented
          aria-label="Lọc theo trạng thái xử lý"
          value={resolution}
          onChange={(value) => {
            setResolution(value as PaymentIssueResolution | 'all')
            setPage(1)
          }}
          options={[
            option('open', 'Chưa xử lý', counts?.open),
            option('resolved', 'Đã xử lý', counts?.resolved),
            option('all', 'Tất cả', counts ? counts.open + counts.resolved : undefined),
          ]}
        />
        <Select<PaymentIssueKind>
          allowClear
          placeholder="Mọi loại việc"
          aria-label="Lọc theo loại việc"
          className="w-52"
          value={kind}
          onChange={(value) => {
            setKind(value)
            setPage(1)
          }}
          options={(Object.keys(ISSUE_KIND_LABELS) as PaymentIssueKind[]).map((value) => ({
            value,
            label: ISSUE_KIND_LABELS[value].label,
          }))}
        />
      </div>
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <PaymentIssueTable
          issues={query.data?.items}
          loading={query.isFetching}
          emptyText={
            kind || resolution !== 'open'
              ? 'Không có việc nào khớp bộ lọc.'
              : 'Không còn việc nào cần xử lý. Tiền về đều đã khớp đơn.'
          }
          pagination={{ current: page, pageSize: PAGE_SIZE, total: query.data?.total, onChange: setPage }}
        />
      )}
    </>
  )
}

function TransactionsTab() {
  const [outcome, setOutcome] = useState<BankTxOutcome | undefined>(undefined)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const query = useBankTransactions({ outcome, keyword: keyword || undefined, page, pageSize: PAGE_SIZE })

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <Select<BankTxOutcome>
          allowClear
          placeholder="Mọi kết quả"
          aria-label="Lọc theo kết quả"
          className="w-44"
          value={outcome}
          onChange={(value) => {
            setOutcome(value)
            setPage(1)
          }}
          options={(Object.keys(TX_OUTCOME_LABELS) as BankTxOutcome[]).map((value) => ({
            value,
            label: TX_OUTCOME_LABELS[value].label,
          }))}
        />
        <div className="w-full max-w-xs">
          <Input.Search
            allowClear
            placeholder="Mã GD ngân hàng, nội dung chuyển khoản…"
            aria-label="Tìm giao dịch"
            onSearch={(value) => {
              setKeyword(value.trim())
              setPage(1)
            }}
          />
        </div>
      </div>
      {query.isError ? (
        <div className="px-4 pb-4">
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <BankTransactionTable
          transactions={query.data?.items}
          loading={query.isFetching}
          emptyText={outcome || keyword ? 'Không có giao dịch nào khớp bộ lọc.' : 'Chưa có giao dịch ngân hàng nào báo về.'}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: query.data?.total, onChange: setPage }}
        />
      )}
    </>
  )
}

const TABS = ['viec-can-xu-ly', 'giao-dich'] as const

export default function PaymentReconciliationPage() {
  useDocumentTitle('Đối soát thanh toán')
  // Tab nằm trên URL để gửi link / quay lại đúng tab
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t === params.get('tab')) ?? TABS[0]

  return (
    <>
      <PageHeader
        title="Đối soát thanh toán"
        subtitle="Chuyển khoản VietQR qua payOS: các khoản cần hoàn/trả lại khách và mọi giao dịch ngân hàng báo về."
      />
      <Card styles={{ body: { padding: 0 } }}>
        <Tabs
          activeKey={tab}
          onChange={(key) => setParams(key === TABS[0] ? {} : { tab: key }, { replace: true })}
          tabBarStyle={{ padding: '0 16px', marginBottom: 0 }}
          destroyOnHidden
          items={[
            { key: TABS[0], label: 'Việc cần xử lý', children: <IssuesTab /> },
            { key: TABS[1], label: 'Giao dịch ngân hàng', children: <TransactionsTab /> },
          ]}
        />
      </Card>
    </>
  )
}
