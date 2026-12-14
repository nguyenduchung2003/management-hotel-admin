import {
  AppstoreOutlined,
  CalendarOutlined,
  DashboardOutlined,
  GiftOutlined,
  HomeOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PictureOutlined,
  PlusOutlined,
  ProfileOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import { Avatar, Button, Dropdown, Input, Layout, Menu, type MenuProps } from 'antd'
import { useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useRoomBoard, useSettings } from '@/api/queries'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { loggedOut } from '@/app/slices/authSlice'
import { quickSearch } from '@/app/slices/reservationFiltersSlice'
import { setSiderCollapsed } from '@/app/slices/uiSlice'
import { Monogram } from '@/components/Monogram'

const { Sider, Header, Content } = Layout

/** Số khách đến hôm nay chưa nhận phòng — hàng đợi cần xử lý ở sơ đồ phòng. */
function ArrivalsBadge() {
  const board = useRoomBoard()
  const count = board.data?.arrivals.length ?? 0
  if (!count) return null
  return (
    <span className="ml-auto rounded-[3px] bg-gold-tint-strong px-1.5 text-xs leading-5 font-semibold text-[#6E4C17]">
      {count}
    </span>
  )
}

const label = (to: string, text: string, extra?: ReactNode) => (
  <Link to={to} className="flex! items-center gap-2">
    <span>{text}</span>
    {extra}
  </Link>
)

const MENU: MenuProps['items'] = [
  {
    type: 'group',
    key: 'ops',
    label: 'Vận hành',
    children: [
      { key: '/', icon: <DashboardOutlined />, label: label('/', 'Tổng quan') },
      { key: '/so-do-phong', icon: <AppstoreOutlined />, label: label('/so-do-phong', 'Sơ đồ phòng', <ArrivalsBadge />) },
      { key: '/dat-phong', icon: <ProfileOutlined />, label: label('/dat-phong', 'Đặt phòng') },
      { key: '/lich-phong', icon: <CalendarOutlined />, label: label('/lich-phong', 'Lịch phòng') },
    ],
  },
  {
    type: 'group',
    key: 'catalog',
    label: 'Danh mục',
    children: [
      { key: '/hang-phong', icon: <HomeOutlined />, label: label('/hang-phong', 'Hạng phòng') },
      { key: '/ma-uu-dai', icon: <GiftOutlined />, label: label('/ma-uu-dai', 'Mã ưu đãi') },
    ],
  },
  {
    type: 'group',
    key: 'site',
    label: 'Website',
    children: [
      { key: '/noi-dung', icon: <PictureOutlined />, label: label('/noi-dung', 'Nội dung & hình ảnh') },
      { key: '/cai-dat', icon: <SettingOutlined />, label: label('/cai-dat', 'Cài đặt homestay') },
    ],
  },
]

const SECTIONS = ['/so-do-phong', '/dat-phong', '/lich-phong', '/hang-phong', '/ma-uu-dai', '/noi-dung', '/cai-dat']

function selectedKey(pathname: string): string {
  return SECTIONS.find((key) => pathname.startsWith(key)) ?? '/'
}

export function AdminLayout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  const collapsed = useAppSelector((state) => state.ui.siderCollapsed)
  const staff = useAppSelector((state) => state.auth.staff)
  const settings = useSettings()
  // `broken` = màn hình hẹp (< lg): thanh bên chuyển thành ngăn kéo phủ lên nội dung.
  const [broken, setBroken] = useState(false)
  const name = settings.data?.name ?? 'Tên Homestay'

  const toggle = () => dispatch(setSiderCollapsed(!collapsed))

  function handleLogout() {
    dispatch(loggedOut())
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  function handleQuickSearch(value: string) {
    dispatch(quickSearch(value.trim()))
    navigate('/dat-phong')
  }

  return (
    <Layout className="min-h-screen">
      {broken && !collapsed && (
        <div
          className="fixed inset-0 z-99 bg-black/45"
          onClick={() => dispatch(setSiderCollapsed(true))}
          aria-hidden="true"
        />
      )}
      <Sider
        width={232}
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
            ? { position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 100, overflow: 'auto' }
            : { position: 'sticky', top: 0, height: '100vh', overflow: 'auto' }
        }
      >
        <Link to="/" className="flex h-14 items-center gap-3 border-b border-line px-4" aria-label={`${name} — Tổng quan`}>
          <Monogram size={32} />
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
          items={MENU}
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
          <div className="hidden max-w-sm flex-1 md:block">
            <Input.Search
              allowClear
              placeholder="Mã đặt phòng, tên khách, số điện thoại…"
              aria-label="Tìm đặt phòng"
              onSearch={handleQuickSearch}
            />
          </div>
          {settings.data && (
            <span className="hidden text-sm text-muted xl:inline">
              Nhận phòng từ <b className="font-semibold text-ink">{settings.data.checkInTime}</b> · Trả phòng trước{' '}
              <b className="font-semibold text-ink">{settings.data.checkOutTime}</b>
            </span>
          )}
          <div className="ml-auto flex items-center gap-3">
            <Link to="/dat-phong/moi">
              <Button type="primary" icon={<PlusOutlined />}>
                <span className="hidden sm:inline">Tạo đặt phòng</span>
              </Button>
            </Link>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: [
                  { key: 'settings', icon: <SettingOutlined />, label: <Link to="/cai-dat">Cài đặt homestay</Link> },
                  { type: 'divider' },
                  { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', onClick: handleLogout },
                ],
              }}
            >
              <button
                type="button"
                className="flex cursor-pointer items-center gap-2 rounded-[3px] border-0 bg-transparent p-1"
                aria-label={`Tài khoản ${staff?.name ?? ''}`}
              >
                <Avatar size={30} style={{ backgroundColor: '#E3ECE8', color: '#0F332C', fontWeight: 600 }}>
                  {staff?.name.charAt(0) ?? 'Q'}
                </Avatar>
                <span className="hidden text-sm font-medium text-ink lg:inline">{staff?.name}</span>
              </button>
            </Dropdown>
          </div>
        </Header>
        <Content className="p-4 md:px-7 md:py-6">
          <div className="mx-auto max-w-360">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}
