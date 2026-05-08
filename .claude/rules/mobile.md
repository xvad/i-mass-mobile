# i-mass Mobile Rules

## Stack
- Expo SDK 54 + React Native 0.76 + TypeScript (strict)
- Routing: **expo-router** (file-based)
- Persistencia: **expo-secure-store** (`storage` wrapper en `src/services/shared/storage.ts`)
- HTTP: **axios** (`src/services/shared/api.ts`) con header `Authorization: Token <key>`
- Realtime: **WebSocket nativo** vía hook `useWebSocket` (token en query string `?token=<key>`)

## Project Layout
```
i-mass-mobile/
├── app/                      ← expo-router file routes
│   ├── _layout.tsx           Stack raíz + AppProviders
│   ├── index.tsx             Gate (redirige según role)
│   ├── (auth)/               role.tsx, login.tsx, register.tsx
│   ├── (client-tabs)/        home, jobs, profile
│   ├── (host-tabs)/          jobs, scan, profile
│   ├── chat/[id].tsx         Chat realtime
│   └── job/[id].tsx, new.tsx Detalle + creación
├── src/
│   ├── config/               index.ts (env), endpoints.ts
│   ├── models/               Tipos compartidos
│   ├── theme/colors.ts       lightTheme + darkTheme tokens
│   ├── services/
│   │   ├── shared/           api, storage, auth, print-jobs, chat, payments, ratings, notifications
│   │   └── client/           printers
│   ├── contexts/             ThemeContext, AuthContext, AppContext (combina)
│   ├── hooks/                useWebSocket, useChat, useJobStatus, useExpoPushToken
│   └── components/           buttons, inputs, default
└── app.json / package.json / tsconfig.json / babel.config.js
```

Alias: `@/` → `src/` (en `tsconfig.json` y `babel.config.js` con `module-resolver`).

## Roles
Backend usa strings minúsculas: `'client' | 'host' | 'super_admin'`. Mobile sigue la misma convención.

## Auth Pattern
- Login unificado: `POST /api/v1/mobile/auths/login` (devuelve `{ token, user }`).
- Register cliente: `POST /api/v1/mobile/auths/register`.
- Register host: `POST /api/v1/mobile/auths/register-host` (crea User + Printer en una transacción).
- `me`: `GET /api/v1/mobile/users/profile`.
- Token guardado en SecureStore (`i_mass_client_token` / `i_mass_host_token` + `i_mass_role`).
- `setAuthToken()` en `src/services/shared/api.ts` propaga el token a axios.

## Realtime Pattern
- `useWebSocket({ path, token, enabled, onMessage })` — reconnect exponencial hasta `maxReconnects` veces.
- `useChat(jobId)` — carga historial REST + escucha `ws/chat/<id>/`. Mensajes recibidos se appendean al state.
- `useJobStatus(jobId)` — carga `print-jobs/<id>` REST + escucha `ws/print-job/<id>/status/`. Cambios fuerzan refresh.
- `useHostInbox()` — carga `pending-host` REST + escucha `ws/host/inbox/` (grupo `host_<id>`). Refresca al recibir `{event:'new_job'}`.
- WS URL se arma con `WS_BASE_URL + path + ?token=<key>` (mobile compatible — no usa cookies).

## Push Notifications
- Hook `useExpoPushToken()` se invoca en `app/index.tsx`. Pide permiso, obtiene token Expo y lo guarda vía `POST /users/expo-token`.
- Backend dispara push con `apps.notifications.services.push_service.PushService.notify_*(job)`.

## Theme
- `ThemeContext` con `mode: 'light' | 'dark'`, persistido en SecureStore (`i_mass_theme`).
- Si no hay preferencia guardada, sigue `Appearance` del sistema.
- Los componentes leen `theme` (tokens) en vez de colores hardcodeados.

## URLs base
- `expo.extra.apiBaseUrl` y `expo.extra.wsBaseUrl` en `app.json`.
- Default dev (Android emulator): `http://10.0.2.2:8000` / `ws://10.0.2.2:8000`.
- Para device físico: cambiar a la IP LAN del backend.

## Naming
- Pantallas en `app/`: `kebab-case` o `[id].tsx` para rutas dinámicas.
- Hooks: `useXxx` en `src/hooks/`.
- Servicios: `XxxService` exportado por archivo.

## Scripts
```
npm install      # primera vez
npx expo start   # dev server
npm run typecheck
```

## NO hacer
- No usar `AsyncStorage` (mobile usa SecureStore).
- No mezclar role uppercase/lowercase — siempre lowercase.
- No conectar WebSocket sin token (el backend cierra con 4001).
