# Guard and GeoEmu FAQ

[Частые вопросы на русском](ЧАВО.md)

## Where do I download the release and what does setup ask?

Open **Releases** in the public Guard and GeoEmu repository on GitHub. Select 0.1.0, download `Guard-0.1.0-win-x64.zip`, and verify its hash using the [installation instructions](README.en.md#install).

Connect your VPN and look for its adapter name in the wizard's list. To check names, run `Get-NetAdapter | Format-Table Name, Status, InterfaceDescription` in PowerShell. The wizard asks for the adapter name or number and which apps to protect. It offers Visual Studio Code and Telegram Desktop if found. For other apps, enter a folder or an `.exe` path. Keep the extracted folder until you have uninstalled the release.

## What is a kill switch?

While protection is active, Guard blocks the selected apps from reaching the internet if the VPN goes down. You select those apps in the wizard or panel. Other apps use their usual network settings. [What else affects access](HOW-IT-WORKS.en.md#1-what-the-apps-do).

## Why does Windows or an antivirus show a warning?

Release files without a digital code signature can trigger SmartScreen or antivirus warnings, including from Microsoft Defender. GeoEmu loads a DLL into eligible apps, which antivirus tools may flag.

If you downloaded the archive from the right release, its SHA-256 matches, and you trust the unsigned release, you can select **More info** → **Run anyway** if SmartScreen offers the choice. A Defender detection calls for a different response.

If Microsoft Defender detects a threat, stop setup. In Windows Security → Virus & threat protection → Protection history, record the detection name and time and contact the release owner. Leave protection and quarantine settings in place.

Compare the SHA-256 checksum with `SHA256SUMS.txt`. If the release notes link to a VirusTotal report for the same hash, include the link in your report. You can skip GeoEmu in the setup wizard.

## What if I lose internet access after installation or a restart?

Check that the VPN is connected and that Guard sees the correct VPN adapter. If the VPN is stuck connecting and process suspension is enabled, run `& "$env:ProgramData\Guard\Guard.exe" service-freeze --state off` in an elevated PowerShell window. Network protection remains active. Retry the VPN connection. You can restore process suspension with the same command using `--state on`. [How process suspension works](HOW-IT-WORKS.en.md#process-suspension-on-vpn-loss).

To roll back, close the protected apps and run `Удалить.cmd` from the extracted folder. If the VPN is down and a protected app is still open, Guard refuses to remove its rules. Close the app or reconnect the VPN and try again. `Удалить.cmd -Force` forces removal, which can give open protected apps direct internet access.

## How can I tell if a protected app connects through the VPN?

With the VPN connected, open the panel and select Check. The panel shows its regular connection and a separate check that uses the same rules as a protected app. Compare the public IP address from that check with the expected VPN address. In TCPView, look for connections from `GuardProbe.exe` and compare them with the panel's own check from `GuardPanel.exe`. Account for any direct exceptions you added in `directHosts`. [How to verify the rules](HOW-IT-WORKS.en.md#7-how-to-verify).

## How do I disable GeoEmu for one app?

Turn off GeoEmu for that app in the panel. The panel restores your original shortcuts and removes the shortcuts it created. Close the app and reopen it using a regular shortcut. A DLL already loaded into the running app stays there until that process ends. Manage Guard's network rules for the app separately.

## Which apps does GeoEmu skip?

GeoEmu works with eligible native x64 apps launched through GeoEmu. The executable must be listed explicitly in Guard or be in a listed folder or its subfolders. Built-in exclusions cover browsers, game clients and launchers, some games, and apps with anti-cheat software. [Full list and rules for child apps](HOW-IT-WORKS.en.md#5-geoemu).

## What are GuardProxy and the browser extension, and how do I turn them on?

GuardProxy and the extension send the sites you choose through the VPN under Guard rules. `GuardProxy.exe` is in the archive, and the Guard service copies it to `C:\ProgramData\Guard\proxy\`. It has no autostart: start it yourself. It is a console program that listens on `127.0.0.1` only (ports `47916` and `47917`). The extension is in the archive's `browser-extension` folder. Install it in `chrome://extensions`: turn on Developer mode and choose "Load unpacked". Without a running GuardProxy the selected sites do not open. This is intentional: they have no direct fallback. Both components are new, and their behavior on live sites is still being checked. [Details](HOW-IT-WORKS.en.md#2-release-components).

## How do I report a problem?

In the public repository, open Issues and choose the form labelled «Сообщить об ошибке» (Russian for “Report a bug”). Include the app version, Windows version, VPN client and adapter, what you did, and what you expected and observed. Remove IP addresses, user names, and profile paths. Share only relevant, redacted portions of configuration files.

## Why does Windows ask for approval more than once?

Guard setup registers a scheduled task and changes network filters. Choosing GeoEmu adds a prompt to write to a system folder. Removal requests administrator approval to remove GeoEmu, remove Guard protection, and clean up shared files. If you cancel a prompt, read the step name and run removal again from the same folder. [How elevated steps and logs work](HOW-IT-WORKS.en.md#4-why-windows-asks-for-administrator-rights).

## Why is the Guard icon missing after a restart?

Protection starts with Windows. The panel does not start at sign-in by default, so its tray icon appears when you open the panel. Run `C:\ProgramData\Guard\panel\GuardPanel.exe` or enable «Запускать при входе в Windows» (start at sign-in) in the tray menu.

## What remains after uninstalling?

Run `Удалить.cmd` from the extracted folder. Press Enter to restore direct shortcuts or choose «Н» to keep the shortcuts and their launcher. Run `Удалить.cmd -RestoreShortcuts` later to restore direct shortcuts. Read the report and delete the extracted folder yourself. The report lists any data belonging to other users. If it lists remaining files, close the named apps and repeat removal. [Complete removal and manual cleanup](HOW-IT-WORKS.en.md#8-complete-removal).

If the script is unavailable, [manual cleanup](HOW-IT-WORKS.en.md#manual-cleanup) starts with the installed `Guard.exe service-uninstall` command as administrator. It also lists the four folders to check after the task and rules are removed.
