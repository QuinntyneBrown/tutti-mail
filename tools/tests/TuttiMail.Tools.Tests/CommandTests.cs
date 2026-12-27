using System.Diagnostics;
using TuttiMail.Mcp;

namespace TuttiMail.Tools.Tests;

public sealed class CommandTests
{
    [Fact]
    public async Task Command_says_its_version()
    {
        var (exit, output, _) = await Run("--version");

        Assert.Equal(0, exit);
        Assert.Equal("tutti-mail 0.1.0", output.Trim());
    }

    [Fact]
    public async Task Unknown_command_fails_and_says_what_to_do()
    {
        var (exit, output, error) = await Run("nonsense");

        Assert.Equal(2, exit);
        Assert.Empty(output);
        Assert.Contains("tutti-mail --help", error);
    }

    [Fact] // TM-050 AC1
    public void Mcp_tool_names_are_those_of_the_requirements() => Assert.Equal(
        ["send_mail", "list_mail", "search_mail", "read_mail", "reply_mail", "label_mail", "archive_mail", "mark_read"],
        ToolNames.All);

    private static async Task<(int Exit, string Output, string Error)> Run(params string[] args)
    {
        var info = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true };
        info.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "tutti-mail.dll"));
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = Process.Start(info)!;
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        return (process.ExitCode, await output, await error);
    }
}
