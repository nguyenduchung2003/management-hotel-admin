import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Alert, Button, Form, Input } from 'antd'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { fetchPublicHero, login } from '@/api/admin'
import { ApiError } from '@/api/client'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { landingPath } from '@/app/permissions'
import { sessionStarted } from '@/app/slices/authSlice'
import { Monogram } from '@/components/Monogram'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { rememberedHomestayName } from '@/utils/homestayName'

interface LoginValues {
  username: string
  password: string
}

export default function LoginPage() {
  useDocumentTitle('Đăng nhập')
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const token = useAppSelector((state) => state.auth.token)
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const user = useAppSelector((state) => state.auth.user)
  const homestayName = rememberedHomestayName() ?? 'Homestay'
  const [capsLock, setCapsLock] = useState(false)
  // Ảnh nền = banner đang chạy trên site khách; lỗi mạng thì giữ nền xanh rêu.
  const hero = useQuery({ queryKey: ['public-hero'], queryFn: fetchPublicHero, retry: false, staleTime: Infinity })

  const mutation = useMutation({
    mutationFn: (values: LoginValues) => login(values.username.trim(), values.password),
    onSuccess: (result) => {
      dispatch(sessionStarted(result))
      navigate(landingPath(from, result.user.permissions), { replace: true })
    },
  })

  /** Máy chủ khoá tạm vì nhập sai nhiều lần; thông báo đã có số phút còn lại. */
  const locked = mutation.error instanceof ApiError && mutation.error.status === 429

  if (token) return <Navigate to={landingPath(from, user?.permissions ?? [])} replace />

  return (
    <div className="grid min-h-screen bg-forest lg:grid-cols-[1fr_480px]">
      <div className="relative hidden overflow-hidden lg:block">
        {hero.data?.image && <img src={hero.data.image} alt="" className="absolute inset-0 size-full object-cover" />}
        {/* Lớp phủ trung tính để chữ trắng đọc được trên mọi ảnh */}
        <div className="absolute inset-0 bg-black/55" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white xl:p-16">
          <div className="flex items-center gap-3">
            <Monogram size={44} light />
            <span className="flex flex-col leading-tight">
              <span className="font-serif text-xl font-bold tracking-wide uppercase">{homestayName}</span>
              <span className="text-xs text-[#E9C98F]">Quản trị lễ tân</span>
            </span>
          </div>
          <div className="max-w-xl">
            <h2 className="font-serif text-5xl leading-[1.05] font-semibold tracking-[-0.02em] text-white xl:text-6xl">
              Mọi phòng, một quầy lễ tân
            </h2>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-white/85">
              Sơ đồ phòng, khách đến – đi trong ngày, giờ nhận và trả phòng, cùng toàn bộ hình ảnh và ưu đãi trên website — quản lý ở một
              nơi.
            </p>
          </div>
          <p className="m-0 text-sm text-white/70">
            {hero.data?.title ? `Banner đang chạy trên website: “${hero.data.title}”` : 'Cổng quản trị nội bộ'}
          </p>
        </div>
      </div>

      <main className="flex items-center justify-center bg-canvas px-6 py-12 lg:px-14">
        <div className="w-full max-w-[360px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <Monogram size={40} />
            <span className="font-serif text-lg font-bold text-forest uppercase">{homestayName}</span>
          </div>
          <h1 className="page-title m-0 text-[32px] leading-tight text-ink">Đăng nhập quản trị</h1>
          <p className="mt-2 mb-8 text-[15px] text-muted">Dành cho lễ tân và quản lý homestay.</p>

          {mutation.isError && (
            <Alert
              type={locked ? 'warning' : 'error'}
              showIcon
              title={mutation.error.message}
              description={locked ? 'Cần vào ngay thì nhờ quản trị viên mở khoá ở trang Người dùng & phân quyền.' : undefined}
              className="mb-5"
              role="alert"
            />
          )}

          <Form<LoginValues>
            layout="vertical"
            requiredMark={false}
            disabled={mutation.isPending}
            initialValues={{ username: 'admin' }}
            onFinish={(values) => mutation.mutate(values)}
          >
            <Form.Item
              name="username"
              label="Tên đăng nhập"
              rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên đăng nhập' }]}
            >
              <Input prefix={<UserOutlined className="text-muted" />} size="large" autoComplete="username" />
            </Form.Item>
            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
              extra={capsLock ? <span className="text-warning">Đang bật Caps Lock</span> : undefined}
            >
              <Input.Password
                prefix={<LockOutlined className="text-muted" />}
                size="large"
                autoComplete="current-password"
                autoFocus
                onKeyUp={(event) => setCapsLock(event.getModifierState('CapsLock'))}
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={mutation.isPending} className="mt-2 h-12! text-[15px]!">
              Đăng nhập
            </Button>
          </Form>
        </div>
      </main>
    </div>
  )
}
