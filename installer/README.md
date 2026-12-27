# Installer

Windows install, update and uninstall scripts and the client trust scripts (TM-060). For people:
[docs/install.md](../docs/install.md).

```sh
pwsh installer/build.ps1      # dist/release/tutti-mail-<version>-win-<arch>.zip, for arm64 and x64
```

`test/windows-test.ps1` is the acceptance test. It changes the computer, so it runs only in CI
(`.github/workflows/installer.yml`).
