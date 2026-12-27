using System.IO.Compression;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class BackupTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("tutti-mail-backup-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    [Fact] // TM-007
    public async Task A_running_server_is_backed_up_and_restored_into_an_empty_folder()
    {
        var file = Path.Combine(_folder, "mail.backup.zip");
        var restored = Path.Combine(_folder, "restored");
        string authority;
        await using (var room = await OpenAsync())
        {
            var upload = (await Upload(room.Member, "a.txt", Bytes("attached"))).Str("id");
            await Send(room.Member, new { to = new[] { Me }, subject = "Kept", text = "t", attachmentIds = new[] { upload } });
            authority = room.Server.Authority().Thumbprint;

            Assert.Equal(0, Commands.Run(["backup", file, $"--Data={room.Server.Data}"], TextWriter.Null));
            // An existing file is never overwritten.
            Assert.NotEqual(0, Commands.Run(["backup", file, $"--Data={room.Server.Data}"], TextWriter.Null));
        }
        if (!OperatingSystem.IsWindows()) Assert.Equal(UnixFileMode.UserRead | UnixFileMode.UserWrite, File.GetUnixFileMode(file));

        Assert.Equal(0, Commands.Run(["restore", file, $"--Data={restored}"], TextWriter.Null));
        Assert.NotEqual(0, Commands.Run(["restore", file, $"--Data={restored}"], TextWriter.Null));

        await using var server = await TestServer.StartAsync($"--Data={restored}");
        var owner = server.ClientFor(restored);
        var session = await owner.PostJsonAsync("/api/v1/session", new { address = Me, password = Secrets.Password });
        owner.DefaultRequestHeaders.Add("X-CSRF-Token", session.Str("csrfToken"));
        var message = await owner.GetJsonAsync($"/api/v1/messages/{(await List(owner))[0].Str("id")}");
        Assert.Equal("Kept", message.Str("subject"));
        Assert.Equal("attached", await owner.GetStringAsync($"/api/v1/attachments/{message.Items("attachments")[0].Str("id")}"));
        Assert.Equal(authority, server.Authority(restored).Thumbprint);
    }

    [Theory] // TM-007, hostile backup files
    [InlineData("../outside.txt")]
    [InlineData("messages/../../outside.txt")]
    [InlineData("/outside.txt")]
    [InlineData("certs/other.pfx")]
    public void A_backup_with_a_strange_name_is_not_restored(string name)
    {
        var file = Path.Combine(_folder, "bad.zip");
        using (var zip = ZipFile.Open(file, ZipArchiveMode.Create))
        {
            zip.CreateEntry("mail.db");
            using var writer = new StreamWriter(zip.CreateEntry(name).Open());
            writer.Write("x");
        }
        var target = Path.Combine(_folder, "target");

        Assert.NotEqual(0, Commands.Run(["restore", file, $"--Data={target}"], TextWriter.Null));

        Assert.False(File.Exists(Path.Combine(_folder, "outside.txt")));
        Assert.False(Directory.Exists(target) && Directory.EnumerateFileSystemEntries(target).Any());
    }
}
