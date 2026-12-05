using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace QalamAkhar.Tests.Integration;

[TestClass]
public class AdminUsersIntegrationTests
{
    private static WebApplicationFactory<Program> _factory = null!;
    private static HttpClient _client = null!;

    [ClassInitialize]
    public static void ClassInit(TestContext _)
    {
        _factory = new WebApplicationFactory<Program>();
        _client = _factory.CreateClient();
    }

    [ClassCleanup]
    public static void ClassCleanup()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private async Task<string?> LoginAsync(string username, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            usernameOrEmail = username,
            password,
        });
        if (!response.IsSuccessStatusCode) return null;
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        return body?.Data?.AccessToken;
    }

    [TestMethod]
    public async Task GetAdminUsers_WithoutToken_Returns401()
    {
        var response = await _client.GetAsync("/api/admin/users");
        Assert.AreEqual(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [TestMethod]
    public async Task GetAdminUsers_WithAdminToken_Returns200()
    {
        var token = await LoginAsync("admin", "Qalam@1404");
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/users");
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        var response = await _client.SendAsync(request);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        var users = await response.Content.ReadFromJsonAsync<ApiEnvelope<List<UserDto>>>();
        Assert.IsTrue(users?.Success == true);
        Assert.IsTrue(users?.Data?.Count >= 1);
    }

    [TestMethod]
    public async Task PrintPdf_WithAdminToken_ReturnsPdf()
    {
        var token = await LoginAsync("admin", "Qalam@1404");
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/print/pdf");
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        request.Content = JsonContent.Create(new
        {
            title = "تست",
            html = "<p>متن آزمایشی</p>",
            widthMm = 145.0,
            heightMm = 215.0,
            fontSizePt = 11.0,
            lineHeight = 1.95,
        });
        var response = await _client.SendAsync(request);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        Assert.AreEqual("application/pdf", response.Content.Headers.ContentType?.MediaType);
    }
}

public sealed class LoginResponse
{
    public bool Success { get; set; }
    public LoginData? Data { get; set; }
}

public sealed class LoginData
{
    public string AccessToken { get; set; } = string.Empty;
}

public sealed class ApiEnvelope<T>
{
    public bool Success { get; set; }
    public T? Data { get; set; }
}

public sealed class UserDto
{
    public string Username { get; set; } = string.Empty;
}
