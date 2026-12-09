# Guard and GeoEmu

Guard limits outbound connections for protected Windows apps. GeoEmu lets you choose the time zone, language, and region that eligible apps see. Download the ZIP from Releases, verify its SHA-256 checksum, connect your VPN, and run `Установить.cmd`. Guard and GeoEmu are freeware. [Read the license](LICENSE.md).

## What they do

Guard is a VPN kill switch for the apps you select. While protection is active, Guard blocks those apps from reaching the internet when the VPN goes down. Apps on the same computer can still communicate locally. Optional GeoEmu applies the selected time zone, language, and region to eligible apps.

If a protected app loses internet access, start by checking the VPN. [What to do if you lose internet access](FAQ.en.md#what-if-i-lose-internet-access-after-installation-or-a-restart).

## How they work

- Guard adds outbound connection rules for selected apps to Windows Filtering Platform (WFP).
- The service starts when Windows boots. It runs as `SYSTEM` and monitors the selected VPN adapter.
- Protected apps can use IPv4 through the VPN. Loopback connections on the same computer are allowed over IPv4 and IPv6.
- When the VPN goes down, its temporary outbound allowance disappears and the block rules remain.
- Optional process suspension on VPN loss gives suspended processes brief windows to run while network blocks stay in effect. Guard monitors the Windows Base Filtering Engine (BFE) and can temporarily lift suspension if probes fail. [How process suspension works](HOW-IT-WORKS.en.md#process-suspension-on-vpn-loss).
- Direct exceptions in `directHosts` allow connections to specified addresses while the VPN is up. The list starts empty.
- A protection pause removes Guard rules for its duration. Protection returns when the pause ends.
- The panel runs as the signed-in user and shows protection status. It compares its regular connection with a probe running under Guard rules.
- GeoEmu is optional. It changes the time zone, language, and region seen by eligible apps launched under GeoEmu.
- The agent enables overrides when Guard is running, its status is fresh, the VPN is connected, and Guard is unpaused.
- Network checks use public services. Results stay on your computer and the app sends no telemetry to the author.

[How Guard and GeoEmu work](HOW-IT-WORKS.en.md) · [FAQ](FAQ.en.md) · [Русский README](README.md)

## Requirements

- Windows 10 or 11 x64 with the built-in .NET Framework 4.x.
- Administrator rights to install the release.
- A VPN client with a separate network adapter. Guard selects the adapter by name. Testing used AmneziaVPN.

## Install

1. Open the public Guard and GeoEmu repository on GitHub. In **Releases**, select version 0.1.0 and download `Guard-0.1.0-win-x64.zip` from the assets list. [Verify its SHA-256 checksum](#verify-hashes).
2. Choose Extract All in File Explorer. Connect using your VPN client. If you still need to set up a VPN, follow your provider's instructions.
3. Run `Установить.cmd` from the extracted folder. The wizard lists adapter names and status. To check the names, run `Get-NetAdapter | Format-Table Name, Status, InterfaceDescription` in PowerShell with the VPN connected. Select the VPN adapter by name or number, then choose the apps to protect. The wizard offers Visual Studio Code and Telegram Desktop if it finds them in their usual locations. You can enter your own folder or an `.exe` path. Choose whether to install GeoEmu.

Windows asks for administrator approval to install Guard and again if you choose GeoEmu. The wizard and panel run under your account. During removal, Windows prompts for system steps, including final cleanup of shared files. [Why Windows asks for administrator rights](HOW-IT-WORKS.en.md#4-why-windows-asks-for-administrator-rights).

## Configure

Protected apps are the programs you select in the wizard or panel. Use the Guard panel to add the apps you want to protect and select VPN adapters. The release contains a sample configuration at `guard\guard-config.example.json`.

The panel starts with Windows only if you enable that option. After a restart, protection starts at boot and the tray icon appears when the panel opens. To open it manually, run `C:\ProgramData\Guard\panel\GuardPanel.exe`. To start it at sign-in, choose «Запускать при входе в Windows» in the tray menu.

## Browser extension and GuardProxy

The archive includes an optional GuardProxy and an extension for Chromium browsers. Together they send the sites you choose through the VPN under Guard rules.

- `guard\GuardProxy.exe` is a local SOCKS5 proxy. The Guard service copies it to `C:\ProgramData\Guard\proxy\` and holds it under the same network rules as protected apps. It listens on `127.0.0.1` only (SOCKS `47916`, status `47917`) and resolves names itself over DNS-over-HTTPS (`1.1.1.1` and `9.9.9.9`). It has no autostart: start it manually.
- `browser-extension\` is the extension, with open source files. Install it by hand: `chrome://extensions`, Developer mode, "Load unpacked". The Guard installer does not install it. [Details](browser-extension/README.md).
- Without a running GuardProxy, or without Guard and the VPN, the sites selected in the extension do not open: they have no direct fallback.
- Both components are new. Automated tests pass on a test bench, but behavior on live sites under Guard rules is still being checked. [What is not verified](HOW-IT-WORKS.en.md#2-release-components).
- The `probe` test page is still not part of the release.

## Uninstall

Keep the extracted folder until you have uninstalled the apps. Run `Удалить.cmd` from that folder after closing the protected apps. Press Enter to make shortcuts open their apps directly again. Choose «Н» to keep the shortcuts and the file that launches their apps. To restore direct launching later, run `Удалить.cmd -RestoreShortcuts`. Read the removal report, then delete the extracted folder yourself.

If the VPN is down and a protected app is open, Guard refuses to remove the rules. Close the app or reconnect the VPN and try again. `Удалить.cmd -Force` forces Guard to remove its rules, which can give open apps direct internet access. If the extracted folder is unavailable, see [manual cleanup](HOW-IT-WORKS.en.md#manual-cleanup).

## Windows and antivirus warnings

Windows cannot verify the publisher of an unsigned release file. SmartScreen may show a warning. Before continuing, check that you downloaded the archive from the right release and that its SHA-256 matches. If you trust the release after those checks and SmartScreen offers the choice, select **More info** → **Run anyway**. If the choice is unavailable, stop.

If Microsoft Defender detects a threat, stop setup. Open Windows Security → Virus & threat protection → Protection history, record the detection name and time, and contact the release owner. Leave protection and quarantine settings in place.

### Antivirus and GeoEmu

GeoEmu loads its DLL into eligible apps and overrides the time zone, language, and region they receive from Windows. Malicious software can also use DLL injection, so security tools may warn, delay a launch, quarantine a file, or block the DLL from loading. Release files without a digital code signature can also trigger warnings.

1. Compare the ZIP and file hashes with `SHA256SUMS.txt` and the release notes. Use `Get-FileHash <file> -Algorithm SHA256`. Run a file only if the hash matches.
2. Look up the hash on VirusTotal or upload the file. The release notes provide report links when the owner has added them. Uploaded files become available to other users of the service.
3. Read the [technical overview](HOW-IT-WORKS.en.md) for the list of intercepted functions, target apps, and ways to check with Process Monitor, Process Explorer, Autoruns, TCPView, and `netsh wfp`.
4. If you have verified the files and trust them, the decision to configure a local antivirus exclusion is yours.
5. If you prefer to avoid DLL loading in your apps, skip GeoEmu. Guard works on its own. `install.ps1` only installs GeoEmu if you choose it at the prompt or use `-WithGeoEmu`.
6. If you suspect a false positive, use the antivirus vendor's sample submission form.

## Verify hashes

Open PowerShell in the folder containing the downloaded ZIP and run this command. SHA-256 is a checksum you can use to compare your download with the published file.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Guard-0.1.0-win-x64.zip
```

Compare `Hash` with the ZIP entry in `SHA256SUMS.txt` or in the release notes table on the Release page. If the hashes differ, download the ZIP again from this release and repeat the check.

## Network endpoints

- Public IP over HTTPS — `https://api.ipify.org`, `https://ipv4.icanhazip.com`, `https://v4.ident.me`, `https://checkip.amazonaws.com`, `https://api6.ipify.org`, and `https://v6.ident.me`.
- Country and network operator — `https://ipinfo.io/json` and `https://api.ipapi.is/`. Proxy and hosting indicators — `http://ip-api.com/json/?fields=status,countryCode,isp,org,as,mobile,proxy,hosting,query`.
- System DNS — a query for `whoami.akamai.net` plus a location lookup at `https://ipinfo.io/<resolver address>/json`.
- UDP egress address — `stun.cloudflare.com` on port `3478`. The app resolves the host name over DNS first.
- Public IP reputation on a full check — `https://proxycheck.io/v2/<public IP>?vpn=1&asn=1&risk=1`.
- GuardProxy, if you started it: DNS-over-HTTPS to `https://1.1.1.1/dns-query` and `https://9.9.9.9/dns-query` for the names of sites the browser opens through the proxy, plus connections to those sites themselves.

The panel checks on opening, when you press Check, and after a VPN state change. With Auto-check enabled, it repeats every 60 seconds while the page is open and visible. The tray icon sends no checks while the page is closed. The services see the connection's public IP. `proxycheck.io` also receives that IP as part of the request. Results stay on your computer.

HTTP and HTTPS requests to IP and reputation services use the `User-Agent: curl/8.9.1` header.

The panel's `127.0.0.1:47915` address is local. The panel picks a free port if that one is busy. The Guard service only makes DNS requests for configured `directHosts` names while the VPN is running. GeoEmu and the setup scripts make no network requests.

## License and third-party components

Guard and GeoEmu are available free of charge. See [LICENSE.md](LICENSE.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
