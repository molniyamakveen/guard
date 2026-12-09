# История изменений / Changelog

## 0.1.1 — 2026-12-09

### Русский

- В выпуск добавлены `guard\GuardProxy.exe` и браузерное расширение Chromium (папка `browser-extension\`). Выпуск 0.1.0 их не содержал.
- GuardProxy — локальный SOCKS5-прокси: служба Guard копирует его в `C:\ProgramData\Guard\proxy\` и держит под своими сетевыми правилами. Прокси слушает только `127.0.0.1` (порты `47916` и `47917`), сам разрешает имена через DNS-over-HTTPS (`1.1.1.1`, `9.9.9.9`) и запускается вручную.
- Расширение лежит с открытыми исходниками и ставится вручную. Тестовая страница `probe` в выпуск не входит.
- В документах описано сетевое поведение прокси: какие адреса и порты он использует и что видно в TCPView и Process Monitor.

#### Известные ограничения

- GuardProxy и расширение новые: автотесты проходят на стенде, а работа на живых сайтах под правилами Guard не проверена. У GuardProxy нет автозапуска, и без него выбранные в расширении сайты не открываются.

### English

- The release now includes `guard\GuardProxy.exe` and the Chromium browser extension (the `browser-extension\` folder). Release 0.1.0 did not contain them.
- GuardProxy is a local SOCKS5 proxy: the Guard service copies it to `C:\ProgramData\Guard\proxy\` and holds it under its network rules. The proxy listens on `127.0.0.1` only (ports `47916` and `47917`), resolves names itself over DNS-over-HTTPS (`1.1.1.1`, `9.9.9.9`), and is started manually.
- The extension ships with open source files and is installed by hand. The `probe` test page is not part of the release.
- The documents describe the proxy's network behavior: which addresses and ports it uses and what shows up in TCPView and Process Monitor.

#### Known limitations

- GuardProxy and the extension are new: automated tests pass on a test bench, but behavior on live sites under Guard rules is not verified. GuardProxy has no autostart, and without it the sites selected in the extension do not open.

## 0.1.0 — 2026-12-06 (подготовка)

### Русский

- Первый публичный выпуск Guard и GeoEmu.
- Guard применяет правила сетевой фильтрации Windows к исходящим соединениям выбранных программ. Выход через VPN работает по IPv4. При потере VPN блокировки остаются.
- Панель Guard показывает состояние защиты, позволяет менять список программ и ставить защиту на паузу.
- Заморозка процессов при потере VPN по умолчанию выключена. При включении Guard кратко возобновляет процессы с действующими сетевыми блокировками, проверяет ответ базового механизма фильтрации Windows (BFE) и может временно снять заморозку при повторных сбоях проб. После возврата VPN Guard возобновляет процессы до записи сетевых разрешений.
- Необязательный GeoEmu подменяет часовой пояс, язык и регион для подходящих нативных программ x64, запущенных через GeoEmu.
- Добавлены мастер настройки и команды установки и удаления. При удалении можно вернуть изменённым ярлыкам прямой запуск или сохранить их для восстановления позже.

#### Известные ограничения

- Соединения IPv6 для защищённых программ разрешены только внутри компьютера. Пауза снимает сетевые правила Guard.
- Встроенные исключения GeoEmu охватывают браузеры, игровые клиенты и античиты. Смена профиля действует на новые запуски.

### English

- First public release of Guard and GeoEmu.
- Guard applies Windows Filtering Platform rules to outbound connections from selected apps. VPN access uses IPv4. Block rules stay in effect when the VPN goes down.
- The Guard panel shows protection status and lets you edit the app list or pause protection.
- Process suspension on VPN loss is off by default. When enabled, Guard briefly resumes processes while network blocks stay in effect, checks whether the Windows Base Filtering Engine (BFE) is responding, and can temporarily lift suspension after repeated probe failures. When the VPN returns, Guard resumes processes before writing allow rules.
- Optional GeoEmu overrides the time zone, language, and region for eligible native x64 apps launched through GeoEmu.
- The release adds a setup wizard and commands to install and uninstall. On uninstall, you can restore modified shortcuts to launch apps directly or keep them for later restoration.

#### Known limitations

- Protected apps can use IPv6 only for loopback connections. Pausing protection removes Guard's network rules.
- Built-in GeoEmu exclusions cover browsers, game clients, and anti-cheat software. Profile changes apply to new launches.
