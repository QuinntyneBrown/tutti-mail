using System.Reflection;

const string Help = """
    tutti-mail: local mail for scripts and agents.

      tutti-mail --version   Show the version.
      tutti-mail --help      Show this help.
    """;

switch (args)
{
    case ["--version"]:
        var version = typeof(Program).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion;
        Console.WriteLine($"tutti-mail {version}");
        return 0;
    case [] or ["--help"]:
        Console.WriteLine(Help);
        return 0;
    default:
        Console.Error.WriteLine("Unknown command. Run tutti-mail --help to see the commands.");
        return 2;
}
