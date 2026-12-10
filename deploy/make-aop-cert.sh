#!/usr/bin/env bash
# Creates the certificates for zone-level Authenticated Origin Pulls (AOP) with YOUR OWN CA.
#
# Cloudflare's shared AOP certificate is the same for every Cloudflare customer, so trusting it
# would let any other Cloudflare account reach this server. Instead:
#   certs/aop-ca.pem       private CA certificate  -> Caddy trusts only this
#   certs/aop-ca.key       private CA key          -> stays on the server, never uploaded
#   certs/aop-client.pem   client certificate      -> upload to Cloudflare (with the key below)
#   certs/aop-client.key   client private key      -> upload to Cloudflare
#
# Run again to issue a new client certificate (e.g. before it expires); the CA is kept,
# so Caddy needs no change. Then upload the new client cert + key to Cloudflare.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p certs
cd certs
umask 077

if [[ ! -f aop-ca.key || ! -f aop-ca.pem ]]; then
  echo "Creating private CA (valid 10 years)"
  openssl req -x509 -new -newkey rsa:4096 -nodes -sha256 -days 3650 \
    -subj "/O=StudyPortal/CN=StudyPortal AOP CA" \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" \
    -keyout aop-ca.key -out aop-ca.pem 2>/dev/null
else
  echo "Keeping existing private CA (aop-ca.pem)"
fi

echo "Issuing client certificate for Cloudflare (valid 2 years)"
openssl req -new -newkey rsa:2048 -nodes -sha256 \
  -subj "/O=StudyPortal/CN=Cloudflare origin pull" \
  -keyout aop-client.key -out aop-client.csr 2>/dev/null
cat > aop-client.ext <<'EOF'
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=clientAuth
EOF
openssl x509 -req -in aop-client.csr -CA aop-ca.pem -CAkey aop-ca.key -CAcreateserial \
  -sha256 -days 730 -extfile aop-client.ext -out aop-client.pem 2>/dev/null
rm -f aop-client.csr aop-client.ext

chmod 600 aop-ca.key aop-client.key
chmod 644 aop-ca.pem aop-client.pem
openssl verify -CAfile aop-ca.pem aop-client.pem
echo "Client certificate expires: $(openssl x509 -noout -enddate -in aop-client.pem | cut -d= -f2)"
echo
echo "Next: upload certs/aop-client.pem and certs/aop-client.key in Cloudflare"
echo "(SSL/TLS > Origin Server > Authenticated Origin Pulls > Zone-level > Upload certificate)."
echo "Print them with:  cat certs/aop-client.pem   and   cat certs/aop-client.key"
