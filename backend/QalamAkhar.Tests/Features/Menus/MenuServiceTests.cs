using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Menus.Services;
using QalamAkhar.Application.Features.Menus.Validators;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Features.Menus;

/// <summary>
/// آزمون‌های سرویس مدیریت منوها و تخصیص منو به نقش.
/// </summary>
[TestClass]
public sealed class MenuServiceTests
{
    private static MenuService CreateService(AppDbContext db) => new(
        db,
        new DateTimeService(),
        new CreateMenuItemRequestValidator(),
        new UpdateMenuItemRequestValidator(),
        new ReplaceRoleMenusRequestValidator());

    private static AppDbContext CreateSeededDb()
    {
        var db = TestDb.Create();
        TestDb.AddPermission(db, Permissions.AdminAccess);
        TestDb.AddPermission(db, Permissions.UsersManage);
        TestDb.AddMenu(db, "خانه", "/", sortOrder: 1);
        db.SaveChanges();
        return db;
    }

    [TestMethod]
    public async Task GetMenus_ShouldReturnTreeWithChildren()
    {
        var db = CreateSeededDb();
        var parent = TestDb.AddMenu(db, "پنل مدیریت", "/admin", Permissions.AdminAccess, sortOrder: 2);
        TestDb.AddMenu(db, "کاربران", "/admin?tab=users", Permissions.UsersManage, parent, sortOrder: 1);
        await db.SaveChangesAsync();

        var service = CreateService(db);
        var tree = await service.GetMenusAsync();

        Assert.AreEqual(2, tree.Count);
        var admin = tree.Single(m => m.Path == "/admin");
        Assert.AreEqual(1, admin.Children.Count);
        Assert.AreEqual("/admin?tab=users", admin.Children[0].Path);
        Assert.AreEqual(admin.Id, admin.Children[0].ParentId);
    }

    [TestMethod]
    public async Task CreateMenu_ShouldPersistWithNormalizedValues()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var created = await service.CreateMenuAsync(new(
            "  کتابخانه  ",
            "  /library  ",
            "  Book  ",
            3,
            null,
            Permissions.AdminAccess,
            true));

        Assert.AreEqual("کتابخانه", created.Title);
        Assert.AreEqual("/library", created.Path);
        Assert.AreEqual("Book", created.Icon);
        Assert.AreEqual(1, await db.MenuItems.CountAsync(m => m.Path == "/library"));
    }

    [TestMethod]
    public async Task CreateMenu_WithDuplicatePath_ShouldThrowConflict()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ConflictException>(
            () => service.CreateMenuAsync(new("تکراری", "/", null, 1, null, null, true)));
    }

    [TestMethod]
    public async Task CreateMenu_WithUnknownPermission_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.CreateMenuAsync(new("نامعتبر", "/invalid", null, 1, null, "Unknown.Permission", true)));
    }

    [TestMethod]
    public async Task CreateMenu_WithUnknownParent_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.CreateMenuAsync(new("یتیم", "/orphan", null, 1, Guid.NewGuid(), null, true)));
    }

    [TestMethod]
    public async Task UpdateMenu_WithItselfAsParent_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var root = await db.MenuItems.SingleAsync(m => m.Path == "/");

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateMenuAsync(root.Id, new(root.Title, root.Path, root.Icon, root.SortOrder, root.Id, null, true)));
    }

    [TestMethod]
    public async Task UpdateMenu_WithDescendantAsParent_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var root = await db.MenuItems.SingleAsync(m => m.Path == "/");
        var child = TestDb.AddMenu(db, "فرزند", "/child", parent: root);
        await db.SaveChangesAsync();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateMenuAsync(root.Id, new(root.Title, root.Path, root.Icon, root.SortOrder, child.Id, null, true)));
    }

    [TestMethod]
    public async Task DeleteMenu_WithChildren_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var root = await db.MenuItems.SingleAsync(m => m.Path == "/");
        TestDb.AddMenu(db, "فرزند", "/child", parent: root);
        await db.SaveChangesAsync();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.DeleteMenuAsync(root.Id));
    }

    [TestMethod]
    public async Task DeleteMenu_WithoutChildren_ShouldRemoveMenu()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var root = await db.MenuItems.SingleAsync(m => m.Path == "/");

        await service.DeleteMenuAsync(root.Id);

        Assert.AreEqual(0, await db.MenuItems.CountAsync());
    }

    [TestMethod]
    public async Task ReplaceRoleMenus_ShouldReplaceAssignedMenus()
    {
        var db = CreateSeededDb();
        var role = TestDb.AddRole(db, "Editor");
        var adminMenu = TestDb.AddMenu(db, "پنل مدیریت", "/admin", Permissions.AdminAccess, sortOrder: 2);
        await db.SaveChangesAsync();
        var home = await db.MenuItems.SingleAsync(m => m.Path == "/");
        var service = CreateService(db);

        await service.ReplaceRoleMenusAsync(role.Id, new([adminMenu.Id]));

        var roleMenuIds = await db.RoleMenuItems
            .Where(rm => rm.RoleId == role.Id)
            .Select(rm => rm.MenuItemId)
            .ToListAsync();

        CollectionAssert.AreEquivalent(new List<Guid> { adminMenu.Id }, roleMenuIds);
        Assert.IsFalse(roleMenuIds.Contains(home.Id));
    }

    [TestMethod]
    public async Task ReplaceRoleMenus_ForSystemRole_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true);
        await db.SaveChangesAsync();
        var root = await db.MenuItems.SingleAsync(m => m.Path == "/");
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceRoleMenusAsync(adminRole.Id, new([root.Id])));
    }

    [TestMethod]
    public async Task ReplaceRoleMenus_WithUnknownMenu_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var role = TestDb.AddRole(db, "Editor");
        await db.SaveChangesAsync();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceRoleMenusAsync(role.Id, new([Guid.NewGuid()])));
    }
}
