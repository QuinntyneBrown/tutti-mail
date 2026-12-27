# Running the server

On Windows, [install it](install.md) as a service; the rest of this page is for running it by hand.

```sh
TuttiMail.Server [--Data=<folder>] [--Port=8443] [--SmtpPort=587] [--Smtp25Port=25] [--ComputerName=<name>]
                 [--MaxMessageBytes=26214400] [--MaxRecipients=100] [--Listen=<address>] [--webroot=<folder>]
```

The same names work as environment variables and in `appsettings.json`. Without `--Data` the folder is
`%ProgramData%\tutti-mail` on Windows and `~/Library/Application Support/tutti-mail` on macOS. Port 25 is
off unless `Smtp25Port` is given. Without `--Listen` the server listens on every address and refuses any
that is not private or loopback.

On first start the server makes its certificate authority. Open `https://localhost:8443` on the server
computer to create the owner. The browser warns until the authority is trusted: its certificate is at
`/api/v1/setup/ca.crt` (and `certs/ca.crt` in the data folder), and its SHA-256 fingerprint is in
`/api/v1/setup`. Check the fingerprint before trusting it on another computer.

## Backup and restore

```sh
TuttiMail.Server backup <file> [--Data=<folder>]     # while the server runs
TuttiMail.Server restore <file> --Data=<empty folder>
```

`backup` never overwrites a file, and `restore` only fills an empty folder. Stop the server before pointing
it at a restored folder.

**A backup holds all mail, every password hash and the server's private keys**, including the certificate
authority's. It is not encrypted. Keep it as safe as the server: on an encrypted disk, where only you can
read it, and never in a public or shared folder. Someone with the authority's key can pose as the server
to every computer that trusts it.
