# Verify the server identity

## Overview

A certificate authority signs the certificate that identifies the mail server. The authority fingerprint is a SHA-256 digest of its public certificate.

A second computer compares that value with the one shown on the server computer before trusting the authority. The private signing key stays on the server.

## Description

`LocalAuthority.EnsureCertificates` creates the authority on first start. It issues a server certificate for the host, its `.local` name, `localhost` and both loopback addresses.

`Housekeeping` checks at startup and hourly. A leaf certificate with less than 30 days left or a missing current `.local` name triggers replacement. A renamed machine keeps its authority. The bare name appears only when the original authority covers it.

`AccountEndpoints` anonymously serves the public PEM at `GET /api/v1/setup/ca.crt` and its fingerprint at `GET /api/v1/setup`. `ConnectPage` formats the digest for comparison.

`trust-windows.ps1` and `trust-macos.sh` stop on a supplied fingerprint mismatch. Check-only mode leaves trust unchanged. Unattended Windows trust requires a supplied fingerprint.
The macOS script also refuses, changing nothing, when the server's certificate does not come from the downloaded
authority. Windows check-only stops after the fingerprint check. The Windows script tests the connection after it has added the authority.

`uninstall.ps1` removes the service, firewall rules, registered authority, tools path and program files. It keeps
mail, keys and backups unless `-RemoveData` is given; without `-Force` the operator must then type `remove`, or
nothing changes. Removing data also deletes retained backups and the data folders of failed updates.

**Implementation** · [LocalAuthority.cs](../../../../server/src/TuttiMail.Server/Certificates/LocalAuthority.cs) · [AccountEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/AccountEndpoints.cs) · [uninstall.ps1](../../../../installer/uninstall.ps1) · [trust-windows.ps1](../../../../installer/trust-windows.ps1) · [trust-macos.sh](../../../../installer/trust-macos.sh)

**Related checks** · [NetworkAndCertificateTests.cs](../../../../server/tests/TuttiMail.Server.Tests/NetworkAndCertificateTests.cs) · [windows-test.ps1](../../../../installer/test/windows-test.ps1)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-003` | `L1-001` | The server must issue its own certificates and make the public trust information available before sign-in. |
| `L2-067` | `L1-010` | Operators must control data removal. Client trust scripts must let operators verify the authority before changing trust. |

**Acceptance criteria** · [L2-003](../../../specs/L2.md#l2-003-local-certificate-identity) · [L2-067](../../../specs/L2.md#l2-067-removal-and-client-trust) · [Design index](../../README.md)

## Diagrams

### System context

A device administrator compares the downloaded certificate against a value obtained at the server.

![System context for verify the server identity](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The trust script reads public material over HTTPS. The service keeps both private keys in its data folder.

![Containers for verify the server identity](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The setup routes read the same authority that `Housekeeping` checks during renewal.

![Components for verify the server identity](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`LocalAuthority` exposes separate properties for the public PEM, its digest and the active server certificate.

![Class structure for verify the server identity](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Compare the public certificate

A mismatched fingerprint ends the operation before the script changes trust.

![Behaviour — Compare the public certificate for verify the server identity](diagrams/sequence-compare-the-public-certificate.png)

[PlantUML source](diagrams/sequence-compare-the-public-certificate.puml)

### Behaviour — Renew a server certificate

A routine check retains the authority across a change of server name.

![Behaviour — Renew a server certificate for verify the server identity](diagrams/sequence-renew-a-server-certificate.png)

[PlantUML source](diagrams/sequence-renew-a-server-certificate.puml)
