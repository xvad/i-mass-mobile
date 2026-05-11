import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { useTheme } from '@/contexts/ThemeContext';

interface QRPayload {
  job_id: number;
  qr_code: string;
}

export default function HostScan() {
  const { theme } = useTheme();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const lastScanRef = useRef<string | null>(null);

  useEffect(() => {
    if (!permission) requestPermission();
  }, [permission, requestPermission]);

  // Reactivar escaneo al volver a la pestaña.
  useFocusEffect(() => {
    setScanning(true);
    lastScanRef.current = null;
  });

  const onScanned = ({ data }: { data: string }) => {
    if (!scanning) return;
    if (lastScanRef.current === data) return;
    lastScanRef.current = data;

    let payload: QRPayload | null = null;
    try {
      payload = JSON.parse(data) as QRPayload;
    } catch {
      Alert.alert('QR inválido', 'El código no corresponde a un pedido de i-mass.', [
        { text: 'OK', onPress: () => (lastScanRef.current = null) },
      ]);
      return;
    }

    if (!payload?.job_id || !payload?.qr_code) {
      Alert.alert('QR inválido', 'Faltan datos en el código.', [
        { text: 'OK', onPress: () => (lastScanRef.current = null) },
      ]);
      return;
    }

    // Pausamos el escaneo y navegamos a la pantalla con el detalle completo
    // del pedido. La confirmación de entrega se hace allí.
    setScanning(false);
    router.push({
      pathname: '/job/deliver/[id]',
      params: { id: String(payload.job_id), qr: payload.qr_code },
    });
  };

  if (!permission) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={{ color: theme.text }}>Solicitando permiso…</Text>
        </View>
      </Screen>
    );
  }

  if (!permission.granted) {
    return (
      <Screen>
        <View style={styles.center}>
          <Ionicons name="camera" size={48} color={theme.textMuted} />
          <Text style={{ color: theme.text, marginTop: 12, marginBottom: 12, textAlign: 'center' }}>
            Permite el uso de la cámara para escanear los códigos QR de los clientes.
          </Text>
          <Pressable onPress={requestPermission} style={[styles.permitBtn, { backgroundColor: theme.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>Permitir cámara</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <CameraView
        style={{ flex: 1 }}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanning ? onScanned : undefined}
      />
      {/* Marco visual centrado */}
      <View pointerEvents="none" style={styles.frameWrap}>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>
      </View>

      <View style={styles.overlayTop}>
        <Text style={styles.overlayText}>Escanea el QR del cliente</Text>
        <Text style={styles.overlaySubtext}>
          Verás todos los datos del pedido antes de confirmar la entrega.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  permitBtn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  frameWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 260,
    height: 260,
    borderRadius: 16,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#fff',
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 16 },
  overlayTop: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  overlayText: {
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    fontSize: 14,
    fontWeight: '700',
  },
  overlaySubtext: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
    opacity: 0.85,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
});
