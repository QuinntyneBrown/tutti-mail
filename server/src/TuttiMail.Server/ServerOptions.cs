using System.Net;

namespace TuttiMail.Server;

/// <summary>Set by command line, environment or appsettings. The installer passes them to the service.</summary>
public sealed class ServerOptions
{
    public const int DefaultPort = 8443;
    public const int DefaultSmtpPort = 587;

    public required string Data { get; init; }
    public required int Port { get; init; }
    public required int SmtpPort { get; init; }
    /// <summary>Port 25 for devices without sign-in; 0 (the default) keeps it off (TM-004).</summary>
    public required int Smtp25Port { get; init; }
    /// <summary>Null listens on every address; the private-network guard still applies.</summary>
    public required IPAddress? Listen { get; init; }
    public required bool LocalAutoSignIn { get; init; }
    public required string ComputerName { get; init; }
    public required long MaxMessageBytes { get; init; }
    public required int MaxRecipients { get; init; }

    public static ServerOptions From(IConfiguration configuration) => new()
    {
        Data = Path.GetFullPath(configuration["Data"] ?? DefaultData()),
        Port = configuration.GetValue("Port", DefaultPort),
        SmtpPort = configuration.GetValue("SmtpPort", DefaultSmtpPort),
        Smtp25Port = configuration.GetValue("Smtp25Port", 0),
        Listen = configuration["Listen"] is { Length: > 0 } listen ? IPAddress.Parse(listen) : null,
        LocalAutoSignIn = configuration.GetValue("LocalAutoSignIn", true),
        ComputerName = configuration["ComputerName"] ?? Dns.GetHostName().Split('.')[0],
        MaxMessageBytes = configuration.GetValue("MaxMessageBytes", 25L * 1024 * 1024),
        MaxRecipients = configuration.GetValue("MaxRecipients", 100),
    };

    public static string DefaultData() => Path.Combine(
        Environment.GetFolderPath(OperatingSystem.IsWindows()
            ? Environment.SpecialFolder.CommonApplicationData
            : Environment.SpecialFolder.LocalApplicationData),
        "tutti-mail");
}
