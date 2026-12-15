#!/bin/bash
set -eu
printf 'Enter the management site origin (example https://panel.example.com): '
IFS= read -r site
if ! [[ "$site" =~ ^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?$ ]]; then
  printf 'Enter one HTTPS origin without a path or wildcard.\n' >&2
  exit 1
fi
work=$(/usr/bin/mktemp -d)
profile="$work/GeekWS-Chrome.mobileconfig"
outer=$(/usr/bin/uuidgen)
inner=$(/usr/bin/uuidgen)
cat > "$profile" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>PayloadType</key><string>Configuration</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadUUID</key><string>$outer</string>
<key>PayloadIdentifier</key><string>net.geekws.screenlink.chrome</string>
<key>PayloadDisplayName</key><string>GeekWS Chrome ScreenLink</string>
<key>PayloadContent</key><array><dict>
<key>PayloadType</key><string>com.apple.ManagedClient.preferences</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadUUID</key><string>$inner</string>
<key>PayloadIdentifier</key><string>net.geekws.screenlink.chrome.policy</string>
<key>PayloadContent</key><dict><key>com.google.Chrome</key><dict><key>Forced</key><array><dict>
<key>mcx_preference_settings</key><dict><key>WebRtcLocalIpsAllowedUrls</key><array><string>$site</string></array></dict>
</dict></array></dict></dict>
</dict></array>
</dict></plist>
XML
/usr/bin/plutil -lint "$profile"
/usr/bin/open "$profile"
printf 'Review and install the profile in System Settings, then restart Chrome.\n'
