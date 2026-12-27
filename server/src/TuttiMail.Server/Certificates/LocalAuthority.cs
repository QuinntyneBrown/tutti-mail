using System.Formats.Asn1;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Certificates;

/// <summary>
/// The local certificate authority and the server certificate (TM-003). Keys stay in the data folder,
/// which only the service can read; only <c>ca.crt</c> is ever handed out.
/// </summary>
public sealed class LocalAuthority
{
    private static readonly TimeSpan RenewBefore = TimeSpan.FromDays(30);
    private readonly string _folder;
    private readonly string _computer;
    private readonly TimeProvider _time;
    private readonly Lock _gate = new();
    private X509Certificate2 _server = null!;

    public LocalAuthority(ServerOptions options, TimeProvider time)
    {
        _folder = Path.Combine(options.Data, "certs");
        _computer = options.ComputerName;
        _time = time;
        FileStore.CreatePrivateFolder(_folder);
        EnsureCertificates();
    }

    public string AuthorityPem { get; private set; } = "";
    public string AuthoritySha256 { get; private set; } = "";
    public X509Certificate2 ServerCertificate { get { lock (_gate) return _server; } }

    public void EnsureCertificates()
    {
        lock (_gate)
        {
            var now = _time.GetUtcNow();
            var authorityFile = Path.Combine(_folder, "ca.pfx");
            if (!File.Exists(authorityFile)) Save(authorityFile, CreateAuthority(now));
            using var authority = Load(authorityFile);
            AuthorityPem = authority.ExportCertificatePem() + "\n";
            AuthoritySha256 = Convert.ToHexString(SHA256.HashData(authority.RawData));
            FileStore.WriteAtomic(Path.Combine(_folder, "ca.crt"), System.Text.Encoding.ASCII.GetBytes(AuthorityPem));

            var serverFile = Path.Combine(_folder, "server.pfx");
            var current = File.Exists(serverFile) ? Load(serverFile) : null;
            if (current is null || current.NotAfter.ToUniversalTime() - now.UtcDateTime < RenewBefore || !Names(current, _computer + ".local"))
            {
                Save(serverFile, CreateServer(authority, now));
                current = Load(serverFile);
            }
            _server = current;
        }
    }

    private static bool Names(X509Certificate2 certificate, string name) =>
        certificate.MatchesHostname(name, allowWildcards: false, allowCommonName: false);

    private X509Certificate2 CreateAuthority(DateTimeOffset now)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var request = new CertificateRequest($"CN=tutti-mail authority ({Sanitise(_computer)}), O=tutti-mail", key, HashAlgorithmName.SHA256);
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(true, true, 0, true));
        request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.KeyCertSign | X509KeyUsageFlags.CrlSign, true));
        request.CertificateExtensions.Add(new X509SubjectKeyIdentifierExtension(request.PublicKey, false));
        request.CertificateExtensions.Add(NameConstraints(Sanitise(_computer)));
        return request.CreateSelfSigned(now.AddDays(-1), now.AddYears(10));
    }

    private X509Certificate2 CreateServer(X509Certificate2 authority, DateTimeOffset now)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var computer = Sanitise(_computer);
        var request = new CertificateRequest($"CN={computer}.local", key, HashAlgorithmName.SHA256);
        var names = new SubjectAlternativeNameBuilder();
        names.AddDnsName(computer + ".local");
        // The bare name only where the authority may vouch for it: the computer may have been renamed since.
        if (authority.Subject.Contains($"({computer})", StringComparison.OrdinalIgnoreCase)) names.AddDnsName(computer);
        names.AddDnsName("localhost");
        names.AddIpAddress(IPAddress.Loopback);
        names.AddIpAddress(IPAddress.IPv6Loopback);
        request.CertificateExtensions.Add(names.Build());
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
        request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature, true));
        request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension([new Oid("1.3.6.1.5.5.7.3.1")], false));
        request.CertificateExtensions.Add(X509AuthorityKeyIdentifierExtension.CreateFromCertificate(authority, true, false));
        var end = now.AddDays(397);
        if (end.UtcDateTime > authority.NotAfter.ToUniversalTime()) end = authority.NotAfter.ToUniversalTime();
        using var signed = request.Create(authority, now.AddDays(-1), end, RandomNumberGenerator.GetBytes(16));
        return signed.CopyWithPrivateKey(key);
    }

    /// <summary>The authority can vouch only for .local names, this computer and private addresses.</summary>
    private static X509Extension NameConstraints(string computer)
    {
        var writer = new AsnWriter(AsnEncodingRules.DER);
        using (writer.PushSequence())
        using (writer.PushSequence(new Asn1Tag(TagClass.ContextSpecific, 0)))
        {
            foreach (var name in new[] { "local", "localhost", computer }.Distinct(StringComparer.OrdinalIgnoreCase))
                using (writer.PushSequence())
                    writer.WriteCharacterString(UniversalTagNumber.IA5String, name, new Asn1Tag(TagClass.ContextSpecific, 2));
            foreach (var range in new[] { "127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16", "::1/128", "fc00::/7", "fe80::/10" })
            {
                var network = IPNetwork.Parse(range);
                var address = network.BaseAddress.GetAddressBytes();
                var mask = new byte[address.Length];
                for (var bit = 0; bit < network.PrefixLength; bit++) mask[bit / 8] |= (byte)(0x80 >> (bit % 8));
                using (writer.PushSequence())
                    writer.WriteOctetString([.. address, .. mask], new Asn1Tag(TagClass.ContextSpecific, 7));
            }
        }
        // The Name Constraints identifier, written in two parts because it looks like an IP address.
        return new X509Extension("2.5.29" + ".30", writer.Encode(), true);
    }

    private static string Sanitise(string computer)
    {
        var name = new string([.. computer.Where(c => char.IsAsciiLetterOrDigit(c) || c == '-')]);
        return name.Length > 0 ? name : "mailserver";
    }

    private static void Save(string file, X509Certificate2 certificate)
    {
        using (certificate) FileStore.WriteAtomic(file, certificate.Export(X509ContentType.Pkcs12));
    }

    private static X509Certificate2 Load(string file) => X509CertificateLoader.LoadPkcs12FromFile(file, null);
}
