'use client'

import { FormEvent, useMemo, useState } from 'react'
import { apiDelete, apiPost, apiPut } from '@/shared/api/client'

/** منوی بازگشتی از سرور (پنل مدیریت). */
export interface AdminMenuDto {
  id: string
  title: string
  path: string
  icon: string | null
  sortOrder: number
  parentId: string | null
  requiredPermission: string | null
  isActive: boolean
  roleIds: string[]
  children: AdminMenuDto[]
}

/** نقش بازگشتی از سرور. */
export interface AdminRoleDto {
  id: string
  name: string
  description: string | null
  isSystemRole: boolean
  permissions: string[]
  menuIds: string[]
}

/** مجوز بازگشتی از سرور. */
export interface AdminPermissionDto {
  id: string
  key: string
  group: string
  description: string | null
}

interface FlatMenu {
  menu: AdminMenuDto
  depth: number
}

const ICON_OPTIONS = ['Home', 'ShieldCheck', 'Users', 'Shield', 'Menu', 'LayoutDashboard', 'BookOpen', 'Settings', 'FileText']

/** پهن‌کردن درخت منو به فهرست مرتب با عمق هر آیتم. */
function flattenMenus(menus: AdminMenuDto[], depth = 0): FlatMenu[] {
  return menus.flatMap((menu) => [
    { menu, depth },
    ...flattenMenus(menu.children, depth + 1),
  ])
}

/** مودال ساده پنل مدیریت منوها. */
function MenuModal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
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

/** فرم ایجاد/ویرایش منو. */
function MenuFormModal({
  menu,
  menus,
  permissions,
  onClose,
  onSaved,
  onError,
}: {
  menu: AdminMenuDto | null
  menus: AdminMenuDto[]
  permissions: AdminPermissionDto[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const isEdit = menu !== null
  const [title, setTitle] = useState(menu?.title ?? '')
  const [path, setPath] = useState(menu?.path ?? '')
  const [icon, setIcon] = useState(menu?.icon ?? '')
  const [sortOrder, setSortOrder] = useState(String(menu?.sortOrder ?? 0))
  const [parentId, setParentId] = useState(menu?.parentId ?? '')
  const [requiredPermission, setRequiredPermission] = useState(menu?.requiredPermission ?? '')
  const [isActive, setIsActive] = useState(menu?.isActive ?? true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const flatMenus = useMemo(() => flattenMenus(menus), [menus])

  // حذف خود منو و همه زیرمنوهایش از گزینه‌های والد (جلوگیری از چرخه)
  const excludedIds = useMemo(() => {
    const set = new Set<string>()
    if (!menu) return set
    const collect = (items: AdminMenuDto[]) => {
      for (const item of items) {
        set.add(item.id)
        collect(item.children)
      }
    }
    set.add(menu.id)
    collect(menu.children)
    return set
  }, [menu])

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setIsSubmitting(true)

    const body = {
      title,
      path,
      icon: icon || null,
      sortOrder: Number(sortOrder) || 0,
      parentId: parentId || null,
      requiredPermission: requiredPermission || null,
      isActive,
    }

    try {
      if (isEdit) {
        await apiPut(`/api/admin/menus/${menu.id}`, body)
      } else {
        await apiPost('/api/admin/menus', body)
      }
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ذخیره منو ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <MenuModal title={isEdit ? `ویرایش منوی «${menu.title}»` : 'ایجاد منوی جدید'} onClose={onClose}>
      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="menu-title" className="mb-1 block text-sm text-slate-600">
            عنوان
          </label>
          <input
            id="menu-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={100}
            className="input-field"
            placeholder="کتابخانه"
          />
        </div>

        <div>
          <label htmlFor="menu-path" className="mb-1 block text-sm text-slate-600">
            مسیر
          </label>
          <input
            id="menu-path"
            dir="ltr"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            required
            maxLength={256}
            className="input-field"
            placeholder="/library"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="menu-icon" className="mb-1 block text-sm text-slate-600">
              آیکون
            </label>
            <input
              id="menu-icon"
              dir="ltr"
              list="menu-icon-options"
              value={icon}
              onChange={(event) => setIcon(event.target.value)}
              maxLength={64}
              className="input-field"
              placeholder="BookOpen"
            />
            <datalist id="menu-icon-options">
              {ICON_OPTIONS.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="menu-sort" className="mb-1 block text-sm text-slate-600">
              ترتیب نمایش
            </label>
            <input
              id="menu-sort"
              type="number"
              dir="ltr"
              min={0}
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="menu-parent" className="mb-1 block text-sm text-slate-600">
            منوی والد
          </label>
          <select
            id="menu-parent"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
            className="input-field"
          >
            <option value="">بدون والد (منوی ریشه)</option>
            {flatMenus
              .filter(({ menu: candidate }) => !excludedIds.has(candidate.id))
              .map(({ menu: candidate, depth }) => (
                <option key={candidate.id} value={candidate.id}>
                  {'— '.repeat(depth)}
                  {candidate.title}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="menu-permission" className="mb-1 block text-sm text-slate-600">
            مجوز لازم برای مشاهده
          </label>
          <select
            id="menu-permission"
            value={requiredPermission}
            onChange={(event) => setRequiredPermission(event.target.value)}
            className="input-field"
          >
            <option value="">بدون نیاز به مجوز</option>
            {permissions.map((permission) => (
              <option key={permission.id} value={permission.key}>
                {permission.key}
                {permission.description ? ` — ${permission.description}` : ''}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="accent-indigo-600"
          />
          منو فعال است
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'در حال ذخیره…' : 'ذخیره منو'}
          </button>
        </div>
      </form>
    </MenuModal>
  )
}

/** مودال تخصیص منوها به یک نقش. */
function AssignMenusModal({
  roles,
  menus,
  onClose,
  onSaved,
  onError,
}: {
  roles: AdminRoleDto[]
  menus: AdminMenuDto[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '')
  const selectedRole = roles.find((role) => role.id === roleId) ?? null
  const [selectedMenuIds, setSelectedMenuIds] = useState<Set<string>>(
    new Set(selectedRole?.menuIds ?? []),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const flatMenus = useMemo(() => flattenMenus(menus), [menus])

  function changeRole(nextRoleId: string): void {
    setRoleId(nextRoleId)
    const role = roles.find((item) => item.id === nextRoleId)
    setSelectedMenuIds(new Set(role?.menuIds ?? []))
  }

  function toggleMenu(menuId: string): void {
    setSelectedMenuIds((previous) => {
      const next = new Set(previous)
      if (next.has(menuId)) {
        next.delete(menuId)
      } else {
        next.add(menuId)
      }
      return next
    })
  }

  async function handleSave(): Promise<void> {
    if (!selectedRole) return
    setIsSubmitting(true)
    try {
      await apiPut(`/api/admin/roles/${selectedRole.id}/menus`, {
        menuItemIds: [...selectedMenuIds],
      })
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تخصیص منوها ناموفق بود')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <MenuModal title="تخصیص منو به نقش" onClose={onClose}>
      {roles.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
          هنوز نقشی تعریف نشده است
        </p>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="assign-role" className="mb-1 block text-sm text-slate-600">
              نقش
            </label>
            <select
              id="assign-role"
              value={roleId}
              onChange={(event) => changeRole(event.target.value)}
              className="input-field"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                  {role.isSystemRole ? ' (سیستمی)' : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedRole?.isSystemRole ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              منوهای نقش سیستمی قابل تغییر نیست.
            </p>
          ) : (
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
              {flatMenus.map(({ menu, depth }) => (
                <label
                  key={menu.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-50"
                  style={{ paddingRight: `${0.5 + depth * 0.9}rem` }}
                >
                  <span className="text-slate-700">{menu.title}</span>
                  <input
                    type="checkbox"
                    checked={selectedMenuIds.has(menu.id)}
                    onChange={() => toggleMenu(menu.id)}
                    className="accent-indigo-600"
                  />
                </label>
              ))}
              {flatMenus.length === 0 && (
                <p className="py-4 text-center text-sm text-slate-400">منویی تعریف نشده است</p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="btn btn-secondary">
              انصراف
            </button>
            <button
              onClick={() => {
                void handleSave()
              }}
              disabled={isSubmitting || !selectedRole || selectedRole.isSystemRole}
              className="btn btn-primary"
            >
              {isSubmitting ? 'در حال ذخیره…' : 'ذخیره منوهای نقش'}
            </button>
          </div>
        </div>
      )}
    </MenuModal>
  )
}

/**
 * تب «مدیریت منوها»: فهرست درختی، ایجاد، ویرایش، حذف و تخصیص منو به نقش.
 */
export function MenusTab({
  menus,
  roles,
  permissions,
  onReload,
  onError,
}: {
  menus: AdminMenuDto[]
  roles: AdminRoleDto[]
  permissions: AdminPermissionDto[]
  onReload: () => Promise<void>
  onError: (message: string) => void
}) {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editMenu, setEditMenu] = useState<AdminMenuDto | null>(null)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [deletingMenuId, setDeletingMenuId] = useState<string | null>(null)

  const flatMenus = useMemo(() => flattenMenus(menus), [menus])
  const roleNameById = useMemo(
    () => new Map(roles.map((role) => [role.id, role.name])),
    [roles],
  )

  async function deleteMenu(menu: AdminMenuDto): Promise<void> {
    setDeletingMenuId(menu.id)
    try {
      await apiDelete(`/api/admin/menus/${menu.id}`)
      await onReload()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'حذف منو ناموفق بود')
    } finally {
      setDeletingMenuId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-slate-800">مدیریت منوها</h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowAssignModal(true)} className="btn btn-secondary">
            تخصیص منو به نقش
          </button>
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            منوی جدید
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="px-4 py-3 font-medium">عنوان</th>
              <th className="px-4 py-3 font-medium">مسیر</th>
              <th className="px-4 py-3 font-medium">آیکون</th>
              <th className="px-4 py-3 font-medium">ترتیب</th>
              <th className="px-4 py-3 font-medium">مجوز لازم</th>
              <th className="px-4 py-3 font-medium">نقش‌ها</th>
              <th className="px-4 py-3 font-medium">وضعیت</th>
              <th className="px-4 py-3 font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {flatMenus.map(({ menu, depth }) => (
              <tr key={menu.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-800">
                  <span style={{ paddingRight: `${depth * 1.1}rem` }}>{menu.title}</span>
                </td>
                <td className="px-4 py-3 text-slate-500" dir="ltr">
                  {menu.path}
                </td>
                <td className="px-4 py-3 text-slate-500" dir="ltr">
                  {menu.icon ?? '—'}
                </td>
                <td className="px-4 py-3 text-slate-500" dir="ltr">
                  {menu.sortOrder}
                </td>
                <td className="px-4 py-3 text-slate-500" dir="ltr">
                  {menu.requiredPermission ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {menu.roleIds.length === 0 && <span className="text-slate-300">—</span>}
                    {menu.roleIds.map((roleId) => (
                      <span
                        key={roleId}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                      >
                        {roleNameById.get(roleId) ?? '—'}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      menu.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {menu.isActive ? 'فعال' : 'غیرفعال'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditMenu(menu)}
                      className="btn btn-secondary px-3 py-1 text-xs"
                    >
                      ویرایش
                    </button>
                    <button
                      onClick={() => {
                        void deleteMenu(menu)
                      }}
                      disabled={deletingMenuId === menu.id}
                      className="btn btn-danger px-3 py-1 text-xs"
                    >
                      {deletingMenuId === menu.id ? 'در حال حذف…' : 'حذف'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {flatMenus.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  منویی تعریف نشده است
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showCreateModal && (
        <MenuFormModal
          menu={null}
          menus={menus}
          permissions={permissions}
          onClose={() => setShowCreateModal(false)}
          onSaved={async () => {
            setShowCreateModal(false)
            await onReload()
          }}
          onError={onError}
        />
      )}

      {editMenu && (
        <MenuFormModal
          menu={editMenu}
          menus={menus}
          permissions={permissions}
          onClose={() => setEditMenu(null)}
          onSaved={async () => {
            setEditMenu(null)
            await onReload()
          }}
          onError={onError}
        />
      )}

      {showAssignModal && (
        <AssignMenusModal
          roles={roles}
          menus={menus}
          onClose={() => setShowAssignModal(false)}
          onSaved={async () => {
            setShowAssignModal(false)
            await onReload()
          }}
          onError={onError}
        />
      )}
    </div>
  )
}
