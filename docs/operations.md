# Running the server

On Windows, [install it](install.md) as a service; the rest of this page is for running it by hand.

```sh
TuttiMail.Server [--Data=<folder>] [--Port=8443] [--SmtpPort=587] [--Smtp25Port=25] [--ComputerName=<name>]
                 [--MaxMessageBytes=26214400] [--MaxRecipients=100] [--Listen=<address>] [--webroot=<folder>]
                 [--LocalAutoSignIn=true]
```

The same names work as environment variables and in `appsettings.json`. Without `--Data` the folder is
`%ProgramData%\tutti-mail` on Windows and `~/Library/Application Support/tutti-mail` on macOS. Port 25 is
off unless `Smtp25Port` is given. Without `--Listen` the server listens on every address and refuses any
that is not private or loopback.

On first start the server makes its certificate authority. Open `https://localhost:8443` on the server
computer to create the owner. The browser warns until the authority is trusted: its certificate is at
`/api/v1/setup/ca.crt` (and `certs/ca.crt` in the data folder), and its SHA-256 fingerprint is in
`/api/v1/setup`. Check the fingerprint before trusting it on another computer.

## Local sign-in

After setup, open `https://localhost:8443/` on the server computer to go straight to the owner's
inbox. This also works with a loopback IP address. Network names and other devices still require
a password. An existing session keeps its account. Choose **Sign out** to switch accounts.
Automatic sign-in stays off for the rest of that browser session. A signed-out browser can
also go directly to `/signin`.

**Every local user and process can get owner access by default.** On a shared computer or behind
a local proxy, set `LocalAutoSignIn` to `false` before starting the server. This stops new automatic
sign-ins. End any existing sessions separately.

For local development, run `npm run watch --workspace web` from the repository root. After the
first build, start the server in another terminal from the same directory.

```sh
dotnet build server/src/TuttiMail.Server
dotnet server/src/TuttiMail.Server/bin/Debug/net10.0/TuttiMail.Server.dll --Listen=127.0.0.1 --Port=18443 --SmtpPort=15870 --Data=data --webroot=web/dist/browser
```

Open `https://127.0.0.1:18443/`. The server serves the development build and API from the same origin.
Using the IP address keeps the development cookie separate from an installation on `localhost`.

## Backup and restore

```sh
TuttiMail.Server backup <file> [--Data=<folder>]     # while the server runs
TuttiMail.Server restore <file> --Data=<empty folder>
```

`backup` never overwrites a file, and `restore` only fills an empty folder. Stop the server before pointing
it at a restored folder.

The server accepts at most 20 SMTP connections from one address (one `/64` network for IPv6) and 100 in all.

**A backup holds all mail, every password hash and the server's private keys**, including the certificate
authority's. It is not encrypted. Keep it as safe as the server: on an encrypted disk, where only you can
read it, and never in a public or shared folder. Someone with the authority's key can pose as the server
to every computer that trusts it.
