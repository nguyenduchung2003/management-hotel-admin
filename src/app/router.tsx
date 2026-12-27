import type { ReactNode } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { AdminLayout } from '@/layouts/AdminLayout'
import { RequireAuth } from '@/layouts/RequireAuth'
import { RequirePermission } from '@/layouts/RequirePermission'
import AddonsPage from '@/pages/AddonsPage'
import AmenitiesPage from '@/pages/AmenitiesPage'
import CalendarPage from '@/pages/CalendarPage'
import CalendarSyncPage from '@/pages/CalendarSyncPage'
import CashBookPage from '@/pages/CashBookPage'
import ReportPage from '@/pages/ReportPage'
import ContentPage from '@/pages/ContentPage'
import DashboardPage from '@/pages/DashboardPage'
import HistoryPage from '@/pages/HistoryPage'
import HousekeepingPage from '@/pages/HousekeepingPage'
import InquiriesPage from '@/pages/InquiriesPage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import PaymentReconciliationPage from '@/pages/PaymentReconciliationPage'
import PriceCalendarPage from '@/pages/PriceCalendarPage'
import PriceLogsPage from '@/pages/PriceLogsPage'
import ProfilePage from '@/pages/ProfilePage'
import PromotionsPage from '@/pages/PromotionsPage'
import RatePlansPage from '@/pages/RatePlansPage'
import ReservationCreatePage from '@/pages/ReservationCreatePage'
import ReservationDetailPage from '@/pages/ReservationDetailPage'
import ReservationsPage from '@/pages/ReservationsPage'
import RoomBoardPage from '@/pages/RoomBoardPage'
import RoomTypesPage from '@/pages/RoomTypesPage'
import SettingsPage from '@/pages/SettingsPage'
import StayDeclarationPage from '@/pages/StayDeclarationPage'
import UsersPage from '@/pages/UsersPage'
import { ROUTE_PERMISSIONS } from './permissions'

/** Bọc route bằng kiểm tra quyền theo bảng ROUTE_PERMISSIONS. */
const guarded = (path: string, element: ReactNode, permissionsOf = path): RouteObject => ({
  element: <RequirePermission any={ROUTE_PERMISSIONS[permissionsOf]} />,
  children: [path === '/' ? { index: true, element } : { path, element }],
})

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          guarded('/', <DashboardPage />),
          guarded('dat-phong', <ReservationsPage />, '/dat-phong'),
          guarded('dat-phong/moi', <ReservationCreatePage />, '/dat-phong/moi'),
          guarded('dat-phong/:code', <ReservationDetailPage />, '/dat-phong'),
          guarded('lich-phong', <CalendarPage />, '/lich-phong'),
          guarded('don-phong', <HousekeepingPage />, '/don-phong'),
          guarded('dong-bo-lich', <CalendarSyncPage />, '/dong-bo-lich'),
          guarded('khai-bao-luu-tru', <StayDeclarationPage />, '/khai-bao-luu-tru'),
          guarded('so-do-phong', <RoomBoardPage />, '/so-do-phong'),
          guarded('hang-phong', <RoomTypesPage />, '/hang-phong'),
          guarded('lich-gia', <PriceCalendarPage />, '/lich-gia'),
          guarded('tien-nghi', <AmenitiesPage />, '/tien-nghi'),
          guarded('dich-vu', <AddonsPage />, '/dich-vu'),
          guarded('goi-gia', <RatePlansPage />, '/goi-gia'),
          guarded('ma-uu-dai', <PromotionsPage />, '/ma-uu-dai'),
          guarded('nhat-ky-gia', <PriceLogsPage />, '/nhat-ky-gia'),
          guarded('lich-su', <HistoryPage />, '/lich-su'),
          guarded('hop-thu', <InquiriesPage />, '/hop-thu'),
          guarded('doi-soat-thanh-toan', <PaymentReconciliationPage />, '/doi-soat-thanh-toan'),
          guarded('so-quy', <CashBookPage />, '/so-quy'),
          guarded('bao-cao', <ReportPage />, '/bao-cao'),
          guarded('noi-dung', <ContentPage />, '/noi-dung'),
          guarded('cai-dat', <SettingsPage />, '/cai-dat'),
          guarded('nguoi-dung', <UsersPage />, '/nguoi-dung'),
          { path: 'tai-khoan', element: <ProfilePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
