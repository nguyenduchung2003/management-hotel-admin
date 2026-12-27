import { EditOutlined } from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Card, Descriptions, Input, Result, Skeleton, Tabs, Tag, Timeline } from 'antd'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { markReservationSeen } from '@/api/admin'
import { useReservationActions } from '@/api/mutations'
import { keys, usePayments, useReservation } from '@/api/queries'
import { useSourceLabel } from '@/api/lookups'
import { ApiError } from '@/api/client'
import { CopyConfirmationButton } from '@/components/desk/CopyConfirmationButton'
import { ChangeStayModal } from '@/components/ChangeStayModal'
import { EditGuestModal } from '@/components/EditGuestModal'
import { FolioCard } from '@/components/FolioCard'
import { StayGuestsCard } from '@/components/guests/StayGuestsCard'
import { InvoicesCard } from '@/components/InvoicesCard'
import { OnlinePaymentsCard } from '@/components/OnlinePaymentsCard'
import { PageHeader } from '@/components/PageHeader'
import { PaymentLedgerCard } from '@/components/PaymentLedgerCard'
import { QueryError } from '@/components/QueryError'
import { QuoteSummary } from '@/components/QuoteSummary'
import { RebookButton } from '@/components/RebookButton'
import { ReservationActions } from '@/components/ReservationActions'
import { ReservationGroupCard } from '@/components/ReservationGroupCard'
import { PaymentTag, StatusTag } from '@/components/Tags'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Reservation, ReservationAction } from '@/types/reservation'
import { useCan } from '@/hooks/useCan'
import { canEditFolio, earlyNights, isAwaitingTransfer, isFreeCancel, overdueNights } from '@/utils/reservationRules'
import { ACTION_LABELS, PAYMENT_METHOD_LABELS } from '@/utils/reservationLabels'
import { formatVND } from '@/utils/money'
import { formatDate, formatDateTime, formatStayDate, guestLabel } from '@/utils/stay'

const TIMELINE_COLOR: Record<ReservationAction, string> = {
  created: 'blue',
  updated: 'gray',
  payment_confirmed: 'green',
  checked_in: 'green',
  checked_out: 'gray',
  cancelled: 'red',
  no_show: 'red',
  room_moved: 'blue',
  payment_recorded: 'green',
  refund_recorded: 'purple',
  payment_reversed: 'orange',
  invoice_issued: 'blue',
  invoice_voided: 'red',
  payment_received: 'green',
  hold_extended: 'blue',
  hold_expired: 'red',
  reinstated: 'green',
  check_in_undone: 'orange',
  no_show_undone: 'orange',
}

/** Tách riêng để `key` đặt lại ô nhập mỗi khi dữ liệu máy chủ đổi (sau khi lưu). */
function InternalNote({ reservation }: { reservation: Reservation }) {
  const actions = useReservationActions()
  const saved = reservation.internalNote ?? ''
  const [value, setValue] = useState(saved)

  return (
    <Card title="Ghi chú nội bộ" extra={<span className="text-xs text-muted">Khách không nhìn thấy</span>}>
      <Input.TextArea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={3}
        maxLength={1000}
        showCount
        placeholder="Ví dụ: Khách VIP, ưu tiên phòng yên tĩnh…"
      />
      <div className="mt-3 flex justify-end">
        <Button
          type="primary"
          disabled={value.trim() === saved}
          loading={actions.update.isPending}
          onClick={() =>
            actions.update.mutate({ code: reservation.code, input: { internalNote: value.trim() } })
          }
        >
          Lưu ghi chú
        </Button>
      </div>
    </Card>
  )
}

/** Mở đơn website lần đầu → tắt cờ “Mới” cho cả ca (huy hiệu menu, danh sách). */
function useMarkSeen(r: Reservation) {
  const queryClient = useQueryClient()
  const isNew = r.source === 'website' && r.seen === false
  const { code } = r
  useEffect(() => {
    if (!isNew) return
    markReservationSeen(code)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: keys.stats })
        void queryClient.invalidateQueries({ queryKey: ['reservations', 'list'] })
      })
      .catch(() => undefined) // chỉ là cờ nhắc việc, lần mở sau thử lại
  }, [code, isNew, queryClient])
}

type Tab = 'luu-tru' | 'tien' | 'hoa-don' | 'lich-su'
const TABS: readonly Tab[] = ['luu-tru', 'tien', 'hoa-don', 'lich-su']

/** Dòng tóm tắt ở đầu trang: đủ để trả lời khách qua điện thoại mà không phải mở thẻ nào. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="m-0 text-sm break-words text-ink">{children}</dd>
    </div>
  )
}

function Detail({ reservation: r }: { reservation: Reservation }) {
  const [editOpen, setEditOpen] = useState(false)
  const freeWindow = isFreeCancel(r)
  const can = useCan()
  const sourceLabel = useSourceLabel()
  useMarkSeen(r)
  const canViewMoney = can('invoice:view')
  const ledger = usePayments(canViewMoney ? r.code : '').data
  // Đơn đã đóng không còn khoản phải thu → không hiện “còn Y”
  const closed = r.status === 'cancelled' || r.status === 'no_show'
  const paymentTag = <PaymentTag status={r.paymentStatus} net={closed ? undefined : ledger?.net} total={ledger?.total} deposit={r.depositAmount} />
  // ?tra-som=1 / ?gia-han=1: tới từ nút trả phòng ở Sơ đồ phòng, Tổng quan → mở sẵn "Đổi ngày trả"
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [stay, setStay] = useState(() => {
    const wanted = (params.has('tra-som') && earlyNights(r) > 0) || (params.has('gia-han') && overdueNights(r) > 0)
    const auto = wanted && canEditFolio(r) && can('reservation:update')
    return { open: auto, key: auto ? 1 : 0, leaving: auto }
  })
  const openStay = (leaving: boolean) => setStay((prev) => ({ open: true, key: prev.key + 1, leaving }))
  const closeStay = () => {
    setStay((prev) => ({ ...prev, open: false }))
    if (params.has('tra-som') || params.has('gia-han')) {
      setParams(
        (prev) => {
          prev.delete('tra-som')
          prev.delete('gia-han')
          return prev
        },
        { replace: true },
      )
    }
  }
  // ?muc=…: thẻ đang mở, để tải lại hoặc gửi link vẫn đúng chỗ. "Lưu trú" luôn mount vì chứa nút đổi hạng của ?doi-hang=1
  const wantedTab = TABS.find((key) => key === params.get('muc'))
  const tab: Tab = !wantedTab || (wantedTab === 'hoa-don' && !canViewMoney) ? 'luu-tru' : wantedTab
  const openTab = (key: string) =>
    setParams(
      (prev) => {
        if (key === 'luu-tru') prev.delete('muc')
        else prev.set('muc', key)
        return prev
      },
      { replace: true, state: location.state },
    )
  const justCreated = (location.state as { created?: boolean } | null)?.created === true

  return (
    <>
      <PageHeader
        backTo="/dat-phong"
        backLabel="Về danh sách đặt phòng"
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {r.code}
            <span className="flex items-center">
              <StatusTag status={r.status} />
              {paymentTag}
            </span>
          </span>
        }
        subtitle={`Tạo lúc ${formatDateTime(r.createdAt)} · Nguồn: ${sourceLabel(r)}`}
        extra={
          <>
            {!justCreated && <CopyConfirmationButton reservation={r} />}
            <ReservationActions reservation={r} onLeave={() => openStay(true)} />
          </>
        }
      />

      {justCreated && (
        <Alert
          type="success"
          showIcon
          className="mb-4"
          title={r.status === 'checked_in' ? `Đã tạo đơn và nhận phòng ${r.roomNumber ?? ''}.` : 'Đã tạo đơn.'}
          description="Chép tin xác nhận rồi dán vào Zalo để gửi khách."
          action={<CopyConfirmationButton reservation={r} primary />}
        />
      )}

      {r.status === 'pending_payment' && r.holdExpiresAt && !isAwaitingTransfer(r) && (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          title={`Giữ phòng đến ${formatDateTime(r.holdExpiresAt)}.`}
          description="Tới giờ đó chưa thu tiền thì hệ thống tự huỷ đơn và nhả phòng. Thu đủ hoặc đặt cọc thì đơn được xác nhận."
        />
      )}

      <Card className="mb-4" styles={{ body: { padding: '16px 20px' } }}>
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
          <Fact label="Khách">
            <span className="font-semibold">{r.guest.fullName}</span>
            {r.guest.phone && (
              <a href={`tel:${r.guest.phone}`} className="block">
                {r.guest.phone}
              </a>
            )}
          </Fact>
          <Fact label="Phòng">
            <span className="font-semibold">{r.roomNumber ? `Phòng ${r.roomNumber}` : r.roomName}</span>
            <span className="block text-muted">{r.roomNumber ? r.roomName : guestLabel(r.adults, r.children)}</span>
          </Fact>
          <Fact label={`Kỳ ở (${r.nights} đêm)`}>
            <span className="block whitespace-nowrap lining-nums tabular-nums">{formatStayDate(r.checkIn)}</span>
            <span className="block whitespace-nowrap lining-nums tabular-nums">đến {formatStayDate(r.checkOut)}</span>
          </Fact>
          <Fact label="Tiền">
            <span className="font-semibold lining-nums tabular-nums">{formatVND(r.quote.total)}</span>
            {ledger && (
              <span className="block text-muted lining-nums tabular-nums">
                {!closed && ledger.balanceDue > 0 ? `Còn thu ${formatVND(ledger.balanceDue)}` : `Đã thu ${formatVND(ledger.net)}`}
              </span>
            )}
          </Fact>
        </dl>
        {r.internalNote && (
          <p className="mt-3 mb-0 border-t border-line pt-3 text-sm break-words whitespace-pre-line text-body">
            <span className="text-muted">Ghi chú nội bộ: </span>
            {r.internalNote}
          </p>
        )}
      </Card>

      {r.groupCode && (
        <div className="mb-4">
          <ReservationGroupCard reservation={r} />
        </div>
      )}

      <Tabs
        activeKey={tab}
        onChange={openTab}
        items={[
          {
            key: 'luu-tru',
            label: 'Lưu trú & khách',
            forceRender: true,
            children: (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="flex min-w-0 flex-col gap-4">
                  <Card title="Lưu trú" extra={<RebookButton reservation={r} />}>
                    <Descriptions
                      size="small"
                      bordered
                      column={{ xs: 1, md: 2 }}
                      items={[
                        { key: 'room', label: 'Hạng phòng', children: r.roomName },
                        {
                          key: 'unit',
                          label: 'Số phòng',
                          children: r.roomNumber ? (
                            <span className="font-serif text-base font-semibold">{r.roomNumber}</span>
                          ) : r.status === 'confirmed' || r.status === 'pending_payment' ? (
                            <span className="text-muted">Gán khi nhận phòng</span>
                          ) : (
                            '—'
                          ),
                        },
                        {
                          key: 'plan',
                          label: 'Gói giá',
                          children: r.ratePlanName,
                        },
                        {
                          key: 'breakfast',
                          label: 'Bữa sáng',
                          children: r.includesBreakfast === null ? '—' : r.includesBreakfast ? 'Gồm bữa sáng' : 'Không gồm bữa sáng',
                        },
                        {
                          key: 'in',
                          label: 'Nhận phòng',
                          children: (
                            <>
                              {formatStayDate(r.checkIn)}
                              {r.checkedInAt && <div className="text-xs text-muted">Thực tế: {formatDateTime(r.checkedInAt)}</div>}
                            </>
                          ),
                        },
                        {
                          key: 'out',
                          label: 'Trả phòng',
                          children: (
                            <>
                              {formatStayDate(r.checkOut)}
                              {r.checkedOutAt && <div className="text-xs text-muted">Thực tế: {formatDateTime(r.checkedOutAt)}</div>}
                            </>
                          ),
                        },
                        { key: 'nights', label: 'Số đêm', children: r.nights },
                        { key: 'guests', label: 'Số khách', span: 'filled', children: guestLabel(r.adults, r.children) },
                        {
                          key: 'amenities',
                          label: 'Phụ thu tiện nghi',
                          span: { xs: 1, md: 2 },
                          children: r.amenities.length
                            ? r.amenities.map((a) => `${a.name} (${formatVND(a.amount)})`).join(', ')
                            : 'Không',
                        },
                        {
                          key: 'promo',
                          label: 'Mã ưu đãi',
                          children: r.promoCode ? (
                            <>
                              <Tag color="gold">{r.promoCode}</Tag>
                              {r.promoMaxDiscount !== undefined && (
                                <div className="text-xs text-muted">Giảm tối đa {formatVND(r.promoMaxDiscount)}</div>
                              )}
                            </>
                          ) : (
                            '—'
                          ),
                        },
                        {
                          key: 'cancel-until',
                          label: 'Huỷ miễn phí đến',
                          children: r.freeCancelUntil ? (
                            <>
                              {formatDate(r.freeCancelUntil)}{' '}
                              {r.status !== 'cancelled' && (
                                <Tag color={freeWindow ? 'green' : 'default'}>{freeWindow ? 'Còn hạn' : 'Hết hạn'}</Tag>
                              )}
                            </>
                          ) : (
                            'Không hoàn huỷ'
                          ),
                        },
                        ...(r.cancelReason
                          ? [{ key: 'reason', label: 'Lý do huỷ', span: { xs: 1, md: 2 }, children: r.cancelReason }]
                          : []),
                      ]}
                    />
                  </Card>

                  <Card
                    title="Khách hàng"
                    extra={
                      <Button size="small" icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
                        Sửa
                      </Button>
                    }
                  >
                    <Descriptions
                      size="small"
                      bordered
                      column={{ xs: 1, md: 2 }}
                      items={[
                        {
                          key: 'name',
                          label: 'Họ và tên',
                          children: r.guest.phone ? `${r.guest.title === 'mr' ? 'Ông' : 'Bà'} ${r.guest.fullName}` : r.guest.fullName,
                        },
                        { key: 'country', label: 'Quốc gia', children: r.guest.country },
                        {
                          key: 'email',
                          label: 'Email',
                          children: r.guest.email ? <a href={`mailto:${r.guest.email}`}>{r.guest.email}</a> : '—',
                        },
                        {
                          key: 'phone',
                          label: 'Điện thoại',
                          children: r.guest.phone ? <a href={`tel:${r.guest.phone}`}>{r.guest.phone}</a> : '–',
                        },
                        {
                          key: 'arrival',
                          label: 'Giờ đến dự kiến',
                          span: { xs: 1, md: 2 },
                          children: r.guest.arrivalTime,
                        },
                        {
                          key: 'request',
                          label: 'Yêu cầu đặc biệt',
                          span: { xs: 1, md: 2 },
                          children: r.guest.specialRequest || '—',
                        },
                      ]}
                    />
                  </Card>

                  <StayGuestsCard reservation={r} />
                </div>
                <div className="flex flex-col gap-4">
                  <Card styles={{ body: { padding: 0 } }}>
                    {r.roomImage ? (
                      <img src={r.roomImage} alt={r.roomName} className="block h-44 w-full rounded-t-lg bg-forest object-cover" />
                    ) : (
                      <div aria-hidden="true" className="h-44 w-full rounded-t-lg bg-forest" />
                    )}
                    <div className="p-4">
                      <div className="font-semibold text-ink">{r.roomName}</div>
                      <div className="text-xs text-muted">{r.ratePlanName}</div>
                    </div>
                  </Card>

                  <InternalNote key={r.updatedAt} reservation={r} />
                </div>
              </div>
            ),
          },
          {
            key: 'tien',
            label: 'Tiền & dịch vụ',
            children: (
              // min-w-0: bảng rộng (scroll x) cuộn trong thẻ thay vì đẩy trang ra ngoài màn hình
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="flex min-w-0 flex-col gap-4">
                  <FolioCard reservation={r} onChangeStay={() => openStay(false)} />
                  <PaymentLedgerCard reservation={r} />
                  <OnlinePaymentsCard reservation={r} />
                </div>
                <div className="min-w-0">
                  <Card title="Thanh toán">
                    <Descriptions
                      size="small"
                      column={1}
                      className="mb-4"
                      items={[
                        { key: 'method', label: 'Phương thức', children: PAYMENT_METHOD_LABELS[r.paymentMethod] },
                        { key: 'status', label: 'Trạng thái', children: paymentTag },
                        ...(r.ota
                          ? [
                              { key: 'ota', label: `Mã ${sourceLabel(r)}`, children: <span className="break-all">{r.ota.reference}</span> },
                              { key: 'commission', label: 'Hoa hồng OTA', children: r.ota.commission ? formatVND(r.ota.commission) : '—' },
                            ]
                          : []),
                        ...(r.depositAmount === undefined
                          ? []
                          : [
                              {
                                key: 'deposit',
                                label: 'Đặt cọc online',
                                span: { xs: 1, md: 2 },
                                children: `Khách chọn đặt cọc ${formatVND(r.depositAmount)}, phần còn lại thu tại homestay`,
                              },
                            ]),
                      ]}
                    />
                    <QuoteSummary quote={r.quote} />
                    <p className="mt-2 mb-0 text-xs text-muted">
                      Giá đã chốt lúc đặt; đêm gia hạn, dịch vụ thêm sau, hạng hoặc đêm đổi sang chốt lúc thêm / đổi. Đổi giá danh mục không làm đổi đơn này.
                    </p>
                  </Card>
                </div>
              </div>
            ),
          },
          ...(canViewMoney ? [{ key: 'hoa-don', label: 'Hoá đơn', children: <InvoicesCard reservation={r} /> }] : []),
          {
            key: 'lich-su',
            label: 'Lịch sử',
            children: (
              <Card title="Lịch sử thao tác">
                <Timeline
                  items={[...r.history].reverse().map((event) => ({
                    key: `${event.at}-${event.action}`,
                    color: TIMELINE_COLOR[event.action],
                    content: (
                      <div>
                        <div className="font-medium text-ink">{ACTION_LABELS[event.action] ?? event.action}</div>
                        <div className="text-xs text-muted">
                          {event.actor} · {formatDateTime(event.at)}
                        </div>
                        {event.note && <div className="mt-1 text-sm text-body">{event.note}</div>}
                      </div>
                    ),
                  }))}
                />
              </Card>
            ),
          },
        ]}
      />

      {stay.key > 0 && (
        <ChangeStayModal key={stay.key} reservation={r} open={stay.open} leaving={stay.leaving} onClose={closeStay} />
      )}
      <EditGuestModal reservation={r} open={editOpen} onClose={() => setEditOpen(false)} />
    </>
  )
}

export default function ReservationDetailPage() {
  const { code = '' } = useParams()
  const query = useReservation(code)
  useDocumentTitle(code)

  if (query.isPending) {
    return (
      <>
        <PageHeader title={code} backTo="/dat-phong" />
        <Skeleton active paragraph={{ rows: 10 }} />
      </>
    )
  }

  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <Result
          status="404"
          title="Không tìm thấy đặt phòng"
          subTitle={`Mã ${code} không tồn tại.`}
          extra={
            <Link to="/dat-phong">
              <Button type="primary">Về danh sách đặt phòng</Button>
            </Link>
          }
        />
      )
    }
    return (
      <>
        <PageHeader title={code} backTo="/dat-phong" />
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </>
    )
  }

  return <Detail key={query.data.code} reservation={query.data} />
}
