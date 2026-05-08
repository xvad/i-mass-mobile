import { registerRootComponent } from 'expo';
import { ExpoRoot } from 'expo-router';
import React from 'react';

// Entry point manual para expo-router.
// Necesario porque process.env.EXPO_ROUTER_APP_ROOT no se inyecta
// correctamente en este setup (custom metro.config.js + Windows).
// Doc oficial: https://docs.expo.dev/router/reference/troubleshooting/
export function App() {
  const ctx = require.context('./app');
  return <ExpoRoot context={ctx} />;
}

registerRootComponent(App);
