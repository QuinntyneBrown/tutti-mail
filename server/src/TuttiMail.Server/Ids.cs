using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

namespace TuttiMail.Server;

public static class Ids
{
    /// <summary>Random ids, so that nothing can be guessed from another.</summary>
    public static string New() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(16));

    public static string FileName() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));

    public static string Secret() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

    /// <summary>For tokens with 256 random bits a plain hash is enough; passwords use Argon2id.</summary>
    public static string Hash(string secret) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(secret)));

    public static long Millis(this DateTimeOffset time) => time.ToUnixTimeMilliseconds();
}
