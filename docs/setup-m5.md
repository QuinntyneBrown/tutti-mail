# Set up Tutti Mail on M5

Copy and paste, top to bottom. `M5` is the Windows PC that serves the mail. The Mac is where Tutti runs.
Run `hostname` on the PC: if it is not `M5`, put its name wherever you see `m5.local`.

On fresh GitHub runners (x64 and arm64), the release check ran the download block of step 1 and the block of
step 2 as written, installed and uninstalled with the commands here (uninstalling with `-Force`), and made
the accounts through the API instead of the web pages. A macOS runner ran the download block of step 4.
**Nothing here has been run on M5. The network, certificate trust, Tutti and Mac undo steps have not been
tried on any computer.**

## 1. Download, verify and install on M5

Open **Terminal (Admin)** or **PowerShell (Administrator)**. Stay in this window until step 2 is done.

<!-- smoke: download -->
```powershell
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $version = '1.0.0'
    $arch = @{ ARM64 = 'arm64'; AMD64 = 'x64' }[(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').PROCESSOR_ARCHITECTURE]
    $zip = "tutti-mail-$version-win-$arch.zip"
    $from = "https://github.com/QuinntyneBrown/tutti-mail/releases/download/v$version"
    New-Item -ItemType Directory -Force "$env:USERPROFILE\Downloads\tutti-mail" | Out-Null
    Set-Location "$env:USERPROFILE\Downloads\tutti-mail"
    Invoke-WebRequest "$from/$zip" -OutFile $zip -UseBasicParsing
    Invoke-WebRequest "$from/SHA256SUMS.txt" -OutFile SHA256SUMS.txt -UseBasicParsing
    $expected = ((Select-String -Path SHA256SUMS.txt -SimpleMatch "  $zip").Line -split ' ')[0]
    $actual = (Get-FileHash $zip -Algorithm SHA256).Hash
    if ($actual -ne $expected) { throw "The checksum of $zip does not match. Do not install it." }
    Write-Host "Checksum OK: $actual"
    Expand-Archive $zip -DestinationPath . -Force
    Set-Location "tutti-mail-$version-win-$arch"
}
```

The releases are not code-signed. To check against a second source, compare the value after `Checksum OK`
with the one in the [release notes](https://github.com/QuinntyneBrown/tutti-mail/releases/tag/v1.0.0).

Other computers can only connect if Windows calls your network **Private**. Look, and change it only if this
is your home network:

```powershell
Get-NetConnectionProfile | Format-Table Name, InterfaceAlias, NetworkCategory
Get-NetConnectionProfile | Where-Object NetworkCategory -eq 'Public' | Set-NetConnectionProfile -NetworkCategory Private
```

Install:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

It prints the address and the **certificate fingerprint (SHA-256)**. Write the fingerprint down.

## 2. Turn off password-free sign-in on M5

By default every program on M5, Tutti jobs included, can sign in as the owner without a password. Turn
that off if M5 runs agents, or other people use it. Recommended:

<!-- smoke: signin-off -->
```powershell
New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Services\TuttiMail' -Name Environment -PropertyType MultiString -Value 'LocalAutoSignIn=false' -Force | Out-Null
Restart-Service TuttiMail
```

## 3. Create the accounts

On M5, open <https://localhost:8443/>.

1. **Set up your mail:** your name `Quinntyne`, address `quinntyne`, domain `home.arpa`, and a password of
   10 characters or more. Press **Create my mail server**, then **Open my inbox**.
2. Open <https://localhost:8443/people>. Press **Add a person**: name `Tutti`, address `tutti`, another
   password. Press **Add person**.

## 4. Trust the certificate on this Mac

In Terminal on the Mac. First the client tools, checked against the release:

<!-- smoke: mac-download -->
```sh
(
  set -e
  version=1.0.0
  arch=$([ "$(uname -m)" = arm64 ] && echo arm64 || echo x64)
  file="tutti-mail-tools-$version-macos-$arch.tar.gz"
  from="https://github.com/QuinntyneBrown/tutti-mail/releases/download/v$version"
  mkdir -p "$HOME/Downloads/tutti-mail" "$HOME/Tools"
  cd "$HOME/Downloads/tutti-mail"
  curl -fL -o "$file" "$from/$file"
  curl -fL -o SHA256SUMS.txt "$from/SHA256SUMS.txt"
  grep "  $file\$" SHA256SUMS.txt | shasum -a 256 -c -
  tar -xzf "$file" -C "$HOME/Tools"
  "$HOME/Tools/tutti-mail-tools/tutti-mail" --version
)
```

Then trust the server. Type the fingerprint from step 1 when asked; a different one is refused. It asks
you to type `yes`, and macOS asks for your password.

```sh
printf 'Fingerprint from M5: '; read -r fingerprint
bash ~/Tools/tutti-mail-tools/trust-macos.sh m5.local --fingerprint "$fingerprint"
```

Keep a copy of the certificate for the mail tools. The last line must show the same fingerprint:

```sh
curl -fsSk -o ~/Tools/tutti-mail-tools/ca.crt https://m5.local:8443/api/v1/setup/ca.crt
openssl x509 -in ~/Tools/tutti-mail-tools/ca.crt -noout -fingerprint -sha256
```

If `m5.local` is not found, check that both computers are on the same network and that M5's network is
Private (step 1). The certificate names `m5.local`, so an IP address will not work.

## 5. Add the tool server and sign-in in Tutti

1. On the Mac, open <https://m5.local:8443/> and sign in as `tutti@home.arpa`. Open
   <https://m5.local:8443/apps>, press **New token**, name it `Tutti jobs`, tick **Read**, **Send** and
   **Organise**, press **Create token** and copy it. It is shown once.
2. Print the values you will need:

   ```sh
   echo "Command:        \"$HOME/Tools/tutti-mail-tools/tutti-mail\" mcp"
   echo "TMAIL_CA_FILE:  $HOME/Tools/tutti-mail-tools/ca.crt"
   ```

3. In Tutti, **Settings → Job access → Add sign-in**. Name `Mail`. Add three values with **Add value**, then
   **Save**. No workflow needs ticking.

   | Variable | Value |
   | --- | --- |
   | `TMAIL_URL` | `https://m5.local:8443` |
   | `TMAIL_TOKEN` | the token |
   | `TMAIL_CA_FILE` | the path printed above |

4. **Add tool server.** Name `Mail`, **Command or address** the command printed above, **Sign-in** `Mail`.
   Press **Test connection**: it should show eight tools. Press **Save**.

## 6. Send a test in each direction

1. **To Tutti.** In the web app on M5, signed in as `quinntyne@home.arpa`, press **Write**. To
   `tutti@home.arpa`, subject `Hello Tutti`, any words. **Send**.
2. On the Mac, fetch the test workflow:

   ```sh
   curl -fL -o ~/Downloads/tutti-mail/mail-test.workflow.json https://raw.githubusercontent.com/QuinntyneBrown/tutti-mail/main/examples/mail-test.workflow.json
   ```

3. In Tutti, **Jobs → Workflows → Upload workflow**, choose that file, **Save**, and run it.
4. **From Tutti.** Your inbox gets `Hello from Tutti`, and `Re: Hello Tutti` with "Got it".

To send Tutti's workflow alerts through M5 as well, sign in as `quinntyne@home.arpa`, make a token with
**Send** only, and put it in Tutti's **Email settings**: address and username `quinntyne@home.arpa`, host
`m5.local`, port `587`. See [mail for Tutti](tutti.md#send-tuttis-workflow-alerts-through-the-server).

## Undo everything

**In Tutti:** delete the workflow **Mail test**; under **Settings → Job access** remove the tool server
`Mail` and delete the sign-in `Mail`; clear the email settings if you set them.

**On the Mac:**

```sh
security remove-trusted-cert ~/Tools/tutti-mail-tools/ca.crt &&
  security delete-certificate -Z "$(openssl x509 -in ~/Tools/tutti-mail-tools/ca.crt -noout -fingerprint -sha1 | sed 's/.*=//; s/://g')" \
    ~/Library/Keychains/login.keychain-db
rm -rf ~/Tools/tutti-mail-tools ~/Downloads/tutti-mail
```

**On M5**, in an administrator window. **This deletes all mail, accounts, keys and backups for good**; it
asks you to type `remove`. Leave out `-RemoveData` to keep them.

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Program Files\tutti-mail\uninstall.ps1" -RemoveData
```

Then remove the download:

```powershell
Set-Location $env:USERPROFILE
Remove-Item -Recurse -Force "$env:USERPROFILE\Downloads\tutti-mail"
```

If you changed the network to Private in step 1 and want it back:
`Set-NetConnectionProfile -InterfaceAlias '<name from the table>' -NetworkCategory Public`.
Other devices that trusted the certificate still do until you remove it there.
