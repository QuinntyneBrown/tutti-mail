# Installing Tutti Mail

The server computer runs Windows 11, arm64 or x64. The examples call it `mailserver`; use your own
computer's name (a PC named `M5` is reached as `m5.local`).

Automated tests run the whole of this on GitHub's Windows runners. It has not been tried on any home PC:
see [what is not tested](#what-is-not-tested).

## Install

After setup, `https://localhost:8443/` automatically signs a fresh browser into the owner account.
**This grants owner access to all users and processes on the server computer.** That includes a Tutti job or
other agent that runs on this PC, whatever its app token allows. On a shared PC, or one that runs agents,
turn it off, in an administrator window:

```powershell
New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Services\TuttiMail' -Name Environment -PropertyType MultiString -Value 'LocalAutoSignIn=false' -Force
Restart-Service TuttiMail
```

The setting survives updates. See [local sign-in](operations.md#local-sign-in) for account switching and development.

1. Download the [release](https://github.com/QuinntyneBrown/tutti-mail/releases) for your processor and unpack it: `tutti-mail-<version>-win-arm64.zip` or `…-win-x64.zip`.
   **Settings > System > About > System type** says which you have.
2. Open PowerShell in the unpacked folder and run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```

   It asks for administrator rights once, and says why. PowerShell 7 (`pwsh`) works too.
3. It prints the address, the certificate fingerprint and, the first time, a **first-run link**. Open the
   link on the server computer at once and create the owner account. **Write the fingerprint down**: you
   compare it on every other computer. Until the owner exists, anyone signed in to this PC could claim it.

### Ports

Before changing anything, the installer checks that its ports are free, and stops if not. The defaults
are HTTPS `8443` and SMTP `587`. It never uses 80 or 443 and never touches other web servers.

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Port 9443 -SmtpPort 2587
```

`-Smtp25Port 25` also accepts mail **without sign-in** from devices on your network (printers, cameras).
It is off unless you ask; `-Smtp25Port -1` turns it off again.

### What it does

| | |
| --- | --- |
| Program | `C:\Program Files\tutti-mail` (`app`, `tools`, the scripts). `tools` is added to the PATH, so new windows know `tutti-mail`. |
| Data | `C:\ProgramData\tutti-mail`: mail, accounts, keys. Only the system, administrators and the service can read it. |
| Backups | `C:\ProgramData\tutti-mail-backups`, administrators only. |
| Service | `TuttiMail` ("Tutti Mail"), under its own virtual account `NT SERVICE\TuttiMail`. Starts with Windows and restarts after a failure. |
| Certificate | The server makes its own authority. The installer trusts it on this PC. |
| Firewall | Rules in the group "Tutti Mail": the server program only, **Private** network profile, **local subnet** only. |
| Log | Warnings and errors go to the Windows Application event log, source `TuttiMail.Server`. |

If Windows calls your network **Public**, other computers cannot connect and the installer warns you.
Set the network to Private in **Settings > Network & internet**. The installer does not change it.

Running `install.ps1` again is safe: it puts the program, service and firewall rules back as they should
be and keeps your mail and settings. It will not change the version; that is `update.ps1`.

## Other computers

Each computer that reads or sends mail must trust the server's authority once. The scripts are in the
release folder, in `C:\Program Files\tutti-mail` and in the `tutti-mail-tools` client downloads. They show the authority's SHA-256 fingerprint,
**ask before trusting it**, and then test the connection. Compare every character with the fingerprint
from the server computer (also shown there at `https://localhost:8443/api/v1/setup`). If they differ,
stop.

**macOS** (needed on Tutti's computer before Tutti can send alerts or use mail):

```sh
bash trust-macos.sh mailserver.local
```

It adds the authority to your login keychain; macOS asks for your password.

**Windows**:

```powershell
powershell -ExecutionPolicy Bypass -File .\trust-windows.ps1 -Server mailserver.local
```

It trusts for your user, and Windows shows its own confirmation too. `-Machine` trusts for every user and
needs an administrator window.

Both take the port (`--port` or `-Port`), a fingerprint to insist on (`--fingerprint` or `-Fingerprint`),
and a check that changes nothing (`--check` or `-CheckOnly`).

Phones: download `https://mailserver.local:8443/api/v1/setup/ca.crt`, check the fingerprint in the
phone's certificate details, and install it as a trusted certificate authority.

To stop trusting it: on macOS delete "tutti-mail authority" in Keychain Access; on Windows delete it in
`certmgr.msc` (or `certlm.msc`), under Trusted Root Certification Authorities.

## Update

Unpack the new release and run, in its folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\update.ps1
```

It stops the service, takes a backup, replaces the program and tries the new version while it listens to
this PC only. If it is not healthy, the old program **and the backed-up data** come back, and the data as
the new version left it is kept in `C:\ProgramData\tutti-mail.failed-<time>` (delete it when you no longer
need it). The three newest update backups are kept.

A backup holds all mail and the server's private keys, unencrypted. See [operations](operations.md).

### If an update fails

The script says what happened and where the backup is. If the service is not running, run `update.ps1`
again, or `install.ps1` from the release you had. To restore by hand, in an administrator window: stop the
service, rename `C:\ProgramData\tutti-mail`, then

```powershell
& "C:\Program Files\tutti-mail\app\TuttiMail.Server.exe" restore <backup.zip> --Data=C:\ProgramData\tutti-mail
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

`install.ps1` gives the service its access to the restored folder again.

## Uninstall

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Program Files\tutti-mail\uninstall.ps1"
```

It removes the service, program, firewall rules, event log source and this PC's trust in the authority.
**Mail, keys and backups are kept**, and installing again brings them back. To delete them as well, add
`-RemoveData`; it asks you to confirm, and it cannot be undone. Other computers still trust the authority
until you remove it there.

## Building a release

On any computer with PowerShell 7, Node.js 24 and the .NET 10 SDK:

```sh
pwsh installer/build.ps1
```

`pwsh installer/build-release.ps1` also builds the client tools for macOS and Windows and `SHA256SUMS.txt`.

`build.ps1` writes `dist/release/tutti-mail-<version>-win-arm64.zip` and `…-win-x64.zip`, self-contained (the
server computer needs no .NET), with the web app and the `tutti-mail` command. The build fails unless
every program file is for the right processor, and prints each zip's SHA-256. The releases are not
code-signed.

## What is not tested

The `Installer` workflow installs, sends, reads, restarts, updates, rolls back and uninstalls on
`windows-latest` (x64) and `windows-11-arm` (arm64), with Windows PowerShell 5.1 and PowerShell 7. It
does not cover:

- the M5 computer or any other home PC, or a connection from a second computer on a real network;
- restarting Windows (only that the service is set to start with it);
- the permission prompt: CI runners already have administrator rights;
- `<computer>.local` discovery by other devices;
- the trust scripts' questions answered by a person, or macOS keychain trust.
