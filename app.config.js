// Config dinámico de Expo. Reemplaza al antiguo app.json para que la URL del
// backend pueda configurarse con un .env sin tocar este archivo.
//
// Variables relevantes (.env):
//   API_PROFILE              -> Perfil activo (lan | ngrok | prod | emulator_android | emulator_ios | custom)
//   API_LAN_HOST             -> IP local de tu PC en la LAN, p.ej. 192.168.1.82
//   API_NGROK_URL            -> URL https de ngrok, p.ej. https://abcd.ngrok-free.app
//   API_PROD_URL             -> URL https de producción
//   API_CUSTOM_URL           -> URL libre (sobreescribe a todos si está seteada)
//   API_PORT                 -> Puerto del backend (default 8000)
//
// El archivo solo construye `extra.apiBaseUrl` y `extra.wsBaseUrl` para que
// `src/config/index.ts` los lea con `Constants.expoConfig.extra`.

const fs = require('fs');
const path = require('path');

// Carga manual del .env (no requerimos dotenv como dependencia).
function loadDotenv() {
  const envPath = path.resolve(__dirname, '.env');
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, 'utf-8');
  const out = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function resolveUrls(env) {
  const port = env.API_PORT || '8000';
  const profile = (env.API_PROFILE || 'lan').toLowerCase();

  // El usuario puede forzar una URL custom y nos saltamos los presets.
  if (env.API_CUSTOM_URL) {
    const apiBase = env.API_CUSTOM_URL.replace(/\/+$/, '');
    const wsBase = apiBase
      .replace(/^https:\/\//, 'wss://')
      .replace(/^http:\/\//, 'ws://');
    return { apiBaseUrl: apiBase, wsBaseUrl: wsBase, profile: 'custom' };
  }

  switch (profile) {
    case 'emulator_android':
      // Emulador Android accede al host vía 10.0.2.2
      return {
        apiBaseUrl: `http://10.0.2.2:${port}`,
        wsBaseUrl: `ws://10.0.2.2:${port}`,
        profile,
      };
    case 'emulator_ios':
      return {
        apiBaseUrl: `http://localhost:${port}`,
        wsBaseUrl: `ws://localhost:${port}`,
        profile,
      };
    case 'ngrok': {
      const url = (env.API_NGROK_URL || '').replace(/\/+$/, '');
      if (!url) {
        throw new Error('API_PROFILE=ngrok pero API_NGROK_URL está vacío en .env');
      }
      return {
        apiBaseUrl: url,
        wsBaseUrl: url.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://'),
        profile,
      };
    }
    case 'prod': {
      const url = (env.API_PROD_URL || '').replace(/\/+$/, '');
      if (!url) {
        throw new Error('API_PROFILE=prod pero API_PROD_URL está vacío en .env');
      }
      return {
        apiBaseUrl: url,
        wsBaseUrl: url.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://'),
        profile,
      };
    }
    case 'lan':
    default: {
      const host = env.API_LAN_HOST || '192.168.1.82';
      return {
        apiBaseUrl: `http://${host}:${port}`,
        wsBaseUrl: `ws://${host}:${port}`,
        profile: 'lan',
      };
    }
  }
}

const env = { ...loadDotenv(), ...process.env };
const { apiBaseUrl, wsBaseUrl, profile } = resolveUrls(env);

// Útil al iniciar `expo start`: confirma qué backend va a usar la app.
console.log(`\n[i-mass] API profile: ${profile}`);
console.log(`[i-mass] API base URL: ${apiBaseUrl}`);
console.log(`[i-mass] WS  base URL: ${wsBaseUrl}\n`);

module.exports = ({ config }) => ({
  ...config,
  expo: {
    name: 'i-mass',
    slug: 'imprime-mass',
    owner: 'imprime-masss-organization',
    version: '1.0.0',
    orientation: 'portrait',
    scheme: 'imass',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    splash: {
      resizeMode: 'contain',
      backgroundColor: '#6B21A8',
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.imass.app',
      infoPlist: {
        NSCameraUsageDescription:
          'Necesitamos la cámara para escanear tu cédula y los códigos QR.',
        NSPhotoLibraryUsageDescription:
          'Necesitamos acceso a tus fotos para subir documentos.',
        NSLocationWhenInUseUsageDescription:
          'Usamos tu ubicación para encontrar impresoras cercanas.',
      },
    },
    android: {
      package: 'com.imass.app',
      adaptiveIcon: { backgroundColor: '#6B21A8' },
      permissions: [
        'CAMERA',
        'READ_EXTERNAL_STORAGE',
        'ACCESS_FINE_LOCATION',
        'ACCESS_COARSE_LOCATION',
      ],
    },
    web: { bundler: 'metro' },
    plugins: [
      'expo-router',
      'expo-secure-store',
      [
        'expo-camera',
        {
          cameraPermission:
            'Permite acceso a la cámara para escanear documentos y QR.',
        },
      ],
      [
        'expo-location',
        {
          locationAlwaysAndWhenInUsePermission:
            'Permite usar tu ubicación para encontrar impresoras cercanas.',
        },
      ],
      [
        'expo-notifications',
        { color: '#6B21A8' },
      ],
    ],
    experiments: { typedRoutes: true },
    extra: {
      apiBaseUrl,
      wsBaseUrl,
      apiProfile: profile,
      eas: {
        projectId: 'b16c94be-e059-45e4-bdcf-32d99dd4d7d0',
      },
    },
  },
});
