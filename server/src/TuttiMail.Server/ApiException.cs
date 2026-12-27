namespace TuttiMail.Server;

/// <summary>A refusal with a stable code, answered as <c>application/problem+json</c>.</summary>
public sealed class ApiException(int status, string code, string detail, IReadOnlyList<string>? addresses = null)
    : Exception(detail)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public IReadOnlyList<string>? Addresses { get; } = addresses;
    public TimeSpan? RetryAfter { get; init; }

    public static ApiException Invalid(string detail) => new(400, "invalid_request", detail);
    public static ApiException NotFound() => new(404, "not_found", "There is nothing with this id in your mail.");
    public static ApiException Forbidden(string detail) => new(403, "forbidden", detail);
    public static ApiException Conflict(string detail, string code = "conflict") => new(409, code, detail);
    public static ApiException Unauthenticated() => new(401, "unauthenticated", "Sign in, or send a valid app token.");
    public static ApiException TooLarge(long limit) =>
        new(413, "too_large", $"A message can be at most {limit / (1024 * 1024)} MiB, attachments included.");
    public static ApiException Unprocessable(string code, string detail, IReadOnlyList<string>? addresses = null) =>
        new(422, code, detail, addresses);
    public static ApiException Blocked(TimeSpan wait) =>
        new(429, "too_many_attempts", "Too many failed sign-ins. Wait and try again.") { RetryAfter = wait };
}
