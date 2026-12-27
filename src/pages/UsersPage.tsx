import { EditOutlined, KeyOutlined, LockOutlined, PlusOutlined, UnlockOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Checkbox, Form, Input, Modal, Popconfirm, Select, Table, Tabs, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useState, type ReactElement } from 'react'
import * as api from '@/api/admin'
import { clearLoginLock, loginLocksKey, useLoginLocks } from '@/api/loginLocks'
import { useSaveMutation } from '@/api/mutations'
import { keys, usePermissions, useRoles, useUsers } from '@/api/queries'
import { DeleteConfirm } from '@/components/DeleteConfirm'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useCan, useCurrentUser } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { AdminUser, CreateUserInput, Permission, Role, RoleInput } from '@/types/admin'

const ADMIN_ROLE = 'ADMIN'
/** ADMIN luôn đủ quyền, CUSTOMER không có quyền quản trị — máy chủ khoá danh sách quyền của hai role này. */
const LOCKED_ROLES = [ADMIN_ROLE, 'CUSTOMER']
const PASSWORD_RULES = [
  { required: true, message: 'Nhập mật khẩu' },
  { min: 8, max: 72, message: 'Mật khẩu 8–72 ký tự' },
]
const isAdmin = (user: AdminUser) => user.roles.includes(ADMIN_ROLE)

// ---------------------------------------------------------------- Người dùng

type UserForm = CreateUserInput

function UserModal({ user, roles, open, onClose }: { user: AdminUser | null; roles: Role[]; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<UserForm>()
  const can = useCan()
  const save = useSaveMutation({
    mutationFn: (values: UserForm) => {
      const common = {
        fullName: values.fullName.trim(),
        email: values.email?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        roles: values.roles,
      }
      return user
        ? api.updateUser(user.id, common)
        : api.createUser({
            ...common,
            username: values.username.trim(),
            password: values.password,
          })
    },
    invalidate: [keys.users],
    success: user ? 'Đã lưu người dùng.' : 'Đã tạo người dùng.',
  })
  // Không có role:manage thì chỉ gán được role có quyền mà chính mình cũng có (máy chủ trả 403 nếu vượt).
  const grantable = (role: Role) => can('role:manage') || (role.code !== ADMIN_ROLE && role.permissions.every((code) => can(code)))
  const roleOptions = roles
    .filter((role) => role.status === 'active')
    .map((role) => ({
      value: role.code,
      label: `${role.name} (${role.code})`,
      disabled: !grantable(role),
    }))

  return (
    <Modal
      open={open}
      title={user ? `Sửa người dùng · ${user.username}` : 'Thêm người dùng'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<UserForm>
        form={form}
        layout="vertical"
        requiredMark="optional"
        initialValues={user ? { ...user, email: user.email ?? '', phone: user.phone ?? '' } : { roles: ['STAFF'] }}
        onFinish={async (values) => {
          try {
            await save.mutateAsync(values)
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="username"
            label="Tên đăng nhập"
            extra={user ? 'Không đổi được tên đăng nhập.' : undefined}
            rules={[
              {
                required: true,
                pattern: /^[A-Za-z0-9._-]{3,60}$/,
                message: '3–60 ký tự: chữ không dấu, số, . _ -',
              },
            ]}
          >
            <Input maxLength={60} disabled={Boolean(user)} autoComplete="off" autoFocus={!user} />
          </Form.Item>
          <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, whitespace: true, message: 'Nhập họ tên' }]}>
            <Input maxLength={100} autoFocus={Boolean(user)} />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
            <Input maxLength={254} type="email" />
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
            <Input maxLength={20} inputMode="tel" />
          </Form.Item>
        </div>
        {!user && (
          <Form.Item
            name="password"
            label="Mật khẩu ban đầu"
            rules={PASSWORD_RULES}
            extra="Gửi riêng cho người dùng; họ nên đổi sau lần đăng nhập đầu."
          >
            <Input.Password maxLength={72} autoComplete="new-password" />
          </Form.Item>
        )}
        <Form.Item name="roles" label="Role" rules={[{ required: true, type: 'array', min: 1, message: 'Chọn ít nhất một role' }]}>
          <Select mode="multiple" options={roleOptions} />
        </Form.Item>
      </Form>
    </Modal>
  )
}

function ResetPasswordModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [form] = Form.useForm<{ newPassword: string }>()
  const reset = useSaveMutation({
    mutationFn: (newPassword: string) => (user ? api.resetUserPassword(user.id, newPassword) : Promise.resolve()),
    invalidate: [keys.users],
    success: 'Đã đặt lại mật khẩu. Mọi phiên đăng nhập của người dùng đã bị đăng xuất.',
  })
  return (
    <Modal
      open={user !== null}
      title={`Đặt lại mật khẩu · ${user?.username ?? ''}`}
      okText="Đặt lại"
      cancelText="Đóng"
      confirmLoading={reset.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (values) => {
          try {
            await reset.mutateAsync(values.newPassword)
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <Form.Item name="newPassword" label="Mật khẩu mới" rules={PASSWORD_RULES} extra="Người dùng bị đăng xuất khỏi mọi thiết bị.">
          <Input.Password maxLength={72} autoComplete="new-password" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  )
}

function UsersTab() {
  const can = useCan()
  const me = useCurrentUser()
  const users = useUsers()
  const roles = useRoles()
  const [editing, setEditing] = useState<AdminUser | null | undefined>(undefined)
  const [resetting, setResetting] = useState<AdminUser | null>(null)
  const lock = useSaveMutation({
    mutationFn: api.lockUser,
    invalidate: [keys.users],
    success: 'Đã khoá tài khoản và đăng xuất mọi phiên.',
  })
  const unlock = useSaveMutation({
    mutationFn: api.unlockUser,
    invalidate: [keys.users],
    success: 'Đã mở khoá tài khoản.',
  })
  const locks = useLoginLocks()
  const clearLock = useSaveMutation({
    mutationFn: clearLoginLock,
    invalidate: [loginLocksKey],
    success: 'Đã mở khoá. Người dùng đăng nhập lại được ngay.',
  })
  const remove = useSaveMutation({
    mutationFn: api.deleteUser,
    invalidate: [keys.users],
    success: 'Đã xoá người dùng.',
  })
  const roleName = (code: string) => roles.data?.find((r) => r.code === code)?.name ?? code

  /** Lý do không thao tác được (null = được). Máy chủ vẫn kiểm tra lại. */
  const blocked = (user: AdminUser): string | null => {
    if (can('role:manage')) return null
    if (isAdmin(user)) return 'Cần quyền quản lý role để thao tác trên tài khoản quản trị viên.'
    return user.permissions.every((code) => can(code))
      ? null
      : 'Tài khoản này có quyền mà bạn không có. Hãy nhờ quản trị viên.'
  }

  const columns: ColumnsType<AdminUser> = [
    {
      title: 'Người dùng',
      key: 'name',
      render: (_, user) => (
        <div>
          <div className="font-semibold text-ink">
            {user.fullName} {user.id === me?.id && <Tag className="ml-1">Bạn</Tag>}
          </div>
          <div className="text-xs text-muted">
            {user.username}
            {user.email && ` · ${user.email}`}
            {user.phone && ` · ${user.phone}`}
          </div>
        </div>
      ),
    },
    {
      title: 'Role',
      key: 'roles',
      filters: roles.data?.map((r) => ({ text: r.name, value: r.code })),
      onFilter: (value, user) => user.roles.includes(String(value)),
      render: (_, user) => (
        <span className="flex flex-wrap gap-1">
          {user.roles.map((code) => (
            <Tag key={code} color={code === ADMIN_ROLE ? 'gold' : undefined}>
              {roleName(code)}
            </Tag>
          ))}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      filters: [
        { text: 'Đang hoạt động', value: 'active' },
        { text: 'Đã khoá', value: 'inactive' },
      ],
      onFilter: (value, user) => user.status === value,
      render: (status: AdminUser['status'], user) => {
        const lock = locks.data?.find((item) => item.userId === user.id)
        const reason = blocked(user)
        return (
          <div className="flex flex-col items-start gap-1">
            {status === 'active' ? <Tag color="green">Đang hoạt động</Tag> : <Tag color="red">Đã khoá</Tag>}
            {lock && (
              <>
                <span className="text-xs text-gold-ink">
                  Nhập sai nhiều lần, tạm khoá đến {dayjs(lock.lockedUntil).format('HH:mm')}
                  {lock.everywhere ? ' với mọi máy lạ' : ' ở máy đã nhập sai'}
                </span>
                {can('user:update') && (
                  <Tooltip title={reason}>
                    <Button
                      size="small"
                      disabled={Boolean(reason) || clearLock.isPending}
                      loading={clearLock.isPending && clearLock.variables === user.id}
                      aria-label={`Cho ${user.username} đăng nhập lại ngay`}
                      onClick={() => clearLock.mutate(user.id)}
                    >
                      Mở khoá ngay
                    </Button>
                  </Tooltip>
                )}
              </>
            )}
          </div>
        )
      },
    },
    {
      title: 'Đăng nhập gần nhất',
      dataIndex: 'lastLoginAt',
      key: 'lastLoginAt',
      responsive: ['lg'],
      render: (at: string | null) => (at ? dayjs(at).format('DD/MM/YYYY HH:mm') : <span className="text-muted">Chưa đăng nhập</span>),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, user) => {
        const reason = blocked(user)
        const self = user.id === me?.id
        const wrap = (node: ReactElement, why: string | null) => (why ? <Tooltip title={why}>{node}</Tooltip> : node)
        return (
          <span className="flex justify-end gap-1">
            {can('user:update') && (
              <>
                {wrap(
                  <Button size="small" icon={<EditOutlined />} disabled={Boolean(reason)} onClick={() => setEditing(user)}>
                    Sửa
                  </Button>,
                  reason,
                )}
                {wrap(
                  <Button
                    size="small"
                    type="text"
                    icon={<KeyOutlined />}
                    aria-label={`Đặt lại mật khẩu ${user.username}`}
                    disabled={Boolean(reason)}
                    onClick={() => setResetting(user)}
                  />,
                  reason ?? 'Đặt lại mật khẩu',
                )}
                {user.status === 'active'
                  ? wrap(
                      <Popconfirm
                        title={`Khoá tài khoản ${user.username}?`}
                        description="Người dùng bị đăng xuất khỏi mọi thiết bị và không đăng nhập được cho đến khi mở khoá."
                        okText="Khoá"
                        okButtonProps={{ danger: true }}
                        cancelText="Đóng"
                        disabled={Boolean(reason) || self}
                        onConfirm={() => lock.mutateAsync(user.id).catch(() => undefined)}
                      >
                        <Button
                          size="small"
                          type="text"
                          icon={<LockOutlined />}
                          aria-label={`Khoá ${user.username}`}
                          disabled={Boolean(reason) || self}
                        />
                      </Popconfirm>,
                      self ? 'Không thể tự khoá tài khoản của mình.' : (reason ?? 'Khoá tài khoản'),
                    )
                  : wrap(
                      <Button
                        size="small"
                        type="text"
                        icon={<UnlockOutlined />}
                        aria-label={`Mở khoá ${user.username}`}
                        disabled={Boolean(reason)}
                        loading={unlock.isPending && unlock.variables === user.id}
                        onClick={() => unlock.mutate(user.id)}
                      />,
                      reason ?? 'Mở khoá',
                    )}
              </>
            )}
            {can('user:delete') &&
              wrap(
                <span>
                  <DeleteConfirm
                    title={`Xoá người dùng ${user.username}?`}
                    description="Tài khoản bị vô hiệu hoá vĩnh viễn và đăng xuất mọi phiên. Đơn đặt phòng và nhật ký cũ vẫn giữ tên người xử lý. Muốn tạm ngừng thì khoá."
                    label={`Xoá người dùng ${user.username}`}
                    disabled={Boolean(reason) || self}
                    onConfirm={() => remove.mutateAsync(user.id)}
                  />
                </span>,
                self ? 'Không thể tự xoá tài khoản của mình.' : reason,
              )}
          </span>
        )
      },
    },
  ]

  return (
    <>
      <div className="flex justify-end px-4 pt-4">
        {can('user:create') && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)} disabled={!roles.data}>
            Thêm người dùng
          </Button>
        )}
      </div>
      {users.isError ? (
        <div className="p-4">
          <QueryError error={users.error} onRetry={() => users.refetch()} />
        </div>
      ) : (
        <Table<AdminUser>
          rowKey="id"
          columns={columns}
          dataSource={users.data}
          loading={users.isPending}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Chưa có người dùng nào.' }}
        />
      )}
      <UserModal
        key={editing?.id ?? 'new'}
        user={editing ?? null}
        roles={roles.data ?? []}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
      />
      <ResetPasswordModal key={resetting?.id ?? 'none'} user={resetting} onClose={() => setResetting(null)} />
    </>
  )
}

// ---------------------------------------------------------------- Role & quyền

function groupByModule(permissions: Permission[]): [string, Permission[]][] {
  const groups = new Map<string, Permission[]>()
  for (const p of permissions) groups.set(p.module, [...(groups.get(p.module) ?? []), p])
  return [...groups.entries()]
}

function RoleModal({ role, open, onClose }: { role: Role | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<RoleInput>()
  const permissions = usePermissions(open)
  const locked = role ? LOCKED_ROLES.includes(role.code) : false
  const save = useSaveMutation({
    mutationFn: (input: RoleInput) => (role ? api.updateRole(role.id, input) : api.createRole(input)),
    invalidate: [keys.roles, keys.users],
    success: role ? 'Đã lưu role.' : 'Đã tạo role.',
  })

  return (
    <Modal
      open={open}
      width={760}
      title={role ? `Sửa role · ${role.name}` : 'Thêm role'}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={save.isPending}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<RoleInput>
        form={form}
        layout="vertical"
        requiredMark="optional"
        initialValues={role ? { ...role, description: role.description ?? '' } : { permissions: [] }}
        onFinish={async (values) => {
          try {
            await save.mutateAsync({
              ...(role ? {} : { code: values.code?.trim() }),
              name: values.name.trim(),
              description: values.description?.trim() || undefined,
              permissions: values.permissions,
            })
            onClose()
          } catch {
            // đã báo lỗi
          }
        }}
      >
        <div className="grid gap-x-4 sm:grid-cols-[200px_1fr]">
          <Form.Item
            name="code"
            label="Mã role"
            normalize={(v: string) => v.toUpperCase()}
            rules={[
              {
                required: true,
                pattern: /^[A-Z][A-Z0-9_]{1,29}$/,
                message: '2–30 ký tự IN HOA, số, gạch dưới',
              },
            ]}
          >
            <Input maxLength={30} disabled={Boolean(role)} placeholder="KE_TOAN" />
          </Form.Item>
          <Form.Item name="name" label="Tên role" rules={[{ required: true, whitespace: true, message: 'Nhập tên role' }]}>
            <Input maxLength={100} />
          </Form.Item>
        </div>
        <Form.Item name="description" label="Mô tả">
          <Input maxLength={255} />
        </Form.Item>
        {locked && (
          <Alert
            className="mb-4!"
            type="info"
            showIcon
            title={role?.code === ADMIN_ROLE ? 'Quản trị viên luôn có toàn bộ quyền.' : 'Role khách hàng không có quyền quản trị.'}
            description="Không sửa được danh sách quyền của role này; chỉ đổi được tên và mô tả."
          />
        )}
        {permissions.isError ? (
          <QueryError error={permissions.error} onRetry={() => permissions.refetch()} />
        ) : (
          <Form.Item name="permissions" label="Quyền" className="mb-0!">
            <Checkbox.Group disabled={locked} className="block! w-full">
              <div className="grid max-h-[46vh] items-start gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
                {groupByModule(permissions.data ?? []).map(([module, items]) => (
                  <fieldset key={module} className="m-0 min-w-0 border border-line p-3">
                    <legend className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">{module}</legend>
                    <div className="flex flex-col gap-1.5">
                      {items.map((p) => (
                        <Checkbox key={p.code} value={p.code}>
                          {p.name} <span className="text-xs text-muted">{p.code}</span>
                        </Checkbox>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </Checkbox.Group>
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}

function RolesTab() {
  const can = useCan()
  const roles = useRoles()
  const [editing, setEditing] = useState<Role | null | undefined>(undefined)
  const remove = useSaveMutation({
    mutationFn: api.deleteRole,
    invalidate: [keys.roles],
    success: 'Đã xoá role.',
  })
  const canManage = can('role:manage')

  const columns: ColumnsType<Role> = [
    {
      title: 'Role',
      key: 'name',
      render: (_, role) => (
        <div>
          <div className="font-semibold text-ink">
            {role.name} {role.builtIn && <Tag className="ml-1">Hệ thống</Tag>}
          </div>
          <div className="text-xs text-muted">
            {role.code}
            {role.description && ` · ${role.description}`}
          </div>
        </div>
      ),
    },
    {
      title: 'Số quyền',
      key: 'count',
      align: 'right',
      render: (_, role) => (role.code === ADMIN_ROLE ? 'Toàn bộ' : role.permissions.length || <span className="text-muted">Không có</span>),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, role) =>
        canManage && (
          <span className="flex justify-end gap-1">
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(role)}>
              Sửa
            </Button>
            {!role.builtIn && (
              <DeleteConfirm
                title={`Xoá role ${role.name}?`}
                description="Bị chặn nếu còn người dùng đang được gán role này — gỡ role khỏi họ trước. Role hệ thống không xoá được."
                label={`Xoá role ${role.name}`}
                onConfirm={() => remove.mutateAsync(role.id)}
              />
            )}
          </span>
        ),
    },
  ]

  return (
    <>
      <div className="flex justify-end px-4 pt-4">
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
            Thêm role
          </Button>
        )}
      </div>
      {roles.isError ? (
        <div className="p-4">
          <QueryError error={roles.error} onRetry={() => roles.refetch()} />
        </div>
      ) : (
        <Table<Role>
          rowKey="id"
          columns={columns}
          dataSource={roles.data}
          loading={roles.isPending}
          pagination={false}
          scroll={{ x: 'max-content' }}
          expandable={{
            rowExpandable: (role) => role.code !== ADMIN_ROLE && role.permissions.length > 0,
            expandedRowRender: (role) => (
              <span className="flex flex-wrap gap-1">
                {role.permissions.map((code) => (
                  <Tag key={code}>{code}</Tag>
                ))}
              </span>
            ),
          }}
        />
      )}
      <RoleModal key={editing?.id ?? 'new'} role={editing ?? null} open={editing !== undefined} onClose={() => setEditing(undefined)} />
    </>
  )
}

export default function UsersPage() {
  useDocumentTitle('Người dùng & phân quyền')
  const can = useCan()
  const tabs = [
    ...(can('user:view') ? [{ key: 'users', label: 'Người dùng', children: <UsersTab /> }] : []),
    ...(can('role:view') ? [{ key: 'roles', label: 'Role & quyền', children: <RolesTab /> }] : []),
  ]
  return (
    <>
      <PageHeader
        title="Người dùng & phân quyền"
        subtitle="Tài khoản đăng nhập trang quản trị và quyền của từng role. Ẩn nút chỉ để tiện dùng — máy chủ luôn kiểm tra quyền."
      />
      <Card styles={{ body: { padding: 0 } }}>
        <Tabs items={tabs} tabBarStyle={{ padding: '0 16px', marginBottom: 0 }} destroyOnHidden />
      </Card>
    </>
  )
}
