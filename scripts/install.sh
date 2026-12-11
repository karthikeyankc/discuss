#!/usr/bin/env bash
# Installs Discuss on a Debian or Ubuntu server, or upgrades an install it made.
#
#   curl -fsSL https://github.com/karthikeyankc/discuss/releases/latest/download/install.sh | sudo DOMAIN=comments.example.com bash
#
# Settings, all optional, read from the environment:
#   DOMAIN            The address readers' browsers reach Discuss at. Caddy serves
#                     it over HTTPS with a free certificate. Point its DNS at this
#                     server first. Without it, Discuss listens on 127.0.0.1:3000
#                     for a proxy you run yourself. Leave it out on a server
#                     that already runs a web server on ports 80 and 443.
#   ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD
#                     Creates the first admin without asking, for a startup script
#                     that nobody watches. Without them, the script asks, or tells
#                     you the command to run.
#   DISCUSS_VERSION   A release tag such as v0.8.3. Defaults to the latest release.
#   DISCUSS_REPO      The Git repository to install from, for a fork. Set
#                     DISCUSS_VERSION with it.
#
# Running it again upgrades Discuss to the latest release. It keeps the settings
# in /etc/discuss/discuss.env, and copies the database to
# /var/lib/discuss/backups first.

set -euo pipefail

RELEASES="https://github.com/karthikeyankc/discuss/releases"
REPO=${DISCUSS_REPO:-https://github.com/karthikeyankc/discuss.git}
NODE_MAJOR=24
APP_DIR=/opt/discuss
DATA_DIR=/var/lib/discuss
ETC_DIR=/etc/discuss
ENV_FILE=$ETC_DIR/discuss.env
FIRST_ADMIN_FILE=$ETC_DIR/first-admin.env
SERVICE=discuss
PORT=3000

say() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nDiscuss install stopped: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "run it as root, for example with: curl ... | sudo bash"
[ -f /etc/debian_version ] || fail "this script supports Debian and Ubuntu. Pick an Ubuntu image for the server."
command -v systemctl >/dev/null || fail "systemd is needed to keep Discuss running."

case "$(uname -m)" in
    x86_64) NODE_ARCH=x64 ;;
    aarch64 | arm64) NODE_ARCH=arm64 ;;
    *) fail "this server's processor, $(uname -m), isn't supported. Use an x86-64 or ARM64 server." ;;
esac

# A web server that already holds ports 80 or 443 keeps them, since Caddy couldn't
# start beside it. That server can proxy to Discuss instead.
if [ -n "${DOMAIN:-}" ] && command -v ss >/dev/null; then
    holder=$(ss -Hltnp '( sport = :80 or sport = :443 )' 2>/dev/null | grep -o 'users:(("[^"]*"' | cut -d'"' -f2 | grep -vx caddy | sort -u | head -n 1 || true)
    [ -z "$holder" ] || fail "$holder is already using port 80 or 443 on this server. Run the script again without DOMAIN, then have $holder proxy your domain to 127.0.0.1:$PORT."
fi

export DEBIAN_FRONTEND=noninteractive

say "Installing the tools the script needs"
apt-get update -qq
apt-get install -y -qq ca-certificates curl git xz-utils openssl >/dev/null

# Node.js comes from nodejs.org, checked against its published checksums.
node_major() { command -v node >/dev/null && node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
if [ "$(node_major)" -lt 22 ]; then
    say "Installing Node.js $NODE_MAJOR"
    tmp=$(mktemp -d)
    base="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
    curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
    file=$(grep -o "node-v[0-9.]*-linux-$NODE_ARCH\.tar\.xz" "$tmp/SHASUMS256.txt" | head -n 1)
    [ -n "$file" ] || fail "couldn't find a Node.js $NODE_MAJOR download for linux-$NODE_ARCH."
    curl -fsSL "$base/$file" -o "$tmp/$file"
    (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c --status) || fail "the Node.js download didn't match its checksum."
    tar -xJf "$tmp/$file" -C /usr/local --strip-components=1 --no-same-owner
    rm -rf "$tmp"
fi
NODE=$(command -v node)
echo "Node.js $(node --version) at $NODE"

say "Finding the release to install"
if [ -z "${DISCUSS_VERSION:-}" ]; then
    DISCUSS_VERSION=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$RELEASES/latest" | sed 's#.*/tag/##')
fi
case "$DISCUSS_VERSION" in
    v[0-9]*) ;;
    *) fail "couldn't work out which release to install. Set DISCUSS_VERSION, such as v0.8.3." ;;
esac
echo "Discuss $DISCUSS_VERSION"

if ! id discuss >/dev/null 2>&1; then
    useradd --system --home-dir "$DATA_DIR" --shell /usr/sbin/nologin discuss
fi
install -d -o discuss -g discuss -m 750 "$DATA_DIR" "$DATA_DIR/backups"
install -d -o root -g discuss -m 750 "$ETC_DIR"

FRESH=1
[ -f "$DATA_DIR/discuss.db" ] && FRESH=0

if systemctl is-active --quiet "$SERVICE"; then
    say "Stopping Discuss to upgrade it"
    systemctl stop "$SERVICE"
fi
if [ "$FRESH" -eq 0 ]; then
    backup="$DATA_DIR/backups/discuss-$(date +%Y%m%d-%H%M%S).db"
    cp -p "$DATA_DIR/discuss.db" "$backup"
    echo "Copied the database to $backup"
fi

say "Getting Discuss $DISCUSS_VERSION"
if [ -d "$APP_DIR/.git" ]; then
    git -C "$APP_DIR" fetch -q --depth 1 "$REPO" tag "$DISCUSS_VERSION"
    git -C "$APP_DIR" -c advice.detachedHead=false checkout -q --force "$DISCUSS_VERSION"
else
    [ -e "$APP_DIR" ] && fail "$APP_DIR exists but wasn't installed by this script. Move it aside and run the script again."
    git -c advice.detachedHead=false clone -q --depth 1 --branch "$DISCUSS_VERSION" "$REPO" "$APP_DIR"
fi

# Small servers, such as 1 GB free tiers, can run out of memory while npm
# installs. A swap file is added only when there's little memory and no swap.
mem_mb=$(awk '/^MemTotal:/ { print int($2 / 1024) }' /proc/meminfo)
if [ "$mem_mb" -lt 2000 ] && [ -z "$(swapon --show --noheadings 2>/dev/null)" ] && [ ! -e /swapfile ]; then
    say "Adding a 1 GB swap file, since this server has ${mem_mb} MB of memory"
    if fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none; then
        chmod 600 /swapfile
        mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
    fi
fi

say "Installing its packages"
cd "$APP_DIR"
if ! npm ci --omit=dev --no-audit --no-fund --loglevel=error; then
    # The database and password libraries ship ready-built for common servers.
    # Anything else builds them from source.
    say "Building the native packages from source"
    apt-get install -y -qq build-essential python3 >/dev/null
    npm ci --omit=dev --no-audit --no-fund --loglevel=error
fi

say "Writing the settings"
setting() {
    if [ -f "$ENV_FILE" ]; then sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1; fi
}
JWT_SECRET=$(setting JWT_SECRET)
ENCRYPTION_KEY=$(setting ENCRYPTION_KEY)
APP_URL=$(setting APP_URL)
[ -n "$JWT_SECRET" ] || JWT_SECRET=$(openssl rand -hex 32)
[ -n "$ENCRYPTION_KEY" ] || ENCRYPTION_KEY=$(openssl rand -hex 32)
[ -n "${DOMAIN:-}" ] && APP_URL="https://$DOMAIN"
umask 027
{
    echo "# Written by Discuss's install script. Running the script again keeps these values."
    echo "NODE_ENV=production"
    echo "HOST=127.0.0.1"
    echo "PORT=$PORT"
    echo "DB_PATH=$DATA_DIR/discuss.db"
    echo "JWT_SECRET=$JWT_SECRET"
    echo "ENCRYPTION_KEY=$ENCRYPTION_KEY"
    [ -n "$APP_URL" ] && echo "APP_URL=$APP_URL"
    # Anything else added by hand, such as TRUST_PROXY or rate limits, is kept.
    [ -f "$ENV_FILE" ] && grep -vE '^(#|NODE_ENV=|HOST=|PORT=|DB_PATH=|JWT_SECRET=|ENCRYPTION_KEY=|APP_URL=)' "$ENV_FILE" | grep -v '^$' || true
} > "$ENV_FILE.new"
mv "$ENV_FILE.new" "$ENV_FILE"
chown root:discuss "$ENV_FILE"
chmod 640 "$ENV_FILE"

if [ -n "${ADMIN_USERNAME:-}${ADMIN_EMAIL:-}${ADMIN_PASSWORD:-}" ]; then
    # Read at the next start, then deleted below. Discuss only uses it while
    # there's no admin, so it never changes an existing account.
    printf 'ADMIN_USERNAME=%s\nADMIN_EMAIL=%s\nADMIN_PASSWORD=%s\n' "${ADMIN_USERNAME:-}" "${ADMIN_EMAIL:-}" "${ADMIN_PASSWORD:-}" > "$FIRST_ADMIN_FILE"
    chown root:discuss "$FIRST_ADMIN_FILE"
    chmod 640 "$FIRST_ADMIN_FILE"
fi
umask 022

say "Setting up the service"
cat > /etc/systemd/system/$SERVICE.service <<EOF
[Unit]
Description=Discuss comment server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=discuss
Group=discuss
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
EnvironmentFile=-$FIRST_ADMIN_FILE
ExecStart=$NODE src/server.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA_DIR

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable -q "$SERVICE"
started=$(date '+%Y-%m-%d %H:%M:%S')
systemctl restart "$SERVICE"

for _ in $(seq 1 30); do
    curl -fsS "http://127.0.0.1:$PORT/api/version" >/dev/null 2>&1 && break
    journalctl -u "$SERVICE" --since "$started" --no-pager -q 2>/dev/null | grep -q 'FATAL' && break
    sleep 1
done
rm -f "$FIRST_ADMIN_FILE"
if ! curl -fsS "http://127.0.0.1:$PORT/api/version" >/dev/null 2>&1; then
    systemctl stop "$SERVICE" || true
    journalctl -u "$SERVICE" --since "$started" --no-pager -q | grep -E 'FATAL|Error' | tail -n 5 >&2 || true
    fail "Discuss didn't start. The log above says why. Fix it and run the script again."
fi
echo "Discuss is running on 127.0.0.1:$PORT"

# Opens the web ports in the server's own firewall. Ubuntu images on Oracle Cloud
# reject them by default. The cloud provider's firewall is separate.
open_ports() {
    if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q '^Status: active'; then
        ufw allow 80/tcp >/dev/null
        ufw allow 443/tcp >/dev/null
        echo "Opened ports 80 and 443 in ufw"
    elif command -v iptables >/dev/null && iptables -S INPUT 2>/dev/null | grep -q -- '-j REJECT'; then
        for port in 443 80; do
            if ! iptables -C INPUT -p tcp -m state --state NEW --dport "$port" -j ACCEPT 2>/dev/null; then
                line=$(iptables -L INPUT --line-numbers -n | awk '/REJECT/ { print $1; exit }')
                iptables -I INPUT "$line" -p tcp -m state --state NEW --dport "$port" -j ACCEPT
            fi
        done
        command -v netfilter-persistent >/dev/null && netfilter-persistent save >/dev/null 2>&1 || true
        echo "Opened ports 80 and 443 in iptables"
    fi
}

if [ -n "${DOMAIN:-}" ]; then
    say "Serving https://$DOMAIN with Caddy"
    if ! command -v caddy >/dev/null; then
        apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https gnupg >/dev/null
        curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
        curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
        chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
        apt-get update -qq
        apt-get install -y -qq caddy >/dev/null
    fi
    printf '%s {\n\treverse_proxy 127.0.0.1:%s\n}\n' "$DOMAIN" "$PORT" > /etc/caddy/discuss.caddy
    # The package's sample Caddyfile serves a placeholder page, so it's replaced.
    # A Caddyfile someone wrote keeps its sites and gains an import.
    if grep -q 'The Caddyfile is an easy way to configure your Caddy web server' /etc/caddy/Caddyfile 2>/dev/null; then
        echo 'import /etc/caddy/discuss.caddy' > /etc/caddy/Caddyfile
    elif ! grep -q 'import /etc/caddy/discuss.caddy' /etc/caddy/Caddyfile 2>/dev/null; then
        printf '\nimport /etc/caddy/discuss.caddy\n' >> /etc/caddy/Caddyfile
    fi
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || fail "the Caddy configuration in /etc/caddy didn't validate."
    systemctl reload caddy 2>/dev/null || systemctl restart caddy
    open_ports
fi

# True when the database already has an admin.
has_admin() {
    runuser -u discuss -- "$NODE" -e '
        const Database = require(process.argv[1]);
        const db = new Database(process.argv[2], { readonly: true, fileMustExist: true });
        process.exit(db.prepare("SELECT COUNT(*) AS n FROM admins").get().n > 0 ? 0 : 1);
    ' "$APP_DIR/node_modules/better-sqlite3" "$DATA_DIR/discuss.db" 2>/dev/null
}

if ! has_admin; then
    if [ -r /dev/tty ] && { : < /dev/tty; } 2>/dev/null; then
        say "Creating your admin account"
        (cd "$APP_DIR" && runuser -u discuss -- "$NODE" --env-file="$ENV_FILE" src/setup.js < /dev/tty) || echo "Run the command below to try again."
    fi
fi

URL=${APP_URL:-http://127.0.0.1:$PORT}
cat <<EOF

Discuss $DISCUSS_VERSION is installed.

  Dashboard:  $URL/admin
  Settings:   $ENV_FILE
  Database:   $DATA_DIR/discuss.db
  Logs:       journalctl -u $SERVICE -f

To create or reset an admin:
  cd $APP_DIR && sudo runuser -u discuss -- $NODE --env-file=$ENV_FILE src/setup.js
  (add  -- --reset <username>  to set a new password)

To upgrade later, run this script again.
EOF
if [ -n "${DOMAIN:-}" ]; then
    echo
    echo "If https://$DOMAIN doesn't load, check that its DNS points at this server and that"
    echo "your cloud provider's firewall allows ports 80 and 443."
fi
