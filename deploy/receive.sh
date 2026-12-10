#!/bin/sh
set -eu
dir=/opt/pjsuite
. /etc/pjsuite/pjsuite.env
tmp=$(mktemp "$dir/pjsuite.XXXXXX")
trap 'rm -f "$tmp"' EXIT
cat >"$tmp"
[ -s "$tmp" ]
chmod 0755 "$tmp"
cp -p "$dir/pjsuite" "$dir/pjsuite.prev"
mv "$tmp" "$dir/pjsuite"
systemctl restart pjsuite
for _ in $(seq 20); do
	curl -fs "http://$PJSUITE_ADDR/api/health" >/dev/null && echo deployed && exit 0
	sleep 1
done
mv "$dir/pjsuite.prev" "$dir/pjsuite"
systemctl restart pjsuite
echo "health check failed, rolled back" >&2
exit 1
