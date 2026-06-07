import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView, WebViewNavigation } from 'react-native-webview';
import { useTheme } from '@/contexts/ThemeContext';
import { PaymentsService } from '@/services/shared/payments.service';

/**
 * Pantalla de pago in-app: abre el checkout de Mercado Pago dentro de un
 * WebView para que el usuario nunca salga de la app. Cuando la pasarela
 * redirige a `/api/v1/mobile/payments/return`, cerramos automáticamente y
 * volvemos al detalle del pedido.
 */
export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = Number(id);
  const router = useRouter();
  const { theme, mode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await PaymentsService.initiate(jobId);
      if (cancelled) return;
      if (!res.ok) {
        setError(res.message || 'No se pudo iniciar el pago.');
        setLoading(false);
        return;
      }
      setPaymentUrl(res.data.payment_url);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  // Capturamos el botón "atrás" de Android para confirmar antes de salir.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goBackToJob = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    router.replace(`/job/${jobId}`);
  };

  const handleClose = () => {
    Alert.alert(
      '¿Cancelar pago?',
      'Si sales ahora el pago no se completará. Puedes reintentar desde el detalle del pedido.',
      [
        { text: 'Seguir pagando', style: 'cancel' },
        { text: 'Cancelar', style: 'destructive', onPress: goBackToJob },
      ],
    );
  };

  const onNavChange = (nav: WebViewNavigation) => {
    const url = nav.url || '';
    // Si la pasarela redirige al return URL del backend, ya terminó (o falló)
    // y volvemos al detalle del pedido para mostrar el estado real.
    if (url.includes('/api/v1/mobile/payments/return')) {
      goBackToJob();
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <Stack.Screen
        options={{
          title: 'Pagar con Mercado Pago',
          headerShown: true,
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.text,
          headerLeft: () => (
            <Pressable onPress={handleClose} hitSlop={10} style={{ paddingHorizontal: 6 }}>
              <Ionicons name="close" size={24} color={theme.text} />
            </Pressable>
          ),
        }}
      />

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} size="large" />
          <Text style={{ color: theme.textMuted, marginTop: 12 }}>
            Preparando el pago seguro…
          </Text>
        </View>
      )}

      {!loading && error && (
        <View style={styles.center}>
          <Ionicons name="alert-circle" size={48} color={theme.danger} />
          <Text
            style={{
              color: theme.text,
              marginTop: 12,
              textAlign: 'center',
              paddingHorizontal: 20,
            }}
          >
            {error}
          </Text>
          <Pressable
            onPress={goBackToJob}
            style={[styles.btn, { backgroundColor: theme.primary, marginTop: 20 }]}
          >
            <Text style={{ color: theme.primaryText, fontWeight: '600' }}>
              Volver al pedido
            </Text>
          </Pressable>
        </View>
      )}

      {!loading && paymentUrl && (
        <WebView
          source={{ uri: paymentUrl }}
          onNavigationStateChange={onNavChange}
          startInLoadingState
          renderLoading={() => (
            <View style={[styles.center, { backgroundColor: theme.bg }]}>
              <ActivityIndicator color={theme.primary} size="large" />
            </View>
          )}
          javaScriptEnabled
          domStorageEnabled
          thirdPartyCookiesEnabled
          setSupportMultipleWindows={false}
          originWhitelist={['*']}
          style={{ backgroundColor: theme.bg }}
          // Algunas pasarelas inyectan estilos según el color scheme.
          forceDarkOn={mode === 'dark'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },
});
