# История изменений / Changelog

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
