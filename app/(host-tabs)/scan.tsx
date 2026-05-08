import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Screen } from '@/components/default/Screen';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintJobsService } from '@/services/shared/print-jobs.service';

interface QRPayload {
  job_id: number;
  qr_code: string;
}

export default function HostScan() {
  const { theme } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  useEffect(() => {
    if (!permission) requestPermission();
  }, [permission, requestPermission]);

  const onScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    let payload: QRPayload | null = null;
    try {
      payload = JSON.parse(data) as QRPayload;
    } catch {
      Alert.alert('QR inválido', 'El código no corresponde a un pedido.');
      setScanned(false);
      return;
    }
    if (!payload?.job_id || !payload?.qr_code) {
      Alert.alert('QR inválido', 'Faltan datos en el código.');
      setScanned(false);
      return;
    }
    const res = await PrintJobsService.deliver(payload.job_id, payload.qr_code);
    if (res.ok) {
      Alert.alert('Listo', `Pedido #${payload.job_id} entregado.`, [
        { text: 'OK', onPress: () => setScanned(false) },
      ]);
    } else {
      Alert.alert('Error', res.message, [{ text: 'OK', onPress: () => setScanned(false) }]);
    }
  };

  if (!permission) return <Screen><Text style={{ color: theme.text }}>Solicitando permiso…</Text></Screen>;
  if (!permission.granted) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={{ color: theme.text, marginBottom: 12 }}>Permite el uso de la cámara para escanear QR.</Text>
          <Pressable onPress={requestPermission}>
            <Text style={{ color: theme.primary, fontWeight: '600' }}>Permitir</Text>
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
        onBarcodeScanned={onScanned}
      />
      <View style={styles.overlay}>
        <Text style={styles.overlayText}>Escanea el QR del cliente</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  overlay: {
    position: 'absolute',
    bottom: 32,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  overlayText: {
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    fontSize: 14,
  },
});
