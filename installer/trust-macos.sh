#!/bin/bash
# Trusts a Tutti Mail server's certificate authority on this Mac, after you check its fingerprint.
set -euo pipefail

usage() {
  echo "Usage: bash trust-macos.sh <server> [--port N] [--fingerprint HEX] [--check]"
  echo "  --fingerprint  the one the server computer printed; any other is refused"
  echo "  --check        only show the fingerprint and test the connection; change nothing"
}

server=""
port=8443
expected=""
check=""
while [ $# -gt 0 ]; do
  case "$1" in
    --port) port="${2:?--port needs a number}"; shift 2 ;;
    --fingerprint) expected="${2:?--fingerprint needs a value}"; shift 2 ;;
    --check) check=1; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) usage >&2; exit 2 ;;
    *) server="$1"; shift ;;
  esac
done
if ! [[ "$server" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ && "$port" =~ ^[0-9]+$ ]]; then
  usage >&2
  exit 2
fi
url="https://$server:$port"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Not trusted yet, so only the public certificate is fetched without checking. The fingerprint is the check.
if ! curl --silent --show-error --fail --insecure --max-time 15 --output "$work/ca.crt" "$url/api/v1/setup/ca.crt"; then
  echo "Could not reach $url. Check the name, the port and that both computers are on the same network." >&2
  exit 1
fi
actual="$(openssl x509 -in "$work/ca.crt" -noout -fingerprint -sha256 | sed 's/.*=//; s/://g' | tr 'a-f' 'A-F')"
# Keep only the first certificate, the one whose fingerprint is shown.
openssl x509 -in "$work/ca.crt" -out "$work/authority.crt"

echo "Server:      $url"
echo "Authority:   $(openssl x509 -in "$work/authority.crt" -noout -subject | sed 's/^subject= *//')"
echo "Fingerprint (SHA-256): $actual"
if [ -n "$expected" ] && [ "$(echo "$expected" | tr -cd '0-9A-Fa-f' | tr 'a-f' 'A-F')" != "$actual" ]; then
  echo "The fingerprint does not match the one you gave. Do not trust this server. Nothing was changed." >&2
  exit 1
fi

# The server must hold a certificate issued by that authority.
if ! curl --silent --show-error --fail --max-time 15 --cacert "$work/authority.crt" --output /dev/null "$url/api/v1/health"; then
  echo "The server's certificate does not come from this authority. Nothing was changed." >&2
  exit 1
fi
if [ -n "$check" ]; then
  echo "Check only: the connection works with this authority. Nothing was changed."
  exit 0
fi

echo
echo "Compare it with the fingerprint shown on the server computer. Trust it only if every character matches."
printf "Type 'yes' to trust this authority: "
answer=""
read -r answer || true
if [ "$answer" != "yes" ]; then
  echo "Not trusted. Nothing was changed."
  exit 1
fi
# Your login keychain only; macOS asks for your password.
security add-trusted-cert -r trustRoot -k "$HOME/Library/Keychains/login.keychain-db" "$work/authority.crt"
curl --silent --show-error --fail --max-time 15 --output /dev/null "$url/api/v1/health"
echo "Trusted, and the connection works: $url"
