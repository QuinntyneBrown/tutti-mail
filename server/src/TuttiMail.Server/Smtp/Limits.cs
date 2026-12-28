using System.Buffers;
using System.IO.Pipelines;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using SmtpServer.IO;

namespace TuttiMail.Server.Smtp;

/// <summary>
/// How many connections are open, in total and per source (TM-006). Without it one device could open
/// connections until the server runs out of memory.
/// </summary>
internal sealed class ConnectionCount
{
    private const int PerSource = 20;
    private const int Total = 100;
    private readonly Dictionary<string, int> _open = [];
    private int _total;

    public bool TryAdd(string source)
    {
        lock (_open)
        {
            var mine = _open.GetValueOrDefault(source);
            if (mine >= PerSource || _total >= Total) return false;
            _open[source] = mine + 1;
            _total++;
            return true;
        }
    }

    public void Remove(string source)
    {
        lock (_open)
        {
            if (--_open[source] == 0) _open.Remove(source);
            _total--;
        }
    }
}

/// <summary>
/// A connection that ends when more arrives than the session has use for. The SMTP library keeps what it has
/// read until a line, or the message, is complete, and by itself allows a whole message before sign-in.
/// </summary>
internal sealed class LimitedPipe(ISecurableDuplexPipe inner, Func<long> limit, Action closed) : ISecurableDuplexPipe
{
    private Reader? _input;
    private int _disposed;

    // STARTTLS replaces the inner reader, so it is looked at each time.
    public PipeReader Input => _input?.Inner == inner.Input ? _input : _input = new Reader(inner.Input, limit);
    public PipeWriter Output => inner.Output;
    public bool IsSecure => inner.IsSecure;
    public SslProtocols SslProtocol => inner.SslProtocol;

    public Task UpgradeAsync(X509Certificate certificate, SslProtocols protocols, CancellationToken cancellationToken) =>
        inner.UpgradeAsync(certificate, protocols, cancellationToken);

    public void Dispose()
    {
        if (Interlocked.Exchange(ref _disposed, 1) != 0) return;
        try { inner.Dispose(); }
        finally { closed(); }
    }

    private sealed class Reader(PipeReader inner, Func<long> limit) : PipeReader
    {
        public PipeReader Inner => inner;

        private ReadResult Check(ReadResult result) =>
            result.Buffer.Length <= limit() ? result : throw new IOException("The client sent more than is accepted.");

        public override async ValueTask<ReadResult> ReadAsync(CancellationToken cancellationToken = default) =>
            Check(await inner.ReadAsync(cancellationToken));

        public override bool TryRead(out ReadResult result)
        {
            if (!inner.TryRead(out result)) return false;
            Check(result);
            return true;
        }

        public override void AdvanceTo(SequencePosition consumed) => inner.AdvanceTo(consumed);
        public override void AdvanceTo(SequencePosition consumed, SequencePosition examined) => inner.AdvanceTo(consumed, examined);
        public override void CancelPendingRead() => inner.CancelPendingRead();
        public override void Complete(Exception? exception = null) => inner.Complete(exception);
    }
}
