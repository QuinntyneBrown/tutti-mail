using Microsoft.Data.Sqlite;

namespace TuttiMail.Server.Storage;

/// <summary>One transaction. Values are always parameters (<c>@0</c>, <c>@1</c> …), never part of the text.</summary>
public readonly struct Sql(SqliteConnection connection, SqliteTransaction transaction)
{
    public int Execute(string text, params object?[] values)
    {
        using var command = Command(text, values);
        return command.ExecuteNonQuery();
    }

    public T? Scalar<T>(string text, params object?[] values)
    {
        using var command = Command(text, values);
        var value = command.ExecuteScalar();
        return value is null or DBNull ? default : (T)Convert.ChangeType(value, Nullable.GetUnderlyingType(typeof(T)) ?? typeof(T));
    }

    public List<T> Query<T>(string text, Func<SqliteDataReader, T> map, params object?[] values)
    {
        using var command = Command(text, values);
        using var reader = command.ExecuteReader();
        var rows = new List<T>();
        while (reader.Read()) rows.Add(map(reader));
        return rows;
    }

    public T? First<T>(string text, Func<SqliteDataReader, T> map, params object?[] values) where T : class =>
        Query(text, map, values).FirstOrDefault();

    private SqliteCommand Command(string text, object?[] values)
    {
        var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = text;
        for (var i = 0; i < values.Length; i++) command.Parameters.AddWithValue("@" + i, values[i] ?? DBNull.Value);
        return command;
    }
}

public static class SqlReading
{
    public static string? Text(this SqliteDataReader reader, int column) => reader.IsDBNull(column) ? null : reader.GetString(column);
    public static long? Number(this SqliteDataReader reader, int column) => reader.IsDBNull(column) ? null : reader.GetInt64(column);

    /// <summary>Times are stored as milliseconds since 1970, UTC.</summary>
    public static DateTimeOffset Time(this SqliteDataReader reader, int column) =>
        DateTimeOffset.FromUnixTimeMilliseconds(reader.GetInt64(column));
}
