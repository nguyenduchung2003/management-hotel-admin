import { createBrowserRouter } from 'react-router'
import { AdminLayout } from '@/layouts/AdminLayout'
import { RequireAuth } from '@/layouts/RequireAuth'
import CalendarPage from '@/pages/CalendarPage'
import ContentPage from '@/pages/ContentPage'
import DashboardPage from '@/pages/DashboardPage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import PromotionsPage from '@/pages/PromotionsPage'
import ReservationCreatePage from '@/pages/ReservationCreatePage'
import ReservationDetailPage from '@/pages/ReservationDetailPage'
import ReservationsPage from '@/pages/ReservationsPage'
import RoomBoardPage from '@/pages/RoomBoardPage'
import RoomTypesPage from '@/pages/RoomTypesPage'
import SettingsPage from '@/pages/SettingsPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'dat-phong', element: <ReservationsPage /> },
          { path: 'dat-phong/moi', element: <ReservationCreatePage /> },
          { path: 'dat-phong/:code', element: <ReservationDetailPage /> },
          { path: 'lich-phong', element: <CalendarPage /> },
          { path: 'so-do-phong', element: <RoomBoardPage /> },
          { path: 'hang-phong', element: <RoomTypesPage /> },
          { path: 'ma-uu-dai', element: <PromotionsPage /> },
          { path: 'noi-dung', element: <ContentPage /> },
          { path: 'cai-dat', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
