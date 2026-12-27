using System.Security.Cryptography;
using System.Text;
using Konscious.Security.Cryptography;

namespace TuttiMail.Server.Accounts;

/// <summary>Argon2id (TM-012). The parameters are stored with each hash, so they can be raised later.</summary>
public static class Passwords
{
    private const int MemoryKiB = 19456;
    private const int Iterations = 2;
    // Each hash takes 19 MiB, so only a few run at once.
    private static readonly SemaphoreSlim Running = new(4);
    private static readonly Lazy<string> Nobody = new(() => Hash(Ids.Secret()));

    public static void Check(string? password)
    {
        if (password is null || password.Length is < 10 or > 256)
            throw ApiException.Unprocessable("weak_password", "A password has 10 to 256 characters.");
    }

    public static string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Derive(password, salt, MemoryKiB, Iterations);
        return $"argon2id${MemoryKiB}${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    /// <summary>With no stored hash the same work is still done, so that time does not tell whether an account exists.</summary>
    public static bool Verify(string password, string? stored)
    {
        var parts = (stored ?? Nobody.Value).Split('$');
        var hash = Derive(password, Convert.FromBase64String(parts[3]), int.Parse(parts[1]), int.Parse(parts[2]));
        return CryptographicOperations.FixedTimeEquals(hash, Convert.FromBase64String(parts[4])) && stored is not null;
    }

    private static byte[] Derive(string password, byte[] salt, int memory, int iterations)
    {
        Running.Wait();
        try
        {
            using var argon = new Argon2id(Encoding.UTF8.GetBytes(password))
            {
                Salt = salt,
                MemorySize = memory,
                Iterations = iterations,
                DegreeOfParallelism = 1,
            };
            return argon.GetBytes(32);
        }
        finally { Running.Release(); }
    }
}
