# How Guard and GeoEmu work

[Русский документ](КАК-ЭТО-РАБОТАЕТ.md) · [English README](README.en.md)

## 1. What the apps do

Guard restricts outbound connections for protected apps using Windows Filtering Platform (WFP). It allows external IPv4 traffic through the selected VPN adapter and allows IPv4 and IPv6 loopback connections on the same computer. While the VPN is up, direct exceptions allow connections to specified IPv4 addresses through another interface. A protection pause removes Guard rules.

GeoEmu is optional. Apps launched under it can see the time zone, language, and region of a selected profile. The overrides apply within those apps. Your Windows settings stay in place.

Optional GuardProxy and a browser extension send the sites you choose through a local SOCKS5 proxy that runs under Guard rules. The extension is published as open source files.

The panel contacts public services to check the connection. Results stay on your computer. Guard sends no telemetry or reports to the author.

## 2. Release components

| Component | What it does | Account and permissions |
| --- | --- | --- |
| `Guard.exe` | The service monitors the VPN adapter and maintains WFP rules. Service commands change protected apps, VPN adapters, exceptions, and protection state. | The service runs as `SYSTEM`. Changing settings through a service command requires administrator rights. |
| `GuardPanel.exe` | Provides a notification-area icon, local control panel, and connection check. The archive also provides `GuardPanel-apple.exe` as an alternative appearance. The service installs `GuardPanel.exe`. | Signed-in user. Windows asks for elevation to change system protection or shared shortcuts. |
| `GuardProbe.exe` | A copy of the panel that runs under the same rules as protected apps. It tests the connection from their perspective. | The service copies it. The panel starts it as the signed-in user. |
| `GeoEmuRun.exe` | Starts when a shortcut is used and passes the chosen app to `GeoEmuLaunch.exe`. It warns if the override cannot be prepared. If it asks whether to start without the override, the default is No. It locates the installed version of Microsoft Store apps. The panel extracts this executable from its own embedded resources. | Signed-in user. Installing the copy used by shared shortcuts requires administrator rights. |
| `GeoEmuLaunch.exe` | Starts an eligible app and loads `GeoEmuHook.dll` before the app runs. | Signed-in user. |
| `GeoEmuHook.dll` | Applies profile settings to the app while the agent allows overrides. | Inside the target process, with that process's permissions. |
| `GeoEmuAgent.exe` | Reads Guard status and GeoEmu settings every 500 ms and refreshes a flag in shared memory. | Signed-in user. |
| `profiles\*.json` | Provide country, time zone, locale, keyboard layout, and other profile settings. Profiles are `au-sydney`, `de`, `gb`, `in`, `jp`, and `us-eastern`. | GeoEmu reads them from its installation directory. |
| `Установить.cmd`, `Удалить.cmd`, `install.ps1` | Entry points for setup and removal. Setup gathers settings, installs Guard, installs GeoEmu if requested, and starts the panel. | Signed-in user. Individual steps can ask for elevation. |
| `setup-config.ps1`, `guard-config.example.json`, `install-guard.ps1` | Configuration wizard, sample configuration, and Guard service setup script. | The wizard runs as the user. Service setup asks for administrator rights. |
| `install-geoemu.ps1`, `install-agent.ps1`, `set-profile.ps1` | GeoEmu setup, agent startup registration, and profile selection. | Setup requires administrator rights. Startup registration and profile selection use the user account. |
| `GuardProxy.exe` | A local SOCKS5 proxy for the browser extension. It listens on `127.0.0.1` only: SOCKS on port `47916` and `GET /status` on port `47917`. It accepts only CONNECT without a password. It resolves names itself over DNS-over-HTTPS (`https://1.1.1.1/dns-query` and `https://9.9.9.9/dns-query`) and never uses the system DNS. It refuses local and private networks. It keeps no log of visited sites. The archive carries it in `guard\`. The service copies it to `C:\ProgramData\Guard\proxy\` and holds it under the same network rules as protected apps. | Signed-in user. You start it manually: it is a console program with no autostart. Neither the installer, the service, nor the panel launches it. |
| `browser-extension\` | The "Guard для браузера" Chromium (MV3) extension. It sends selected sites through GuardProxy and shows the VPN state. The archive carries it as a folder of open source files (plain JS, HTML, and CSS, no build step). You install it by hand: turn on Developer mode in `chrome://extensions` and choose "Load unpacked". A key in `manifest.json` fixes the extension ID to `mdimjmknjgaedkalmllhpafkcppijpdn`. The installer does not touch this folder. | Inside the browser, with the extension's permissions (listed in `manifest.json`, including `proxy`, `privacy`, and access to all sites). |

The `probe` test page is still not part of the release.

GuardProxy and extension status. Both components are new. GuardProxy stage 1 is accepted: on 25.11.2026 its automated tests passed with no failures (150 checks). Not yet verified are real DoH over TLS on a live network, behavior under Guard rules and antivirus, and traffic capture. The extension was loaded into Chrome by hand. Its automated tests run against a fake proxy. Routing through the real GuardProxy, and the environment and worker overrides on live sites, are not verified. By default the proxy's list of allowed extension IDs is empty, so any browser extension can read its `/status`; the `--allowed-extension` option restricts access. While GuardProxy is not running, the sites you selected in the extension do not open: they have no direct fallback.

## 3. What appears on the computer

### System files, directories, and status

| Path or file | Who creates it and who can access it | Purpose |
| --- | --- | --- |
| `C:\ProgramData\Guard` | Permission inheritance is disabled. `SYSTEM` and Administrators have full access. The files and folders below have specific user access where stated. | Protects settings and executables that run with system privileges. |
| `C:\ProgramData\Guard\Guard.exe` | Installed by the service. Local users can read and execute it. | The panel calls Guard commands. Windows asks for elevation to change protection. |
| `C:\ProgramData\Guard\panel\GuardPanel.exe` and `C:\ProgramData\Guard\probe\GuardProbe.exe` | The service copies both files. Local users have read and execute access in both directories. Reinstalling while a copy is busy leaves the current copy in place until a later update. | Runs the panel and network probe as the user. |
| `C:\ProgramData\Guard\proxy\GuardProxy.exe` | The service copies the file if `GuardProxy.exe` sits next to `Guard.exe` (the archive includes it). Local users have read and execute access to the folder. While the proxy runs, its copy stays in place until the next install. The proxy reads optional settings from `config.json` next to the exe; setup does not create that file. | You start the proxy yourself. The service includes the file in the network rules. |
| `C:\ProgramData\Guard\public` | Local users have read and execute access. The service writes status, events, and command results. | Gives the panel and GeoEmu access to the data they need. |
| `C:\ProgramData\Guard\public\status.json` | The service refreshes it every two seconds and on changes. Local users can read it. | Records service and VPN state, adapter name, pause and suspension settings, exceptions and their addresses, protected folders and processes, and rule counts and counters. |
| `C:\ProgramData\Guard\guard.log`, `C:\ProgramData\Guard\guard.log.old`, and `C:\ProgramData\Guard\public\events.log` | The service writes the logs. Users can read the public copy. Over 1 MB, the main log is saved as `.old` and the public copy is deleted. | Event history for the panel and diagnostics. |
| `C:\ProgramData\Guard\public\last-command.json` | The service command writes it as SYSTEM or administrator. Users can read it. | Tells the panel whether the last command succeeded or why it failed. |
| `C:\ProgramData\Guard\config.json`, `config.json.new`, and `config.json.previous` | Read by SYSTEM and administrators. An elevated command replaces the configuration and saves the previous copy. | The service loads its settings here. The configuration is tied to the computer by a hash of its `MachineGuid`. |
| `C:\ProgramData\Guard\task.xml` | Written during elevated service setup. | Describes the scheduled task. |
| `C:\ProgramData\Guard\pause.txt` | An administrator command records the end of a pause lasting 1 to 1440 minutes. | Guard rules are removed for the duration of the pause and restored afterward. |
| `C:\ProgramData\Guard\frozen.txt` | The service records the processes in its suspension set. | Guard uses this file on startup to resume processes left suspended. |
| `C:\ProgramData\Guard\geoemu` | Requires administrator rights and an existing Guard installation. SYSTEM and Administrators have full access. Users and All Application Packages have read and execute access. Files inside inherit the directory permissions. | Contains `GeoEmuLaunch.exe`, `GeoEmuHook.dll`, `GeoEmuAgent.exe` when supplied, and `profiles\*.json`. User processes can read and load these files. |
| `C:\ProgramData\Guard\geoemu\settings.json` and `install-manifest.txt` | Written by the administrator. Existing settings are kept. Hashes of copied files are verified. | Stores the default profile `de` and the list of installed files with dates, source, sizes, and SHA-256 hashes. |

GeoEmu setup stops if the source and destination overlap, the destination contains a reparse point, or a running program is using a file.

### Scheduled task and filtering rules

| Object | Who manages it | What it does |
| --- | --- | --- |
| `GuardService` scheduled task | Created with administrator rights. Runs as `SYSTEM` with highest privileges. | Starts immediately and at boot. Executes `C:\ProgramData\Guard\Guard.exe service-run` with `C:\ProgramData\Guard\config.json`. It runs without a time limit and can start on battery power. On failure, the scheduler retries once a minute up to 999 times. |
| `Guard application rules` WFP sublayer | The SYSTEM service. Changes use elevated commands. | Persistent sublayer with key `5d0f1c5e-8a52-4c1b-9d7e-3f6a2b9c4e71` and weight `0x7100`. Guard registers no separate provider. Filters are on the IPv4 and IPv6 `ALE auth connect` layers, where Windows authorizes a connection. |
| Outbound block rules | The SYSTEM service. | Each protected executable has persistent IPv4 and IPv6 block rules of weight 8. These survive VPN loss, service shutdown, and a reboot. |
| Loopback allowance | The SYSTEM service. | Each protected executable has a permanent IPv4 and IPv6 loopback allowance of weight 12. An app can use it to reach its own helper processes. |
| VPN allowance | The SYSTEM service. | While an adapter is up, a temporary rule of weight 12 allows IPv4 through that interface and replies from it. These allowances disappear when the separate WFP session closes, for example on VPN loss, adapter change, or service shutdown. |
| Direct exceptions, `directHosts` | The administrator supplies the list and the service applies it. | While the VPN is up, selected apps can reach listed IPv4 addresses through any interface. The optional list can contain up to 16 names or addresses and is empty by default. |
| Rule updates | The SYSTEM service. | Protects specified executables and `.exe` files in selected directories, including subdirectories. It skips directory links. It watches changes, performs a full update every 60 seconds, and removes obsolete rules at startup. |
| Adapter selection and pause | The SYSTEM service. The user changes settings with elevation. | Checks for a matching VPN adapter every 500 ms. It accepts an exact name or up to eight name patterns. It excludes loopback and skips likely physical adapters when matching patterns. A pause removes the Guard rules and they return when it ends. |
| Process suspension, `freezeWhenVpnDown` | The SYSTEM service. Off by default. | On VPN loss, Guard suspends protected apps and briefly resumes them at regular intervals. When the VPN returns, Guard resumes them before writing allow rules. |

One configuration supports up to 64 apps and 8192 executable files. Selected directories must be at least two levels below the drive root. A `*` wildcard can appear in one path component other than the first.

### Process suspension on VPN loss

When process suspension is enabled, Guard gives suspended processes 300 ms to run every five seconds by default. Network blocks stay in effect during these windows. Guard probes the Windows Base Filtering Engine (BFE) on a separate thread while there are processes in the suspension set. After the configured number of consecutive failed probes (two by default), Guard resumes those processes if at least one resume window ended between the start of the first and last failed probes. It then holds off further suspension for 120 seconds by default.

When the VPN returns, Guard resumes processes before writing WFP allow rules. If writing fails, Guard logs `vpn-permits-failed`, tries to close the permit session, and schedules a retry for five seconds later while the VPN is up. Guard also resumes processes when suspension is disabled, protection is paused, the service shuts down normally, or its rules are removed.

An administrator edits these six optional integer settings by hand in `C:\ProgramData\Guard\config.json`:

| Setting | Default | Allowed values |
| --- | ---: | --- |
| `freezeBreathPeriodMs` | 5000 ms | 1000–60000 |
| `freezeBreathWindowMs` | 300 ms | 50–5000 |
| `freezeHoldOffSeconds` | 120 s | 10–3600 |
| `bfeProbeIntervalMs` | 3000 ms | 1000–60000 |
| `bfeProbeTimeoutMs` | 2000 ms | 500–10000 |
| `bfeProbeFailures` | 2 | 1–10 |

Twice the resume window must fit within the period. The service applies valid changes without restarting and logs `config-reloaded`. If it rejects a new configuration, it logs `config-rejected` and keeps the previous settings. Range errors name the field.

In `status.json`, `freezeBreath` contains `periodMs` and `windowMs`. `freezeBreaths` and `resumeForced` count resume windows and forced resumes. `freezeHeldUntil` is the ISO 8601 time when the hold-off ends or `null`. `freezeKeeper` is `running` or `failed`. `bfe` contains `state` (`idle`, `ok`, `failing`, or `stuck`), the check time `checkedAt`, and `error`. `processes[].frozen` means a process belongs to the suspension set, including during brief resume windows. GeoEmu continues to read the same fields.

If `freezeKeeper=failed`, Guard resumes the processes. Process suspension is available again after the service restarts.

Guard logs `frozen` when processes join the suspension set and `resumed` when processes resume after events such as VPN recovery or suspension being disabled. A `resume-forced` event gives the reason `bfe-timeout`, `bfe-hung`, `bfe-error`, or `keeper-failed`. Related events include `freeze-hold-ended`, `resume-failed`, `vpn-permits-failed`, `permits-close-failed`, `config-reloaded`, and `config-rejected`. On a separate Windows test VM, administrators can run `Guard.exe bfe-probe [--timeout-ms N]` to get the probe result as JSON. It accepts a timeout from 500 to 10000 ms and defaults to 2000 ms.

### Startup entries, shortcuts, and user files

| Path or object | Who creates or changes it | Purpose |
| --- | --- | --- |
| `GuardPanel` in `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` | The user toggles startup from the tray menu. Panel autostart is off by default. | Starts the panel when the user signs in. |
| `GeoEmuAgent` in `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` | The agent setup script runs as the user during GeoEmu setup. It can also be changed from the panel. | Starts `C:\ProgramData\Guard\geoemu\GeoEmuAgent.exe` at sign-in. |
| `%LOCALAPPDATA%\GuardPanel\GeoEmuRun.exe` | The panel extracts it as the user during shortcut sync even if GeoEmu has not been enabled for any app. | Lets a shortcut launch an app under GeoEmu. |
| User shortcuts and `%LOCALAPPDATA%\GuardPanel\shortcuts-backup` | The panel edits Desktop, Start, and taskbar shortcuts for apps whose GeoEmu launch setting is enabled. It checks every 30 seconds, starting five seconds after launch. | It backs up the shortcut and changes it to use `GeoEmuRun.exe`. If an app has no shortcut, the panel can create a Start shortcut named “<name> (GeoEmu)”. Turning GeoEmu off restores original shortcuts or removes panel-created ones. Uninstaller and updater shortcuts are skipped. |
| Shared shortcuts and `C:\Program Files\GeoEmuRun\GeoEmuRun.exe` | The panel modifies shared Desktop and Start shortcuts only on request and with UAC. Administrators can write the copy in Program Files. | Shared shortcuts for selected apps use the launcher in Program Files. |
| `%LOCALAPPDATA%\GuardPanel\geoemu-shortcuts.json` | The panel writes it as the user. | Stores app selections and panel-created shortcuts. |
| `%LOCALAPPDATA%\GuardPanel\panel-url.txt` | The panel writes it as the user. | Stores the panel address and access key for the current run. |
| `%LOCALAPPDATA%\GuardPanel\history.jsonl` and `home-ip.txt` | The panel writes them as the user. Forget deletes both files. | Stores check history and the IP seen with the VPN off. History is trimmed after 5000 entries. |
| `%LOCALAPPDATA%\GuardPanel\probe-status-*.json` and `probe-env-*.json` | The panel creates them as the user and removes them after the probe. | Exchanges status and results between the panel and probe. |
| `%LOCALAPPDATA%\GeoEmu\settings.json` | The panel or `set-profile.ps1` writes it as the user. The whole file is replaced through a temporary file. Links to other locations are rejected. | Stores the selected profile. |
| `%LOCALAPPDATA%\GeoEmu\GeoEmuHook.log`, `GeoEmuAgent.log`, `launch.log`, and `agent-state.json` | Written by the DLL, agent, and launcher in the user context. Agent and launcher logs are trimmed at 256 KB. The agent status file is replaced as a whole. The DLL logs beside itself if the user data folder is unavailable. | Launch and override diagnostics and agent status for the panel. |
| `guard\guard-config.json` and `guard-config.json.bak-<time>` in the extracted release | The wizard writes them as the user. A forced update keeps the previous configuration. | Settings from the selected apps and the network adapters the wizard detected. |
| `guard\last-run.log` in the extracted release and `%TEMP%\guard-install-<guid>.log` | The elevated Guard setup script writes `last-run.log` after the old log is removed. The parent process creates the temporary log before elevation, displays the elevated step's output, and removes the log. | Shows command output and status. |

The panel opens in Edge app mode when Edge is installed, or in the default browser. It opens the GeoEmu log folder in File Explorer. These actions run as the signed-in user.

### Named Windows objects

| Object | Permissions and context | Purpose |
| --- | --- | --- |
| `Global\VpnKillSwitch-GuardService-5d0f1c5e-8a52-4c1b-9d7e-3f6a2b9c4e71` | SYSTEM and administrator. | Runs one Guard service command at a time. |
| `Global\VpnKillSwitch-GuardLab-106d271a-ccca-41a9-880f-c501864988a8` | Administrator, for lab commands only. | Runs one lab command at a time. |
| `Local\GuardPanel-5d0f1c5e` | Signed-in user's session. | Allows one panel instance per session. |
| `Local\GuardPanel-shortcuts-5d0f1c5e` | Authenticated users, including the elevated panel. | Lets one panel instance update shortcuts at a time. |
| `Local\GeoEmuEnabled.v2` | 64 bytes of session shared memory. The user can read and write. All Application Packages have read access. | The agent publishes a flag and timestamp. The DLL treats the flag as valid for up to three seconds. |
| `Local\GeoEmuEnabled.v2.agent` and `Local\GeoEmuAgent.Stop.<8 hex>` | User session. | Allows one agent instance and lets it stop in response to a signal. |
| `Local\GeoEmuEnabled.test-<name>` and `Local\GeoEmuEnabled` | Test objects in the user session. | Isolates test flags from the live flag. Regular operation does not use the old four-byte flag. |

## 4. Why Windows asks for administrator rights

Guard setup needs administrator rights to set permissions on `C:\ProgramData\Guard`, register the scheduled task, and apply WFP filters. GeoEmu setup needs elevation to write to the protected installation directory. The panel also requests elevation for changes to protection rules and shared shortcuts. The settings wizard, regular panel, profile selection, and agent startup run under the user account.

For GeoEmu setup, GeoEmu removal and shared file cleanup, Windows elevates the same `install.ps1` through `-File`. The `-ElevatedStep` argument names one step (`geoemu-install`, `geoemu-uninstall` or `machine-cleanup`). The parent supplies an empty temporary log through `-LogFile`. The elevated process checks its name, emptiness and absence of links. The parent displays and deletes it. The command is passed as plain text.

`SYSTEM` is a built-in Windows account. Guard runs under it at boot so it can monitor the VPN and enforce rules before anyone signs in. The panel and GeoEmu can read the service status in the `public` directory as a regular user.

## 5. GeoEmu

The selected profile applies in eligible native x64 apps running under GeoEmu. To select a target, GeoEmu reads the folders and explicitly listed executables in Guard's status.

### When overrides apply

The app must have been started under GeoEmu, the profile must have loaded, and `GeoEmuAgent.exe` must signal that overrides are enabled. The agent does so when Guard is running, its status is at most 10 seconds old, the VPN adapter is connected, and Guard is not paused. Otherwise intercepted calls go through to the original Windows functions. If the agent stops refreshing the flag, overrides end within three seconds. The panel can also turn them off.

### Intercepted Windows functions

GeoEmu changes the answer to selected Windows API calls. It intercepts 49 distinct functions. Seven are intercepted in both `kernelbase.dll` and `kernel32.dll` because each DLL has a separate implementation. The hook table therefore has 56 entries.

**Time zone and time.** Calls about the current zone return the profile's zone and daylight saving rules. An explicit request for another zone keeps its usual result.

GetTimeZoneInformation, GetDynamicTimeZoneInformation, GetTimeZoneInformationForYear, EnumDynamicTimeZoneInformation, GetLocalTime, SystemTimeToTzSpecificLocalTime, SystemTimeToTzSpecificLocalTimeEx, TzSpecificLocalTimeToSystemTime, TzSpecificLocalTimeToSystemTimeEx, FileTimeToLocalFileTime, LocalFileTimeToFileTime.

**Language and locale.** Calls return the profile language, locale name, and display language. When the app explicitly changes a thread's locale, that choice is kept.

GetUserDefaultLocaleName, GetUserDefaultLCID, GetUserDefaultLangID, GetUserDefaultUILanguage, GetSystemDefaultLocaleName, GetSystemDefaultLCID, GetSystemDefaultLangID, GetSystemDefaultUILanguage, GetThreadLocale, GetUserPreferredUILanguages, LCIDToLocaleName.

**Dates, times, numbers, currency, and calendars.** Default formatting uses the profile's rules. An explicit alternative locale keeps its usual behavior. Names requested in the system language use the profile locale's native names.

GetLocaleInfoEx, GetLocaleInfoW, GetLocaleInfoA, GetDateFormatEx, GetDateFormatW, GetTimeFormatEx, GetTimeFormatW, GetNumberFormatEx, GetNumberFormatW, GetCurrencyFormatEx, GetCurrencyFormatW, GetCalendarInfoEx, GetCalendarInfoW.

**Country.** GetUserGeoID and GetUserDefaultGeoName return the profile's country identifier and code.

**System error texts.** FormatMessageW and FormatMessageA can return error messages in the profile's language when no language was requested. When there is no text in that language, they fall back to English.

**Keyboard layouts.** GetKeyboardLayout, GetKeyboardLayoutNameW, GetKeyboardLayoutNameA, GetKeyboardLayoutList, and ActivateKeyboardLayout override the layout for your actual language with the profile layout. Other layouts stay available. Calls from the Windows input components `msctf.dll` and `imm32.dll` keep their original behavior.

**Registry reads.** RegQueryValueExW, NtQueryValueKey, and NtEnumerateValueKey can override values for the system time zone, user's region and language formats, sign-in keyboard layouts, and two system language and locale settings. This changes what the app reads. The registry contents and ANSI/OEM code pages stay in place.

**Child processes.** CreateProcessW and CreateProcessInternalW determine whether a new child process should receive GeoEmu. This works independently of the override flag.

### Which apps can receive GeoEmu

- **Apps in Guard's list.** GeoEmu can load the DLL if the executable is explicitly listed in Guard or sits in a listed folder or one of its subfolders. If GeoEmu cannot read the list, it starts the app without loading the DLL.
- **Launch.** When you start an app through GeoEmu, usually via a panel-created shortcut, the launcher starts it suspended, loads the DLL, and lets it run. The Windows APIs involved are VirtualAllocEx, WriteProcessMemory, CreateRemoteThread, and LoadLibraryW. Antivirus tools may flag the same behavior when used by other software.
- **Children.** A child app must also be eligible under Guard's list and pass the built-in exclusions. Processes running with another user's token, protected or debugged processes, and non-x64 or non-executable targets run without the DLL.
- **Architecture and fallback.** GeoEmu needs a native x64 target. For 32-bit or emulated apps, or a failed DLL load, the app can run without overrides. GeoEmu reports the failure in a warning and log, and with a panel shortcut can show a message explaining it. When GeoEmu cannot prepare a launch, the shortcut can ask whether to start without overrides.
- **Built-in exclusions.** The list includes Chrome, Edge, Firefox, Brave, Opera, Vivaldi, Internet Explorer, and Yandex Browser. It also includes Steam, Epic Games, Battle.net, EA app, Ubisoft Connect, Riot Games, Valorant, League of Legends, Counter-Strike 2, and programs with EasyAntiCheat, BattlEye, FACEIT, or Vanguard. The checks use names, folders, and relevant nearby anti-cheat files. The built-in list takes precedence over the Guard list and is checked again by the DLL.
- **Existing processes.** GeoEmu does not attach to apps that were already running outside its launch chain. Target selection uses the Guard list and built-in exclusions, without a separate category of system-process exclusions. GeoEmu makes no network requests.

### How to verify GeoEmu

The panel's GeoEmu section and Process Explorer show which apps have loaded `GeoEmuHook.dll`. You can use Process Monitor to inspect file and registry operations. TCPView or Process Monitor can show network activity for `GeoEmuLaunch.exe` and `GeoEmuAgent.exe`. The panel can open the user data folder containing `GeoEmuHook.log`, `GeoEmuAgent.log`, and `launch.log`.

## 6. Network requests

The panel serves its page over HTTP on `127.0.0.1`. It prefers port `47915` and chooses a free port if that one is busy. This address is accessible only from your computer. The server checks the per-run access key and the `Host` header. The page loads resources from its local server.

Checks run when opening the page, pressing Check, and once after a VPN state change. When Auto-check is on, the open, visible page checks every 60 seconds. Auto-check is on by default. The tray icon sends no checks while the page is closed. The panel's `check` command runs a check separately and `--rep` adds an IP reputation lookup.

| Address and protocol | When used | Result |
| --- | --- | --- |
| `https://api.ipify.org`, `https://ipv4.icanhazip.com`, `https://v4.ident.me`, `https://checkip.amazonaws.com`, `https://api6.ipify.org`, `https://v6.ident.me` | Connection check. | Public IPv4 or IPv6 address. |
| `https://ipinfo.io/json` and `https://api.ipapi.is/` | Connection check. | Country and network for the public IP address. |
| `http://ip-api.com/json/?fields=status,countryCode,isp,org,as,mobile,proxy,hosting,query` | Connection check over HTTP. | Country, network operator, and proxy or hosting indicators. |
| `whoami.akamai.net` over DNS and `https://ipinfo.io/<resolver address>/json` | DNS check and location lookup for up to two resolver addresses. | Address and location of the system DNS resolver. |
| `stun.cloudflare.com`, UDP port `3478` | UDP check. The host name is resolved over DNS first. | Public address of the UDP connection. |
| `https://proxycheck.io/v2/<public IP>?vpn=1&asn=1&risk=1` | A full check, if the public IP is already known. The Check button and opening the panel both start full checks. | IP classification including VPN or proxy indicators. |
| Names listed in `directHosts` over DNS | The service queries them once a minute while the VPN is running. The list starts empty. | IPv4 addresses for direct exceptions. |
| `https://1.1.1.1/dns-query` and `https://9.9.9.9/dns-query` (DNS-over-HTTPS, POST, TCP port 443, contacted by server IP address) | `GuardProxy.exe`, only while it runs: when the browser asks the proxy to connect to a new name. Answers are cached by TTL. | The name of the site the browser opens through the proxy. Cloudflare (1.1.1.1) and Quad9 (9.9.9.9) see these requests. The proxy never uses the system DNS. |
| The address of a selected site, TCP, any port | `GuardProxy.exe`, when the browser opens a site selected in the extension. | This is the browser's own traffic: the proxy only connects to the site on its behalf. |

With Guard installed, `GuardProbe.exe` runs the external check under protected app rules. The panel runs a shorter IPv4 check for comparison. HTTP and HTTPS requests to IP and reputation services use the `User-Agent: curl/8.9.1` header. These public services see your connection's public IP, and `proxycheck.io` also receives it in the request.

Results stay on the computer for the panel and local history. The Guard service only resolves DNS names for configured direct exceptions. GeoEmu, including the profile probe in the panel, and the setup scripts make no network requests.

GuardProxy accepts connections on `127.0.0.1` only (SOCKS `47916`, status `47917`) and runs only while you have started it. The extension makes network requests itself in just two cases: it reads `http://127.0.0.1:47917/status`, and it requests `https://<site>/cdn-cgi/trace` through the proxy to show the exit address of a selected site. Neither the proxy nor the extension sends telemetry.

## 7. How to verify

1. **Files and registry.** In Process Monitor, include `Guard.exe` and `GuardPanel.exe` using the Process Name filter. For GeoEmu, add `GeoEmuAgent.exe` and the target app. Look for `WriteFile` and `RegSetValue` events and compare paths with section 3.
2. **Loaded DLLs.** Start an eligible app under GeoEmu. In Process Explorer, press `Ctrl+F` and find `GeoEmuHook.dll`. Compare the results with section 5 and the panel. A loaded DLL can remain present while the override is off.
3. **Startup entries.** In Autoruns, find `GuardService` under Scheduled Tasks. Under Logon, look for `GuardPanel` and `GeoEmuAgent`. Compare the entries and paths with section 3.
4. **Connections.** Open TCPView and press Check in the panel. Compare `GuardPanel.exe` and `GuardProbe.exe` connections (and `GuardProxy.exe`, if you started it) with section 6. For short DNS and UDP requests, use Process Monitor's network events.
5. **Windows rules.** Run `netsh wfp show filters` in an elevated PowerShell window. Open `filters.xml` and look for `Guard application rules` or the sublayer key `5d0f1c5e-8a52-4c1b-9d7e-3f6a2b9c4e71`. Compare the outbound filters, loopback allowances, and VPN interface conditions with section 3.
6. **Release integrity.** For the downloaded file, run `Get-FileHash -Algorithm SHA256 -LiteralPath .\Guard-0.1.0-win-x64.zip`. Compare `Hash` with the ZIP entry in `SHA256SUMS.txt` or in the release notes table on the Release page. Check individual extracted files against the copy of `SHA256SUMS.txt` inside the archive.
7. **Antivirus reports.** In the release notes on the Release page, find the VirusTotal row for your filename and SHA-256. Open the report if the owner has added a link and compare the report's hash with your file.

## 8. Complete removal

Keep the extracted folder until you have uninstalled the apps. Run `Удалить.cmd` from that folder and wait for the final report. Removal has five steps.

1. Under your account, stop the agent and remove its startup entry.
2. With administrator approval, remove `C:\ProgramData\Guard\geoemu`.
3. With administrator approval, remove the `GuardService` task and Guard's WFP filters and sublayer. Failure in any of the first three steps stops removal.
4. Close the panel in your session and process Desktop, Start, taskbar and configured shortcuts. Remove Guard-owned `GuardPanel` and `GeoEmuAgent` startup values and the `%LOCALAPPDATA%\GuardPanel` and `%LOCALAPPDATA%\GeoEmu` folders. Waiting for shortcut access can take up to 90 seconds. If the panel cannot stop, its folder and shortcuts are kept.
5. After UAC approval, handle shared shortcuts and remove `C:\ProgramData\Guard`, including configuration and logs, and `C:\Program Files\GeoEmuRun`. A remaining task or unrelated process running from the system folder stops cleanup. The report lists other users' profiles with Guard data.

At the shortcut prompt Enter selects “Д” (yes), equivalent to `Удалить.cmd -RestoreShortcuts`. This restores the original program, arguments and working directory and removes panel-created shortcuts. A missing target triggers a warning. A shortcut with unrecognized arguments appears in the list of leftovers.

“Н” (no) or `-KeepShortcuts` keeps the shortcuts, `GeoEmuRun.exe` and `geoemu-shortcuts.json`. This is the default without an interactive console or explicit switch. A pinned shortcut that still needs the shared launcher keeps that launcher. Run `Удалить.cmd -RestoreShortcuts` later to finish.

If the VPN is down and protected apps are running, Guard refuses to remove its rules. Earlier GeoEmu removal steps may already have finished. Close the named apps or reconnect the VPN and retry. `Удалить.cmd -Force` forces Guard to remove its rules, which can let open apps reach the internet directly.

The report lists each remaining path and the reason. The `install.ps1` exit codes are **0** for completion, **1** for a failed step or cancelled UAC, **2** for an input problem (check quarantine if `guard\Guard.exe` is missing), **4** for GeoEmu setup without Guard, **5** for incompatible switches, and **6** for incomplete cleanup. Cancelling the last UAC prompt leaves the service already removed. Close the named apps and run `Удалить.cmd` again. A busy file preserves its entire directory. Cleanup validates directory names and locations and refuses links.

### Manual cleanup

If the uninstall script is unavailable, close protected apps. Open an elevated PowerShell window and remove the Guard task and rules:

```powershell
& 'C:\ProgramData\Guard\Guard.exe' service-uninstall
```

If the command fails, resolve the error before deleting Guard's files. After it succeeds, close the panel and GeoEmu agent. Restore direct targets for shortcuts pointing to `GeoEmuRun.exe` and remove this release's `GuardPanel` and `GeoEmuAgent` entries from `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` under your account. Check for and remove the remaining folders:

- `C:\ProgramData\Guard`
- `%LOCALAPPDATA%\GuardPanel`
- `%LOCALAPPDATA%\GeoEmu`
- `C:\Program Files\GeoEmuRun`

**Delete the extracted release folder yourself**, including its `guard-config.json`.

## 9. Antivirus and GeoEmu

An antivirus may flag GeoEmu loading a DLL into another process. Unsigned files can also trigger antivirus or SmartScreen warnings.

- Compare the SHA-256 of the file or ZIP against the release checksums. Then check the matching VirusTotal report. Search by hash to find an existing report. Uploaded files become available to other VirusTotal users.
- You can skip GeoEmu when installing. Guard works on its own.
- After checking the files, you decide whether to trust them and whether to configure any local antivirus exclusion.
- To report a suspected false positive, use the antivirus vendor's sample submission form. [Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission). [Kaspersky OpenTip](https://opentip.kaspersky.com/).
