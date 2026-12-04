'use client'

import { FormEvent, ReactNode, Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/shared/hooks/useAuth'
import { apiDelete, apiGet, apiPost, apiPut } from '@/shared/api/client'
import { Sidebar } from '@/shared/components/sidebar'
import {
  MenusTab,
  type AdminMenuDto,
  type AdminPermissionDto,
  type AdminRoleDto,
} from '@/features/admin/menus-tab'

/** کاربر بازگشتی از سرور. */
interface UserDto {
  id: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  roles: string[]
  permissions: string[]
}

type RoleDto = AdminRoleDto
type PermissionDto = AdminPermissionDto

type TabKey = 'users' | 'roles' | 'menus'

const PERMISSION_USERS_MANAGE = 'Users.Manage'
const PERMISSION_ROLES_MANAGE = 'Roles.Manage'
const PERMISSION_MENUS_MANAGE = 'Menus.Manage'

/** مودال عمومی پنل مدیریت. */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-800">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="بستن"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** جدول مدیریت کاربران: فهرست، ایجاد، تغییر وضعیت و تخصیص نقش. */
function UsersTab({
  users,
  roles,
  onReload,
  onError,
}: {
  users: UserDto[]
  roles: RoleDto[]
  onReload: () => Promise<void>
  onError: (message: string) => void
}) {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [assignRolesUser, setAssignRolesUser] = useState<UserDto | null>(null)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  async function toggleActive(target: UserDto): Promise<void> {
    setBusyUserId(target.id)
    try {
      await apiPut(`/api/admin/users/${target.id}/status`, { isActive: !target.isActive })
      await onReload()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق بود')
    } finally {
      setBusyUserId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">مدیریت کاربران</h2>
        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
          کاربر جدید
        </button>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="px-4 py-3 font-medium">نام کاربری</th>
              <th className="px-4 py-3 font-medium">نام کامل</th>
              <th className="px-4 py-3 font-medium">ایمیل</th>
              <th className="px-4 py-3 font-medium">نقش‌ها</th>
              <th className="px-4 py-3 font-medium">وضعیت</th>
              <th className="px-4 py-3 font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-800" dir="ltr">
                  {user.username}
                </td>
                <td className="px-4 py-3 text-slate-700">{user.fullName}</td>
                <td className="px-4 py-3 text-slate-500" dir="ltr">
                  {user.email}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {user.roles.length === 0 && <span className="text-slate-300">—</span>}
                    {user.roles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {user.isActive ? 'فعال' : 'غیرفعال'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        void toggleActive(user)
                      }}
                      disabled={busyUserId === user.id}
                      className="btn btn-secondary px-3 py-1 text-xs"
                    >
                      {user.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                    </button>
                    <button
                      onClick={() => setAssignRolesUser(user)}
                      className="btn btn-secondary px-3 py-1 text-xs"
                    >
                      تخصیص نقش
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  کاربری یافت نشد
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showCreateModal && (
        <CreateUserModal
          roles={roles}
          onClose={() => setShowCreateModal(false)}
          onCreated={async () => {
            setShowCreateModal(false)
            await onReload()
          }}
          onError={onError}
        />
      )}

      {assignRolesUser && (
        <AssignRolesModal
          user={assignRolesUser}
          roles={roles}
          onClose={() => setAssignRolesUser(null)}
          onSaved={async () => {
            setAssignRolesUser(null)
            await onReload()
          }}
          onError={onError}
        />
      )}
    </div>
  )
}

/** مودال ایجاد کاربر جدید. */
function CreateUserModal({
  roles,
  onClose,
  onCreated,
  onError,
}: {
  roles: RoleDto[]
  onClose: () => void
  onCreated: () => Promise<void>
  onError: (message: string) => void
}) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [selectedRoleIds, setSelectedRoleIds] = useState<Set<string>>(new Set())
  const [isSubmitting, setIsSubmitting] = useState(false)

  function toggleRole(roleId: string): void {
    setSelectedRoleIds((previous) => {
      const next = new Set(previous)
      if (next.has(roleId)) {
        next.delete(roleId)
      } else {
        next.add(roleId)
      }
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await apiPost('/api/admin/users', {
        username,
        email,
        password,
        fullName,
        roleIds: [...selectedRoleIds],
      })
      await onCreated()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ایجاد کاربر ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title="ایجاد کاربر جدید" onClose={onClose}>
      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="new-username" className="mb-1 block text-sm text-slate-600">
            نام کاربری
          </label>
          <input
            id="new-username"
            dir="ltr"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            className="input-field"
            placeholder="user1"
          />
        </div>
        <div>
          <label htmlFor="new-email" className="mb-1 block text-sm text-slate-600">
            ایمیل
          </label>
          <input
            id="new-email"
            type="email"
            dir="ltr"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="input-field"
            placeholder="user@example.com"
          />
        </div>
        <div>
          <label htmlFor="new-fullname" className="mb-1 block text-sm text-slate-600">
            نام کامل
          </label>
          <input
            id="new-fullname"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm text-slate-600">
            رمز عبور (حداقل ۸ کاراکتر با حرف بزرگ، کوچک و رقم)
          </label>
          <input
            id="new-password"
            type="password"
            dir="ltr"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            className="input-field"
          />
        </div>
        {roles.length > 0 && (
          <div>
            <p className="mb-1.5 block text-sm text-slate-600">نقش‌ها</p>
            <div className="flex flex-wrap gap-2">
              {roles.map((role) => (
                <label
                  key={role.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm transition hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.has(role.id)}
                    onChange={() => toggleRole(role.id)}
                    className="accent-indigo-600"
                  />
                  {role.name}
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'در حال ایجاد…' : 'ایجاد کاربر'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** مودال تخصیص نقش به کاربر. */
function AssignRolesModal({
  user,
  roles,
  onClose,
  onSaved,
  onError,
}: {
  user: UserDto
  roles: RoleDto[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [selectedRoleIds, setSelectedRoleIds] = useState<Set<string>>(
    new Set(roles.filter((role) => user.roles.includes(role.name)).map((role) => role.id)),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  function toggleRole(roleId: string): void {
    setSelectedRoleIds((previous) => {
      const next = new Set(previous)
      if (next.has(roleId)) {
        next.delete(roleId)
      } else {
        next.add(roleId)
      }
      return next
    })
  }

  async function handleSave(): Promise<void> {
    setIsSubmitting(true)
    try {
      await apiPut(`/api/admin/users/${user.id}/roles`, { roleIds: [...selectedRoleIds] })
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تخصیص نقش ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title={`نقش‌های کاربر «${user.username}»`} onClose={onClose}>
      <div className="space-y-3">
        {roles.map((role) => (
          <label
            key={role.id}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm transition hover:bg-slate-50"
          >
            <span>
              <span className="font-medium text-slate-800">{role.name}</span>
              {role.description && <span className="mr-2 text-xs text-slate-400">{role.description}</span>}
            </span>
            <input
              type="checkbox"
              checked={selectedRoleIds.has(role.id)}
              onChange={() => toggleRole(role.id)}
              className="accent-indigo-600"
            />
          </label>
        ))}
        {roles.length === 0 && <p className="text-center text-sm text-slate-400">نقشی تعریف نشده است</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button
            onClick={() => {
              void handleSave()
            }}
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'در حال ذخیره…' : 'ذخیره نقش‌ها'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** مدیریت نقش‌ها و مجوزها: ایجاد، ویرایش، حذف و تغییر مجوزها. */
function RolesTab({
  roles,
  permissions,
  onReload,
  onError,
}: {
  roles: RoleDto[]
  permissions: PermissionDto[]
  onReload: () => Promise<void>
  onError: (message: string) => void
}) {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editRole, setEditRole] = useState<RoleDto | null>(null)
  const [permissionsRole, setPermissionsRole] = useState<RoleDto | null>(null)
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null)

  async function deleteRole(role: RoleDto): Promise<void> {
    setDeletingRoleId(role.id)
    try {
      await apiDelete(`/api/admin/roles/${role.id}`)
      await onReload()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'حذف نقش ناموفق بود')
    } finally {
      setDeletingRoleId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">نقش‌ها و مجوزها</h2>
        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
          نقش جدید
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {roles.map((role) => (
          <div key={role.id} className="card space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800">{role.name}</h3>
                {role.description && <p className="mt-0.5 text-sm text-slate-500">{role.description}</p>}
              </div>
              {role.isSystemRole && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  نقش سیستمی
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {role.permissions.length === 0 && <span className="text-sm text-slate-300">بدون مجوز</span>}
              {role.permissions.map((permission) => (
                <span
                  key={permission}
                  dir="ltr"
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                >
                  {permission}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <button
                onClick={() => setEditRole(role)}
                disabled={role.isSystemRole}
                className="btn btn-secondary px-3 py-1 text-xs"
                title={role.isSystemRole ? 'نقش سیستمی قابل ویرایش نیست' : undefined}
              >
                ویرایش
              </button>
              <button
                onClick={() => setPermissionsRole(role)}
                disabled={role.isSystemRole}
                className="btn btn-secondary px-3 py-1 text-xs"
                title={role.isSystemRole ? 'مجوزهای نقش سیستمی قابل تغییر نیست' : undefined}
              >
                مجوزها
              </button>
              <button
                onClick={() => {
                  void deleteRole(role)
                }}
                disabled={role.isSystemRole || deletingRoleId === role.id}
                className="btn btn-danger px-3 py-1 text-xs"
                title={role.isSystemRole ? 'نقش سیستمی قابل حذف نیست' : undefined}
              >
                {deletingRoleId === role.id ? 'در حال حذف…' : 'حذف'}
              </button>
            </div>
          </div>
        ))}
        {roles.length === 0 && (
          <p className="col-span-full rounded-xl border border-dashed border-slate-200 py-10 text-center text-slate-400">
            هنوز نقشی تعریف نشده است
          </p>
        )}
      </div>

      {showCreateModal && (
        <CreateRoleModal
          onClose={() => setShowCreateModal(false)}
          onCreated={async () => {
            setShowCreateModal(false)
            await onReload()
          }}
          onError={onError}
        />
      )}

      {editRole && (
        <EditRoleModal
          role={editRole}
          onClose={() => setEditRole(null)}
          onSaved={async () => {
            setEditRole(null)
            await onReload()
          }}
          onError={onError}
        />
      )}

      {permissionsRole && (
        <RolePermissionsModal
          role={permissionsRole}
          permissions={permissions}
          onClose={() => setPermissionsRole(null)}
          onSaved={async () => {
            setPermissionsRole(null)
            await onReload()
          }}
          onError={onError}
        />
      )}
    </div>
  )
}

/** مودال ایجاد نقش. */
function CreateRoleModal({
  onClose,
  onCreated,
  onError,
}: {
  onClose: () => void
  onCreated: () => Promise<void>
  onError: (message: string) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await apiPost('/api/admin/roles', { name, description: description || null })
      await onCreated()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ایجاد نقش ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title="ایجاد نقش جدید" onClose={onClose}>
      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="role-name" className="mb-1 block text-sm text-slate-600">
            نام نقش
          </label>
          <input
            id="role-name"
            dir="ltr"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={64}
            className="input-field"
            placeholder="Writer"
          />
        </div>
        <div>
          <label htmlFor="role-description" className="mb-1 block text-sm text-slate-600">
            توضیح (اختیاری)
          </label>
          <input
            id="role-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            className="input-field"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'در حال ایجاد…' : 'ایجاد نقش'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** مودال ویرایش نقش. */
function EditRoleModal({
  role,
  onClose,
  onSaved,
  onError,
}: {
  role: RoleDto
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [name, setName] = useState(role.name)
  const [description, setDescription] = useState(role.description ?? '')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await apiPut(`/api/admin/roles/${role.id}`, {
        name,
        description: description || null,
      })
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ویرایش نقش ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title={`ویرایش نقش «${role.name}»`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="edit-role-name" className="mb-1 block text-sm text-slate-600">
            نام نقش
          </label>
          <input
            id="edit-role-name"
            dir="ltr"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={64}
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="edit-role-description" className="mb-1 block text-sm text-slate-600">
            توضیح
          </label>
          <input
            id="edit-role-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            className="input-field"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** مودال انتخاب مجوزهای نقش به‌صورت گروه‌بندی‌شده. */
function RolePermissionsModal({
  role,
  permissions,
  onClose,
  onSaved,
  onError,
}: {
  role: RoleDto
  permissions: PermissionDto[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<Set<string>>(
    new Set(permissions.filter((p) => role.permissions.includes(p.key)).map((p) => p.id)),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  function togglePermission(permissionId: string): void {
    setSelectedPermissionIds((previous) => {
      const next = new Set(previous)
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return next
    })
  }

  const groups = [...new Set(permissions.map((permission) => permission.group))]

  async function handleSave(): Promise<void> {
    setIsSubmitting(true)
    try {
      await apiPut(`/api/admin/roles/${role.id}/permissions`, {
        permissionIds: [...selectedPermissionIds],
      })
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'به‌روزرسانی مجوزها ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title={`مجوزهای نقش «${role.name}»`} onClose={onClose}>
      <div className="space-y-5">
        {groups.map((group) => (
          <fieldset key={group} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-2 text-sm font-bold text-slate-700">{group}</legend>
            <div className="space-y-2">
              {permissions
                .filter((permission) => permission.group === group)
                .map((permission) => (
                  <label
                    key={permission.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-50"
                  >
                    <span>
                      <span className="font-medium text-slate-700" dir="ltr">
                        {permission.key}
                      </span>
                      {permission.description && (
                        <span className="mr-2 text-xs text-slate-400">{permission.description}</span>
                      )}
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedPermissionIds.has(permission.id)}
                      onChange={() => togglePermission(permission.id)}
                      className="accent-indigo-600"
                    />
                  </label>
                ))}
            </div>
          </fieldset>
        ))}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button
            onClick={() => {
              void handleSave()
            }}
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'در حال ذخیره…' : 'ذخیره مجوزها'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/**
 * پنل مدیریت سامانه؛ فقط برای دارندگان مجوزهای Users.Manage، Roles.Manage یا Menus.Manage.
 */
function AdminPanel() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const { user, isLoading, logout, hasPermission } = useAuth()

  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (tabParam === 'roles' || tabParam === 'menus' || tabParam === 'users') return tabParam
    return 'users'
  })
  const [users, setUsers] = useState<UserDto[]>([])
  const [roles, setRoles] = useState<RoleDto[]>([])
  const [permissions, setPermissions] = useState<PermissionDto[]>([])
  const [menus, setMenus] = useState<AdminMenuDto[]>([])
  const [error, setError] = useState<string | null>(null)

  const canManageUsers = hasPermission(PERMISSION_USERS_MANAGE)
  const canManageRoles = hasPermission(PERMISSION_ROLES_MANAGE)
  const canManageMenus = hasPermission(PERMISSION_MENUS_MANAGE)

  /** تغییر زبانه فعال و همگام‌سازی نشانی صفحه. */
  const selectTab = useCallback(
    (tab: TabKey): void => {
      setActiveTab(tab)
      router.replace(`/admin?tab=${tab}`, { scroll: false })
    },
    [router],
  )

  // مسیر‌یابی محافظت‌شده: هدایت به صفحه ورود در نبود نشست
  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login')
    }
  }, [isLoading, user, router])

  const loadUsers = useCallback(async (): Promise<void> => {
    try {
      setUsers(await apiGet<UserDto[]>('/api/admin/users'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری کاربران ناموفق بود')
    }
  }, [])

  const loadRoles = useCallback(async (): Promise<void> => {
    try {
      setRoles(await apiGet<RoleDto[]>('/api/admin/roles'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری نقش‌ها ناموفق بود')
    }
  }, [])

  const loadPermissions = useCallback(async (): Promise<void> => {
    try {
      setPermissions(await apiGet<PermissionDto[]>('/api/admin/permissions'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری مجوزها ناموفق بود')
    }
  }, [])

  const loadMenus = useCallback(async (): Promise<void> => {
    try {
      setMenus(await apiGet<AdminMenuDto[]>('/api/admin/menus'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری منوها ناموفق بود')
    }
  }, [])

  // بارگذاری اولیه داده‌ها بر اساس مجوزهای کاربر
  useEffect(() => {
    if (isLoading || !user) return

    if (canManageUsers) {
      void loadUsers()
    }
    if (canManageRoles) {
      void loadRoles()
      void loadPermissions()
    }
    if (canManageMenus) {
      void loadMenus()
    }
  }, [isLoading, user, canManageUsers, canManageRoles, canManageMenus, loadUsers, loadRoles, loadPermissions, loadMenus])

  // همگام‌سازی زبانه فعال با پارامتر ?tab= نشانی (مثلاً هنگام کلیک روی منوهای سایدبار)
  useEffect(() => {
    if (tabParam === 'users' || tabParam === 'roles' || tabParam === 'menus') {
      setActiveTab(tabParam)
    }
  }, [tabParam])

  // اگر زبانه فعال برای کاربر مجاز نیست، نخستین زبانه مجاز انتخاب شود
  useEffect(() => {
    if (isLoading || !user) return

    const allowed: TabKey[] = []
    if (canManageUsers) allowed.push('users')
    if (canManageRoles) allowed.push('roles')
    if (canManageMenus) allowed.push('menus')

    const firstAllowed = allowed[0]
    if (firstAllowed && !allowed.includes(activeTab)) {
      setActiveTab(firstAllowed)
    }
  }, [isLoading, user, canManageUsers, canManageRoles, canManageMenus, activeTab])

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">در حال بررسی دسترسی…</p>
      </main>
    )
  }

  if (!user) {
    return null
  }

  if (!canManageUsers && !canManageRoles && !canManageMenus) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="card max-w-sm text-center">
          <h1 className="text-2xl font-bold text-error">دسترسی ندارید</h1>
          <p className="mt-2 text-sm text-slate-500">
            شما مجوز لازم برای مشاهده پنل مدیریت را ندارید.
          </p>
          <button
            onClick={() => {
              void logout()
            }}
            className="btn btn-secondary mt-4 w-full"
          >
            بازگشت
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row">
        <Sidebar menus={user.menus} />

        <div className="min-w-0 flex-1 space-y-6">
        {/* سرصفحه */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-primary">پنل مدیریت قلم و آخر</h1>
            <p className="mt-1 text-sm text-slate-500">
              {user.fullName} — نقش‌ها: {user.roles.join('، ') || 'بدون نقش'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                void logout()
              }}
              className="btn btn-secondary"
            >
              خروج
            </button>
          </div>
        </header>

        {/* زبانه‌ها */}
        <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5">
          {canManageUsers && (
            <button
              onClick={() => selectTab('users')}
              className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === 'users' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              مدیریت کاربران
            </button>
          )}
          {canManageRoles && (
            <button
              onClick={() => selectTab('roles')}
              className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === 'roles' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              نقش‌ها و مجوزها
            </button>
          )}
          {canManageMenus && (
            <button
              onClick={() => selectTab('menus')}
              className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === 'menus' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              مدیریت منوها
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
              ✕
            </button>
          </div>
        )}

        {/* محتوای زبانه فعال */}
        {activeTab === 'users' && canManageUsers && (
          <UsersTab users={users} roles={roles} onReload={loadUsers} onError={setError} />
        )}
        {activeTab === 'roles' && canManageRoles && (
          <RolesTab roles={roles} permissions={permissions} onReload={loadRoles} onError={setError} />
        )}
        {activeTab === 'menus' && canManageMenus && (
          <MenusTab
            menus={menus}
            roles={roles}
            permissions={permissions}
            onReload={async () => {
              await loadMenus()
              if (canManageRoles) {
                await loadRoles()
              }
            }}
            onError={setError}
          />
        )}
        </div>
      </div>
    </main>
  )
}

/**
 * صفحه پنل مدیریت؛ در Suspense قرار می‌گیرد چون از پارامترهای کوئری (useSearchParams) می‌خواند.
 */
export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center">
          <p className="text-slate-500">در حال بارگذاری…</p>
        </main>
      }
    >
      <AdminPanel />
    </Suspense>
  )
}
