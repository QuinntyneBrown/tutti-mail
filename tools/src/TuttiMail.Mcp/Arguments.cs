using System.Text.Json;
using System.Text.RegularExpressions;

namespace TuttiMail.Mcp;

/// <summary>Holds arguments to the schema that was published, so that a mistake is told rather than ignored.</summary>
internal static class Arguments
{
    public static string? Problem(JsonElement schema, JsonElement value, string name)
    {
        switch (schema.GetProperty("type").GetString())
        {
            case "object":
                if (value.ValueKind != JsonValueKind.Object) return $"{name} must be an object.";
                var known = schema.GetProperty("properties");
                foreach (var required in schema.TryGetProperty("required", out var list) ? list.EnumerateArray().Select(r => r.GetString()!) : [])
                    if (!value.TryGetProperty(required, out _)) return $"Give the argument {required}.";
                foreach (var property in value.EnumerateObject())
                {
                    if (!known.TryGetProperty(property.Name, out var child))
                        return $"There is no argument {property.Name}. The arguments are: {string.Join(", ", known.EnumerateObject().Select(p => p.Name))}.";
                    if (Problem(child, property.Value, property.Name) is { } problem) return problem;
                }
                return null;
            case "array":
                if (value.ValueKind != JsonValueKind.Array) return $"{name} must be a list.";
                var count = value.GetArrayLength();
                if (count < Number(schema, "minItems", 0) || count > Number(schema, "maxItems", int.MaxValue))
                    return $"{name} must have {Number(schema, "minItems", 0)} to {Number(schema, "maxItems", int.MaxValue)} items.";
                return value.EnumerateArray().Select(item => Problem(schema.GetProperty("items"), item, $"Each of {name}")).FirstOrDefault(p => p is not null);
            case "string":
                if (value.ValueKind != JsonValueKind.String) return $"{name} must be text.";
                var text = value.GetString()!;
                if (schema.TryGetProperty("enum", out var choices) && !choices.EnumerateArray().Any(c => c.GetString() == text))
                    return $"{name} must be one of: {string.Join(", ", choices.EnumerateArray().Select(c => c.GetString()))}.";
                if (text.Length < Number(schema, "minLength", 0) || text.Length > Number(schema, "maxLength", int.MaxValue))
                    return $"{name} must have {Number(schema, "minLength", 0)} to {Number(schema, "maxLength", int.MaxValue)} characters.";
                return schema.TryGetProperty("pattern", out var pattern) && !Regex.IsMatch(text, pattern.GetString()!)
                    ? $"{name} has a character that is not allowed there, such as a line break or a quote." : null;
            case "integer":
                return value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number)
                    && number >= Number(schema, "minimum", int.MinValue) && number <= Number(schema, "maximum", int.MaxValue)
                    ? null : $"{name} must be a whole number from {Number(schema, "minimum", int.MinValue)} to {Number(schema, "maximum", int.MaxValue)}.";
            case "boolean":
                return value.ValueKind is JsonValueKind.True or JsonValueKind.False ? null : $"{name} must be true or false.";
            default:
                return $"{name} has a type that is not handled.";
        }
    }

    private static int Number(JsonElement schema, string name, int otherwise) =>
        schema.TryGetProperty(name, out var value) ? value.GetInt32() : otherwise;
}
