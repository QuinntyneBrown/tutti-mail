using System.Reflection;
using Microsoft.Data.Sqlite;

namespace TuttiMail.Server.Storage;

/// <summary>
/// SQLite in WAL mode with full synchronisation: once a write returns, it survives a sudden stop. Writes
/// take turns; reads run alongside them.
/// </summary>
public sealed class Database : IDisposable
{
    private readonly string _connectionString;
    private readonly Lock _writes = new();

    public Database(string path)
    {
        _connectionString = new SqliteConnectionStringBuilder { DataSource = path, ForeignKeys = true, DefaultTimeout = 30 }.ToString();
        var exists = File.Exists(path);
        if (!exists) using (new FileStream(path, FileStore.PrivateFile(FileMode.CreateNew))) { }
        Migrate(path, exists);
    }

    public T Read<T>(Func<Sql, T> work)
    {
        using var connection = Open();
        using var transaction = connection.BeginTransaction(deferred: true);
        return work(new Sql(connection, transaction));
    }

    public T Write<T>(Func<Sql, T> work)
    {
        lock (_writes)
        {
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            var result = work(new Sql(connection, transaction));
            transaction.Commit();
            return result;
        }
    }

    public void Write(Action<Sql> work) => Write(sql => { work(sql); return 0; });

    /// <summary>A consistent copy of a database that may be in use (TM-007).</summary>
    public static void Copy(string source, string destination)
    {
        using var from = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = source, Pooling = false }.ToString());
        using var to = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = destination, Pooling = false }.ToString());
        from.Open();
        to.Open();
        from.BackupDatabase(to);
    }

    public void Dispose()
    {
        using var connection = new SqliteConnection(_connectionString);
        SqliteConnection.ClearPool(connection);
    }

    private SqliteConnection Open()
    {
        var connection = new SqliteConnection(_connectionString);
        connection.Open();
        using var pragma = connection.CreateCommand();
        pragma.CommandText = "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA fullfsync=ON; PRAGMA busy_timeout=30000;";
        pragma.ExecuteNonQuery();
        return connection;
    }

    /// <summary>Numbered SQL scripts, applied in order at start, after a backup of an existing database.</summary>
    private void Migrate(string path, bool exists)
    {
        var assembly = Assembly.GetExecutingAssembly();
        var scripts = assembly.GetManifestResourceNames()
            .Where(name => name.EndsWith(".sql", StringComparison.Ordinal))
            .Select(name => (Name: name, Number: int.Parse(name.Split('.')[^2].Split('_')[0])))
            .OrderBy(script => script.Number)
            .ToList();
        var version = Read(sql => sql.Scalar<long>("PRAGMA user_version"));
        if (version > scripts[^1].Number)
            throw new InvalidOperationException("This data folder was written by a newer version of tutti-mail.");
        var pending = scripts.Where(script => script.Number > version).ToList();
        if (pending.Count == 0) return;
        if (exists && version > 0) Copy(path, $"{path}.before-{pending[^1].Number}");
        foreach (var script in pending)
        {
            using var reader = new StreamReader(assembly.GetManifestResourceStream(script.Name)!);
            var text = reader.ReadToEnd();
            Write(sql => sql.Execute($"{text}\nPRAGMA user_version = {script.Number};"));
        }
    }
}
