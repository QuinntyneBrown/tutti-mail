using System.Net;
using System.Net.Sockets;

namespace TuttiMail.Server.Network;

/// <summary>The home network only (TM-002). Forwarded-for headers are never read: there is no trusted proxy.</summary>
public static class PrivateNetwork
{
    private static readonly IPNetwork[] Allowed =
    [
        IPNetwork.Parse("127.0.0.0/8"), IPNetwork.Parse("10.0.0.0/8"), IPNetwork.Parse("172.16.0.0/12"),
        IPNetwork.Parse("192.168.0.0/16"), IPNetwork.Parse("169.254.0.0/16"),
        IPNetwork.Parse("::1/128"), IPNetwork.Parse("fc00::/7"), IPNetwork.Parse("fe80::/10"),
    ];

    public static bool Allows(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        // A link-local address carries a zone id, which is not part of the network.
        if (address.AddressFamily == AddressFamily.InterNetworkV6) address = new IPAddress(address.GetAddressBytes());
        return Allowed.Any(network => network.Contains(address));
    }

    /// <summary>
    /// What counts as one source for limits. A device can take any IPv6 address of its network, so the
    /// network (/64) counts as one.
    /// </summary>
    public static string Source(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        if (address.AddressFamily != AddressFamily.InterNetworkV6 || IPAddress.IsLoopback(address)) return address.ToString();
        var bytes = address.GetAddressBytes();
        bytes.AsSpan(8).Clear();
        return new IPAddress(bytes) + "/64";
    }

    public static bool IsLoopback(IPAddress address) =>
        IPAddress.IsLoopback(address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address);

    public static bool IsLoopbackHost(string host) =>
        host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
        || (IPAddress.TryParse(host.Trim('[', ']'), out var address) && IsLoopback(address));

    /// <summary>Against DNS rebinding: a request must name this server.</summary>
    public static bool IsOwnHost(string host, string computerName)
    {
        host = host.Trim('[', ']').TrimEnd('.');
        if (IPAddress.TryParse(host, out var address)) return Allows(address);
        return host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
            || host.Equals(computerName, StringComparison.OrdinalIgnoreCase)
            || host.Equals(computerName + ".local", StringComparison.OrdinalIgnoreCase);
    }
}

/// <summary>The address a connection comes from. Replaced only by tests.</summary>
public class ClientAddresses
{
    public virtual IPAddress Of(IPAddress actual) => actual.IsIPv4MappedToIPv6 ? actual.MapToIPv4() : actual;
}
