# ASOSH Timer — карта проекта

Дата проверки: 23 декабря 2026 г. Карта построена по фактическим файлам двух репозиториев: сайт-визитка (`asosh-timer-site`) и приложение (`asosh-timer`, `20a63fc`, версия v17.29 в `src/data/constants.ts`). Это документация архитектуры, не отчёт о запуске всех функций.

## Система целиком

```mermaid
flowchart TD
  Visitor[Посетитель сайта] --> Site[index.html / style.css / main.js]
  Site --> App[Веб-приложение ASOSH Timer]
  Site --> Releases[Публичные установщики]
  Site --> Info[release.json / updates / privacy]
  Site --> Search[sitemap.xml / Google verification]
  ReleaseWorkflow[GitHub Actions приложения] --> Releases
  ReleaseInfo[release-info.yml + update-release.mjs] --> Info
  Releases -. Новый вариант: зеркалирование после настройки Pages .-> Mirror[downloads/ + SHA256SUMS.txt]
  Mirror -. Только после успешной публикации .-> Visitor
  App --> React[src/main.tsx / App.tsx]
  React --> Screens[src/screens]
  React --> Components[src/components]
  Screens --> Services[src/services]
  Screens --> Data[src/data]
  Services --> Local[Локальные данные]
  Services --> Cloud[Firebase / онлайн-сервисы]
  Services --> Assistant[Асошик: офлайн и сервер]
  App --> Android[native/android + Capacitor]
  App --> Desktop[desktop/main.cjs + Electron]
  Tests[tests/ + checks.yml] --> ReleaseWorkflow
```

## Сайт-визитка

| Файл / папка | Назначение |
|---|---|
| `index.html` | Главная страница, ссылки установщиков, 9 языков, демонстрация таймера, метаданные |
| `main.js` | Привязка кнопок, метаданные релизов, таймер и отображение доступности |
| `style.css`, `fonts/`, `img/`, `icon.svg` | Внешний вид и изображения |
| `release.json` | Версия, размеры и даты файлов; не содержит самих установщиков |
| `updates/index.html`, `privacy.html`, `promo.html`, `presentation.html` | История версий, политика, видео и презентация |
| `sitemap.xml`, файл подтверждения Google | Поиск и подтверждение владения; сохранять при публикациях |
| `scripts/update-release.mjs`, `.github/workflows/release-info.yml` | Получение сведений из публичных релизов |
| `scripts/build-direct-downloads.py`, `.github/workflows/pages-direct-downloads.yml` | Подготовленный вариант прямых загрузок с сайта; требует настройки Pages перед включением |

## Приложение (`asosh-timer`)

| Подсистема | Начальные точки для чтения |
|---|---|
| Запуск / навигация | `src/main.tsx`, `src/App.tsx`, `src/screens/` |
| Расписание и звонки | `src/data/schoolSchedule.ts`, `src/data/constants.ts`, `src/data/holidays.ts`, страницы расписания и звонков |
| ДЗ, журнал, учителя | `src/screens/HomeworkScreen.tsx`, `DiaryScreen.tsx`, `TeacherScreen.tsx`; `src/services/journal.ts`, `teacher.ts`, `classShared.ts` |
| Асошик | `src/screens/AssistantScreen.tsx`, `src/components/LocalModel.tsx`, `src/data/builtinStudyBooks.ts`, `src/services/localStudy.ts`, `assistant.ts`, `assistantStore.ts`, `server.ts` |
| Доступность / темы / языки | `src/i18n/`, `src/data/themes.ts`, `themePacks.ts`, `themeFx.ts`, `src/screens/SettingsScreen.tsx` |
| Игры | `src/screens/GamesScreen.tsx`, `src/game/`, компоненты игр |
| Сборки | `.github/workflows/deploy.yml`, `apk.yml`, `desktop.yml`, `release.yml`; `native/android/`, `desktop/` |
| Тесты | `tests/`, `.github/workflows/checks.yml` |

## Правила работы с картой

1. Перед изменениями читать конкретные исходники и актуальные инструкции репозитория. Не считать README доказательством работы функции в продакшене.
2. После редактирования проверять именно тот репозиторий и входную точку, где пользователь заметил проблему. Сайт-визитка и веб-приложение имеют разные URL и процессы выпуска.
3. Проверять версию сборки, размер и SHA-256 фактического файла, а не только подпись на кнопке. Не публиковать частично собранные установщики.
4. Не добавлять в карту ключи, пароли, данные учеников, приватные URL или содержимое базы; карта описывает архитектуру, не реальные записи.
5. При изменении архитектуры обновлять схему и перечень файлов. Проверять актуальность карты на основании git tree, не выдумывать связи.
