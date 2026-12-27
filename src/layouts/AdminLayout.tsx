import {
  AppstoreOutlined,
  CalendarOutlined,
  CheckSquareOutlined,
  AuditOutlined,
  BarChartOutlined,
  BookOutlined,
  DashboardOutlined,
  GiftOutlined,
  HistoryOutlined,
  HomeOutlined,
  IdcardOutlined,
  InboxOutlined,
  LogoutOutlined,
  MailOutlined,
  ShoppingOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PictureOutlined,
  PlusOutlined,
  ProfileOutlined,
  ScheduleOutlined,
  SearchOutlined,
  SettingOutlined,
  StarOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Avatar, Button, Dropdown, Input, Layout, Menu, type MenuProps } from 'antd'
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { fetchMe, logout } from '@/api/admin'
import { useSyncAttention } from '@/api/calendarSync'
import { useHomestayInfo, useNewInquiryCount, useOpenPaymentIssueCount, useRoomBoard, useStats } from '@/api/queries'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { ROUTE_PERMISSIONS } from '@/app/permissions'
import { loggedOut, userUpdated } from '@/app/slices/authSlice'
import { quickSearch, resetFilters, setFilters } from '@/app/slices/reservationFiltersSlice'
import { setSiderCollapsed } from '@/app/slices/uiSlice'
import { ConflictBanner } from '@/components/calendarSync/ConflictBanner'
import { Monogram } from '@/components/Monogram'
import { useCan } from '@/hooks/useCan'
import { rememberHomestay, rememberedHomestayName } from '@/utils/homestayName'

const { Sider, Header, Content } = Layout

/** Số việc đang chờ ở một mục menu; 0 thì ẩn. `hint` đọc cho trình đọc màn hình, nói rõ con số là gì. */
function CountBadge({ count, hint }: { count: number | undefined; hint: string }) {
  if (!count) return null
  return (
    <span className="ml-auto shrink-0 rounded-[3px] bg-gold-tint-strong px-1.5 text-xs leading-5 font-semibold text-[#6E4C17]">
      {count}
      <span className="sr-only"> {hint}</span>
    </span>
  )
}

/** Số khách đến hôm nay chưa nhận phòng — hàng đợi cần xử lý ở sơ đồ phòng. */
function ArrivalsBadge() {
  const board = useRoomBoard()
  return <CountBadge count={board.data?.arrivals.length} hint="khách chưa nhận phòng" />
}

/** Việc tiền đang mở (hoàn tiền, chuyển thừa, tiền về muộn…) — cần kế toán/lễ tân xử lý. */
function PaymentIssuesBadge() {
  return <CountBadge count={useOpenPaymentIssueCount().data} hint="việc chưa xử lý" />
}

function NewOrdersCount() {
  return <CountBadge count={useStats().data?.newWebOrders} hint="đơn mới từ website chưa xem" />
}

/** Đơn website chưa ai xem. Số lấy từ thống kê tổng quan nên cần quyền dashboard:view. */
function NewOrdersBadge() {
  return useCan()('dashboard:view') ? <NewOrdersCount /> : null
}

/** Thư liên hệ chưa ai xử lý. */
function InquiriesBadge() {
  return <CountBadge count={useNewInquiryCount().data} hint="thư mới chưa xử lý" />
}

/** Trùng phòng, kênh bỏ lịch, kênh lỗi lâu. */
function CalendarSyncBadge() {
  const data = useSyncAttention().data
  return <CountBadge count={data && data.conflicts + data.gone + data.failing} hint="việc đồng bộ lịch cần xử lý" />
}

/** Báo khi có thêm đơn website so với lần làm mới trước (không báo lúc vừa mở trang). */
function NewOrderNotifier({ onOpen }: { onOpen: () => void }) {
  const { notification } = App.useApp()
  const count = useStats().data?.newWebOrders
  const previous = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (count === undefined) return
    const added = previous.current === undefined ? 0 : count - previous.current
    previous.current = count
    if (added <= 0) return
    const key = 'new-web-orders'
    notification.info({
      key,
      role: 'status',
      title: `Có ${added} đơn mới từ website`,
      duration: 10,
      actions: (
        <Button
          type="primary"
          size="small"
          onClick={() => {
            notification.destroy(key)
            onOpen()
          }}
        >
          Xem đơn mới
        </Button>
      ),
    })
  }, [count, notification, onOpen])

  return null
}

const label = (to: string, text: string, extra?: ReactNode) => (
  <Link to={to} className="flex! items-center gap-2">
    <span className="min-w-0 truncate">{text}</span>
    {extra}
  </Link>
)

type MenuItem = { key: string; icon: ReactNode; label: ReactNode }

const MENU_GROUPS: { key: string; label: string; items: MenuItem[] }[] = [
  {
    key: 'ops',
    label: 'Vận hành',
    items: [
      { key: '/', icon: <DashboardOutlined />, label: label('/', 'Tổng quan') },
      {
        key: '/so-do-phong',
        icon: <AppstoreOutlined />,
        label: label('/so-do-phong', 'Sơ đồ phòng', <ArrivalsBadge />),
      },
      {
        key: '/dat-phong',
        icon: <ProfileOutlined />,
        label: label('/dat-phong', 'Đặt phòng', <NewOrdersBadge />),
      },
      {
        key: '/lich-phong',
        icon: <CalendarOutlined />,
        label: label('/lich-phong', 'Lịch phòng'),
      },
      {
        key: '/don-phong',
        icon: <CheckSquareOutlined />,
        label: label('/don-phong', 'Dọn phòng'),
      },
      {
        key: '/dong-bo-lich',
        icon: <SyncOutlined />,
        label: label('/dong-bo-lich', 'Đồng bộ lịch', <CalendarSyncBadge />),
      },
      {
        key: '/khai-bao-luu-tru',
        icon: <IdcardOutlined />,
        label: label('/khai-bao-luu-tru', 'Khai báo lưu trú'),
      },
      {
        key: '/doi-soat-thanh-toan',
        icon: <AuditOutlined />,
        label: label('/doi-soat-thanh-toan', 'Đối soát thanh toán', <PaymentIssuesBadge />),
      },
      {
        key: '/so-quy',
        icon: <BookOutlined />,
        label: label('/so-quy', 'Sổ quỹ'),
      },
      {
        key: '/bao-cao',
        icon: <BarChartOutlined />,
        label: label('/bao-cao', 'Báo cáo'),
      },
      {
        key: '/hop-thu',
        icon: <MailOutlined />,
        label: label('/hop-thu', 'Hộp thư liên hệ', <InquiriesBadge />),
      },
    ],
  },
  {
    key: 'catalog',
    label: 'Danh mục',
    items: [
      {
        key: '/hang-phong',
        icon: <HomeOutlined />,
        label: label('/hang-phong', 'Hạng phòng'),
      },
      { key: '/lich-gia', icon: <ScheduleOutlined />, label: label('/lich-gia', 'Lịch giá') },
      { key: '/tien-nghi', icon: <StarOutlined />, label: label('/tien-nghi', 'Tiện nghi') },
      { key: '/goi-gia', icon: <TagsOutlined />, label: label('/goi-gia', 'Gói giá') },
      {
        key: '/dich-vu',
        icon: <ShoppingOutlined />,
        label: label('/dich-vu', 'Dịch vụ thêm'),
      },
      { key: '/ma-uu-dai', icon: <GiftOutlined />, label: label('/ma-uu-dai', 'Mã ưu đãi') },
      {
        key: '/nhat-ky-gia',
        icon: <HistoryOutlined />,
        label: label('/nhat-ky-gia', 'Nhật ký giá'),
      },
      { key: '/lich-su', icon: <InboxOutlined />, label: label('/lich-su', 'Lịch sử') },
    ],
  },
  {
    key: 'site',
    label: 'Website',
    items: [
      {
        key: '/noi-dung',
        icon: <PictureOutlined />,
        label: label('/noi-dung', 'Nội dung & hình ảnh'),
      },
      {
        key: '/cai-dat',
        icon: <SettingOutlined />,
        label: label('/cai-dat', 'Cài đặt homestay'),
      },
    ],
  },
  {
    key: 'system',
    label: 'Hệ thống',
    items: [
      {
        key: '/nguoi-dung',
        icon: <TeamOutlined />,
        label: label('/nguoi-dung', 'Người dùng & quyền'),
      },
    ],
  },
]

const SECTIONS = MENU_GROUPS.flatMap((group) => group.items.map((item) => item.key))
  .filter((key) => key !== '/')
  .concat('/tai-khoan')

function selectedKey(pathname: string): string {
  return SECTIONS.find((key) => pathname.startsWith(key)) ?? '/'
}

export function AdminLayout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  const collapsed = useAppSelector((state) => state.ui.siderCollapsed)
  const user = useAppSelector((state) => state.auth.user)
  const refreshToken = useAppSelector((state) => state.auth.refreshToken)
  const can = useCan()
  const settings = useHomestayInfo()
  // Làm mới quyền/tên khi vào lại trang (quản trị viên có thể vừa đổi role của mình).
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, staleTime: 60_000 })
  useEffect(() => {
    if (me.data) dispatch(userUpdated(me.data))
  }, [me.data, dispatch])
  const menu: MenuProps['items'] = MENU_GROUPS.map((group) => ({
    type: 'group' as const,
    key: group.key,
    label: group.label,
    children: group.items.filter((item) => can(...(ROUTE_PERMISSIONS[item.key] ?? []))),
  })).filter((group) => group.children.length > 0)
  // `broken` = màn hình hẹp (< lg): thanh bên chuyển thành ngăn kéo phủ lên nội dung.
  const [broken, setBroken] = useState(false)
  // Màn hình hẹp không đủ chỗ cho ô tìm trên thanh trên cùng: mở thành một dòng ngay bên dưới
  const [searchOpen, setSearchOpen] = useState(false)
  const name = settings.data?.name ?? rememberedHomestayName() ?? 'Homestay'
  useEffect(() => {
    if (settings.data?.name) rememberHomestay(settings.data.name, settings.data.logoUrl)
  }, [settings.data?.name, settings.data?.logoUrl])

  /** Bấm thường thì đi trong app; Ctrl/Cmd + bấm vẫn mở tab mới. */
  function openCreate(event: MouseEvent<HTMLElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    void navigate('/dat-phong/moi')
  }

  const toggle = () => dispatch(setSiderCollapsed(!collapsed))

  function handleLogout() {
    // Thu hồi refresh token ở máy chủ; không chờ — mất mạng vẫn đăng xuất được ở trình duyệt.
    if (refreshToken) void logout(refreshToken).catch(() => undefined)
    dispatch(loggedOut())
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  function handleQuickSearch(value: string) {
    dispatch(quickSearch(value.trim()))
    setSearchOpen(false)
    navigate('/dat-phong')
  }

  const openNewOrders = useCallback(() => {
    dispatch(resetFilters())
    dispatch(setFilters({ unseen: true }))
    navigate('/dat-phong')
  }, [dispatch, navigate])

  return (
    <Layout className="min-h-screen">
      {can('dashboard:view') && can('reservation:view') && <NewOrderNotifier onOpen={openNewOrders} />}
      {broken && !collapsed && (
        <div className="fixed inset-0 z-99 bg-black/45" onClick={() => dispatch(setSiderCollapsed(true))} aria-hidden="true" />
      )}
      <Sider
        width={248}
        collapsedWidth={broken ? 0 : 64}
        breakpoint="lg"
        onBreakpoint={(isBroken) => {
          setBroken(isBroken)
          dispatch(setSiderCollapsed(isBroken))
        }}
        collapsible
        trigger={null}
        collapsed={collapsed}
        className="border-r border-line"
        style={
          broken
            ? {
                position: 'fixed',
                top: 0,
                bottom: 0,
                left: 0,
                zIndex: 100,
                overflow: 'auto',
              }
            : { position: 'sticky', top: 0, height: '100vh', overflow: 'auto' }
        }
      >
        <Link to="/" className="flex h-14 items-center gap-3 border-b border-line px-4" aria-label={`${name} — Tổng quan`}>
          <Monogram size={32} name={name} logoUrl={settings.data?.logoUrl} />
          {!collapsed && (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-serif text-[15px] font-bold text-forest">{name}</span>
              <span className="text-xs text-muted">Quản trị lễ tân</span>
            </span>
          )}
        </Link>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey(pathname)]}
          items={menu}
          onClick={() => broken && dispatch(setSiderCollapsed(true))}
          className="border-0! bg-transparent! px-2 pt-2"
        />
      </Sider>

      <Layout>
        <Header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line px-4! md:px-6!">
          <Button
            type="text"
            onClick={toggle}
            aria-label={collapsed ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          />
          {/* Thẻ bọc: class `hidden/md:block` đặt trực tiếp lên Input.Search sẽ phá layout nhóm input + nút */}
          {can('reservation:view') && (
            <div className="hidden max-w-sm flex-1 md:block">
              <Input.Search
                allowClear
                placeholder="Tên khách, SĐT, số phòng, mã đơn"
                aria-label="Tìm đặt phòng"
                onSearch={handleQuickSearch}
              />
            </div>
          )}
          {settings.data && (
            <span className="hidden text-sm text-muted xl:inline">
              Nhận phòng từ <b className="font-semibold text-ink">{settings.data.checkInTime}</b> · Trả phòng trước{' '}
              <b className="font-semibold text-ink">{settings.data.checkOutTime}</b>
            </span>
          )}
          <div className="ml-auto flex items-center gap-3">
            {can('reservation:view') && (
              <Button
                type="text"
                icon={<SearchOutlined />}
                className="md:hidden!"
                aria-label={searchOpen ? 'Đóng ô tìm đặt phòng' : 'Tìm đặt phòng'}
                aria-expanded={searchOpen}
                aria-controls="quick-search-mobile"
                onClick={() => setSearchOpen((open) => !open)}
              />
            )}
            {can('reservation:create') && (
              <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} href="/dat-phong/moi" aria-label="Tạo đặt phòng" onClick={openCreate}>
                <span className="hidden sm:inline">Tạo đặt phòng</span>
              </Button>
            )}
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: [
                  {
                    key: 'profile',
                    icon: <UserOutlined />,
                    label: <Link to="/tai-khoan">Tài khoản của tôi</Link>,
                  },
                  ...(can('settings:view')
                    ? [
                        {
                          key: 'settings',
                          icon: <SettingOutlined />,
                          label: <Link to="/cai-dat">Cài đặt homestay</Link>,
                        },
                      ]
                    : []),
                  { type: 'divider' },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Đăng xuất',
                    onClick: handleLogout,
                  },
                ],
              }}
            >
              <button
                type="button"
                className="flex cursor-pointer items-center gap-2 rounded-[3px] border-0 bg-transparent p-1"
                aria-label={`Tài khoản ${user?.fullName ?? ''}`}
              >
                <Avatar
                  size={30}
                  style={{
                    backgroundColor: '#E3ECE8',
                    color: '#0F332C',
                    fontWeight: 600,
                  }}
                >
                  {user?.fullName.charAt(0) ?? 'Q'}
                </Avatar>
                <span className="hidden text-sm font-medium text-ink lg:inline">{user?.fullName}</span>
              </button>
            </Dropdown>
          </div>
        </Header>
        {searchOpen && (
          <div
            id="quick-search-mobile"
            className="sticky top-14 z-10 border-b border-line bg-white px-4 py-3 md:hidden"
            onKeyDown={(event) => event.key === 'Escape' && setSearchOpen(false)}
          >
            <Input.Search
              autoFocus
              allowClear
              size="large"
              enterKeyHint="search"
              placeholder="Tên khách, SĐT, số phòng, mã đơn"
              aria-label="Tìm đặt phòng"
              onSearch={(value, _event, info) => info?.source !== 'clear' && handleQuickSearch(value)}
            />
          </div>
        )}
        <Content className="p-4 md:px-7 md:py-6">
          <div className="mx-auto max-w-360">
            {can('channel:view') && <ConflictBanner />}
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}
