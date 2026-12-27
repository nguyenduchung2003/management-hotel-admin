import { App, Button, Card, Descriptions, Form, Input, Tag } from 'antd'
import { useMutation } from '@tanstack/react-query'
import dayjs from 'dayjs'
import * as api from '@/api/admin'
import { useAppDispatch } from '@/app/hooks'
import { sessionStarted, userUpdated } from '@/app/slices/authSlice'
import { PageHeader } from '@/components/PageHeader'
import { useCurrentUser } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { ChangePasswordInput, UpdateProfileInput } from '@/types/admin'

type PasswordForm = ChangePasswordInput & { confirm: string }

export default function ProfilePage() {
  useDocumentTitle('Tài khoản của tôi')
  const { message } = App.useApp()
  const dispatch = useAppDispatch()
  const user = useCurrentUser()
  const [profileForm] = Form.useForm<UpdateProfileInput>()
  const [passwordForm] = Form.useForm<PasswordForm>()

  const saveProfile = useMutation({
    mutationFn: api.updateMyProfile,
    onSuccess: (next) => {
      dispatch(userUpdated(next))
      void message.success('Đã lưu hồ sơ.')
    },
    onError: (error: Error) => void message.error(error.message),
  })
  const changePassword = useMutation({
    mutationFn: api.changeMyPassword,
    onSuccess: (session) => {
      // Máy chủ thu hồi mọi phiên cũ và cấp cặp token mới cho phiên này.
      dispatch(sessionStarted(session))
      passwordForm.resetFields()
      void message.success('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.')
    },
  })

  if (!user) return null
  // Lỗi máy chủ là một câu; gắn vào đúng ô theo nội dung để báo lỗi cạnh trường.
  const passwordError = changePassword.isError ? changePassword.error.message : null
  const errorOnCurrent = passwordError !== null && passwordError.includes('hiện tại') && !passwordError.includes('khác')
  const fieldError = (onCurrent: boolean) =>
    passwordError !== null && errorOnCurrent === onCurrent ? { validateStatus: 'error' as const, help: passwordError } : {}

  return (
    <>
      <PageHeader title="Tài khoản của tôi" subtitle={`Đăng nhập bằng ${user.username}`} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Hồ sơ">
          <Descriptions
            column={1}
            size="small"
            className="mb-5"
            items={[
              { key: 'username', label: 'Tên đăng nhập', children: user.username },
              {
                key: 'roles',
                label: 'Role',
                children: (
                  <span className="flex flex-wrap gap-1">
                    {user.roles.map((code) => (
                      <Tag key={code}>{code}</Tag>
                    ))}
                  </span>
                ),
              },
              { key: 'perms', label: 'Số quyền', children: user.permissions.length },
              {
                key: 'last',
                label: 'Đăng nhập gần nhất',
                children: user.lastLoginAt ? dayjs(user.lastLoginAt).format('DD/MM/YYYY HH:mm') : '—',
              },
            ]}
          />
          <Form<UpdateProfileInput>
            form={profileForm}
            layout="vertical"
            requiredMark="optional"
            initialValues={{
              fullName: user.fullName,
              email: user.email ?? '',
              phone: user.phone ?? '',
            }}
            onFinish={(values) =>
              saveProfile.mutate({
                fullName: values.fullName.trim(),
                email: values.email?.trim() || undefined,
                phone: values.phone?.trim() || undefined,
              })
            }
          >
            <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, whitespace: true, message: 'Nhập họ tên' }]}>
              <Input maxLength={100} autoComplete="name" />
            </Form.Item>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Form.Item name="email" label="Email" rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
                <Input maxLength={254} type="email" autoComplete="email" />
              </Form.Item>
              <Form.Item
                name="phone"
                label="Số điện thoại"
                rules={[
                  {
                    pattern: /^[0-9+ .()-]{8,20}$/,
                    message: 'Số điện thoại không hợp lệ',
                  },
                ]}
              >
                <Input maxLength={20} inputMode="tel" autoComplete="tel" />
              </Form.Item>
            </div>
            <Button type="primary" htmlType="submit" loading={saveProfile.isPending}>
              Lưu hồ sơ
            </Button>
          </Form>
        </Card>

        <Card title="Đổi mật khẩu">
          <Form<PasswordForm>
            form={passwordForm}
            layout="vertical"
            onValuesChange={() => changePassword.isError && changePassword.reset()}
            onFinish={(values) =>
              changePassword.mutate({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
              })
            }
          >
            {/* Tên đăng nhập ẩn giúp trình quản lý mật khẩu lưu đúng tài khoản. */}
            <input type="text" name="username" value={user.username} autoComplete="username" readOnly hidden />
            <Form.Item
              name="currentPassword"
              label="Mật khẩu hiện tại"
              rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}
              {...fieldError(true)}
            >
              <Input.Password maxLength={128} autoComplete="current-password" />
            </Form.Item>
            <Form.Item
              name="newPassword"
              label="Mật khẩu mới"
              extra="8–72 ký tự. Đổi xong, các thiết bị khác bị đăng xuất."
              {...fieldError(false)}
              rules={[
                { required: true, message: 'Nhập mật khẩu mới' },
                { min: 8, max: 72, message: 'Mật khẩu 8–72 ký tự' },
              ]}
            >
              <Input.Password maxLength={72} autoComplete="new-password" />
            </Form.Item>
            <Form.Item
              name="confirm"
              label="Nhập lại mật khẩu mới"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: 'Nhập lại mật khẩu mới' },
                ({ getFieldValue }) => ({
                  validator: (_, value) =>
                    !value || value === getFieldValue('newPassword')
                      ? Promise.resolve()
                      : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
                }),
              ]}
            >
              <Input.Password maxLength={72} autoComplete="new-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={changePassword.isPending}>
              Đổi mật khẩu
            </Button>
          </Form>
        </Card>
      </div>
    </>
  )
}
