# Guard для браузера — расширение Chromium (MV3)

Расширение направляет выбранные вами сайты через GuardProxy (локальный SOCKS5-прокси из комплекта Guard) и показывает в окне расширения состояние VPN. Остальные сайты идут как обычно. Это исходники: в папке обычные JS-, HTML- и CSS-файлы без сборки.

Состояние: расширение и GuardProxy новые, проверены автотестами на стенде с поддельным прокси. На живых сайтах и под правилами Guard их проверка продолжается. Они подходят для тех, кто готов разобраться сам.

## Что нужно

- Guard из архива выпуска: он кладёт `GuardProxy.exe` в `C:\ProgramData\Guard\proxy\` и держит его под теми же сетевыми правилами, что и защищённые программы.
- Запущенный GuardProxy. Автозапуска у него нет: запускайте `C:\ProgramData\Guard\proxy\GuardProxy.exe` сами (консольная программа; прокси слушает только `127.0.0.1`, порты 47916 и 47917).
- Chromium-совместимый браузер (Chrome, Edge и подобные), версия 119 или новее.

Без запущенного GuardProxy, а также без Guard и VPN выбранные сайты не откроются: так задумано, прямого выхода для них нет.

## Как загрузить

1. Откройте `chrome://extensions` (в Edge `edge://extensions`).
2. Включите «Режим разработчика».
3. Нажмите «Загрузить распакованное расширение» и выберите эту папку (`browser-extension`).
4. ID расширения всегда `mdimjmknjgaedkalmllhpafkcppijpdn`: его задаёт публичный ключ в `manifest.json`. По этому ID при желании можно ограничить доступ к `/status` прокси (параметр `--allowed-extension`).

Затем в окне расширения или на странице настроек добавьте сайты, которые должны идти через Guard.

## Что делает

- Для выбранных сайтов (домен и поддомены) ставит настройку прокси PAC без запасного `DIRECT`: если GuardProxy остановлен, страница не загрузится, а не пойдёт напрямую.
- Читает состояние прокси и VPN у GuardProxy: `http://127.0.0.1:47917/status`.
- Для выбранного сайта показывает адрес выхода: запрашивает `https://<сайт>/cdn-cgi/trace` через прокси.
- Включает защиту WebRTC от утечки адреса и подменяет в выбранных сайтах часовой пояс, язык и геолокацию по профилю. Подмену в воркерах и Service Worker смотрите в настройках; в первой версии у неё есть известные ограничения.

Телеметрии нет; расширение ничего не отправляет автору.

## English

Guard for the browser is a Chromium (Manifest V3) extension that routes the sites you choose through GuardProxy, the local SOCKS5 proxy shipped in the Guard release zip, and shows the VPN state in its popup. The folder contains plain JavaScript, HTML, and CSS sources with no build step.

To load it, open `chrome://extensions`, turn on Developer mode, choose "Load unpacked", and select this folder. The extension ID is fixed to `mdimjmknjgaedkalmllhpafkcppijpdn` by the public key in `manifest.json`. You need Guard installed (it copies `GuardProxy.exe` to `C:\ProgramData\Guard\proxy\`) and GuardProxy running; it has no autostart, so start it yourself. It listens on `127.0.0.1` only (SOCKS 47916, status 47917). Without a running GuardProxy, Guard, or the VPN, the selected sites will not open: they have no direct fallback by design. The extension and GuardProxy are new and tested mainly with automated tests against a fake proxy. Checks on live sites under Guard rules continue.
