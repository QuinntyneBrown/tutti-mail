namespace TuttiMail.Cli;

internal sealed class UsageException(string message) : Exception(message);

/// <summary>Options with a value, flags, and the other words.</summary>
internal sealed class Options
{
    private readonly Dictionary<string, List<string>> _values = [];
    private readonly HashSet<string> _flags = [];
    public List<string> Words { get; } = [];

    public static Options Parse(string[] args, string[] valued, string[] flags)
    {
        var options = new Options();
        for (var i = 0; i < args.Length; i++)
        {
            if (args[i] == "--") { options.Words.AddRange(args[(i + 1)..]); break; }
            if (!args[i].StartsWith("--", StringComparison.Ordinal)) { options.Words.Add(args[i]); continue; }
            var name = args[i][2..];
            if (flags.Contains(name)) options._flags.Add(name);
            else if (!valued.Contains(name)) throw new UsageException($"There is no option --{name} here.");
            else if (++i >= args.Length) throw new UsageException($"--{name} needs a value.");
            else
            {
                if (!options._values.TryGetValue(name, out var list)) options._values[name] = list = [];
                list.Add(args[i]);
            }
        }
        return options;
    }

    public bool Flag(string name) => _flags.Contains(name);
    public string? Value(string name) => _values.GetValueOrDefault(name)?.Last();
    public string[] All(string name) => [.. _values.GetValueOrDefault(name) ?? []];

    public int Number(string name, int otherwise, int min, int max)
    {
        if (Value(name) is not { } text) return otherwise;
        return int.TryParse(text, out var number) && number >= min && number <= max ? number
            : throw new UsageException($"--{name} must be a number from {min} to {max}.");
    }
}
