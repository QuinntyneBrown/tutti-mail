using System.IO.Compression;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server;

/// <summary>
/// <c>backup &lt;file&gt;</c> and <c>restore &lt;file&gt;</c> (TM-007). A backup holds all mail and the private keys.
/// </summary>
public static partial class Commands
{
    private static readonly string[] CertificateFiles = ["ca.pfx", "ca.crt", "server.pfx"];

    [GeneratedRegex(@"^(mail\.db|messages/[0-9a-f]{32}\.eml|attachments/[0-9a-f]{32}|certs/(ca\.pfx|ca\.crt|server\.pfx))\z")]
    private static partial Regex Allowed();

    public static int Run(string[] args, TextWriter output)
    {
        if (args is not [var command and ("backup" or "restore"), var file, ..] || file.StartsWith('-'))
        {
            output.WriteLine("Use: backup <file> [--Data=<folder>]  or  restore <file> [--Data=<empty folder>]");
            return 2;
        }
        var data = ServerOptions.From(new ConfigurationBuilder().AddEnvironmentVariables().AddCommandLine(args[2..]).Build()).Data;
        try
        {
            if (command == "backup") Backup(data, Path.GetFullPath(file));
            else Restore(Path.GetFullPath(file), data);
        }
        catch (Exception exception) when (exception is IOException or InvalidDataException or UnauthorizedAccessException or SqliteException)
        {
            output.WriteLine($"Failed: {exception.Message}");
            return 1;
        }
        output.WriteLine(command == "backup"
            ? $"Backed up to {file}. It holds all mail and the server's private keys: keep it as safe as the server."
            : $"Restored into {data}.");
        return 0;
    }

    private static void Backup(string data, string file)
    {
        var database = Path.Combine(data, "mail.db");
        if (!File.Exists(database)) throw new IOException($"There is no tutti-mail data in {data}.");
        if (File.Exists(file)) throw new IOException($"{file} exists already.");
        var work = Directory.CreateTempSubdirectory("tutti-mail-backup-").FullName;
        var partial = file + ".partial";
        try
        {
            // A file can be removed between the snapshot and the copy; a new snapshot no longer names it.
            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    Write(data, database, Path.Combine(work, "mail.db"), partial);
                    break;
                }
                catch (FileNotFoundException) when (attempt < 5) { }
            }
            File.Move(partial, file);
        }
        finally
        {
            File.Delete(partial);
            Directory.Delete(work, recursive: true);
        }
    }

    private static void Write(string data, string database, string snapshot, string file)
    {
        File.Delete(snapshot);
        File.Delete(file);
        Database.Copy(database, snapshot);
        var names = new List<string>();
        using (var connection = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = snapshot, Pooling = false }.ToString()))
        {
            connection.Open();
            using var query = connection.CreateCommand();
            query.CommandText =
                "SELECT 'messages/' || file FROM messages UNION SELECT 'messages/' || file FROM submissions WHERE state = 'pending' " +
                "UNION SELECT 'attachments/' || file FROM attachments WHERE file IS NOT NULL";
            using var reader = query.ExecuteReader();
            while (reader.Read()) names.Add(reader.GetString(0));
        }
        using var stream = new FileStream(file, FileStore.PrivateFile(FileMode.CreateNew));
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
        {
            zip.CreateEntryFromFile(snapshot, "mail.db");
            foreach (var name in names) zip.CreateEntryFromFile(Path.Combine(data, name), name);
            foreach (var name in CertificateFiles)
                if (File.Exists(Path.Combine(data, "certs", name))) zip.CreateEntryFromFile(Path.Combine(data, "certs", name), "certs/" + name);
        }
        stream.Flush(flushToDisk: true);
    }

    private static void Restore(string file, string data)
    {
        if (Directory.Exists(data) && Directory.EnumerateFileSystemEntries(data).Any())
            throw new IOException($"{data} is not empty. Restore only into an empty folder.");
        using var zip = ZipFile.OpenRead(file);
        // Every name is checked before anything is written.
        if (zip.Entries.Any(entry => !Allowed().IsMatch(entry.FullName)) || zip.GetEntry("mail.db") is null)
            throw new InvalidDataException("This is not a tutti-mail backup.");
        FileStore.CreatePrivateFolder(data);
        foreach (var folder in new[] { "messages", "attachments", "certs" }) FileStore.CreatePrivateFolder(Path.Combine(data, folder));
        // The database goes last, so that a restore that was cut short does not look complete.
        foreach (var entry in zip.Entries.OrderBy(entry => entry.FullName == "mail.db"))
        {
            using var source = entry.Open();
            using var target = new FileStream(Path.Combine(data, entry.FullName), FileStore.PrivateFile(FileMode.CreateNew));
            source.CopyTo(target);
            target.Flush(flushToDisk: true);
        }
    }
}
