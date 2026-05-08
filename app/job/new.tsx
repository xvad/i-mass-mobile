import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { BtnSecondary } from '@/components/buttons/BtnSecondary';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintersService } from '@/services/client/printers.service';
import { PrintJobsService } from '@/services/shared/print-jobs.service';
import { ColorMode, PaperSize, Printer } from '@/models';

interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

export default function NewJobScreen() {
  const { printer } = useLocalSearchParams<{ printer?: string }>();
  const printerId = Number(printer);
  const { theme } = useTheme();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [printerData, setPrinterData] = useState<Printer | null>(null);
  const [copies, setCopies] = useState('1');
  const [colorMode, setColorMode] = useState<ColorMode>('bw');
  const [isDuplex, setIsDuplex] = useState(false);
  const [paperSize, setPaperSize] = useState<PaperSize>('letter');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [pendingChecked, setPendingChecked] = useState(false);

  useEffect(() => {
    // Si el cliente ya tiene un pedido pendiente en ESTA impresora lo
    // redirigimos para evitar duplicarlo. Pedidos pendientes en otras
    // impresoras no bloquean la creación.
    if (!Number.isFinite(printerId)) {
      setPendingChecked(true);
      return;
    }
    PrintJobsService.myPending(printerId).then((res) => {
      const pendingId = res.ok && res.data ? (res.data as any).id : undefined;
      if (pendingId) {
        Alert.alert(
          'Ya tienes un pedido pendiente en esta impresora',
          'Te llevamos al pedido pendiente para que lo edites o pagues.',
          [
            {
              text: 'Ir al pedido',
              onPress: () => router.replace(`/job/${pendingId}`),
            },
          ],
          { cancelable: false },
        );
      } else {
        setPendingChecked(true);
      }
    });
  }, [router, printerId]);

  useEffect(() => {
    if (!Number.isFinite(printerId)) {
      setLoading(false);
      return;
    }
    PrintersService.detail(printerId).then((res) => {
      if (res.ok) setPrinterData(res.data);
      setLoading(false);
    });
  }, [printerId]);

  const pricePerPage = useMemo(() => {
    if (!printerData) return 0;
    const isColor = colorMode === 'color';
    const base = isColor
      ? paperSize === 'letter'
        ? Number(printerData.price_color_letter)
        : Number(printerData.price_color_legal)
      : paperSize === 'letter'
      ? Number(printerData.price_bw_letter)
      : Number(printerData.price_bw_legal);
    const duplex = isDuplex ? Number(printerData.price_duplex_extra) : 0;
    return base + duplex;
  }, [printerData, colorMode, isDuplex, paperSize]);

  // Estimado mínimo: 1 página por archivo. El total real se calcula en el
  // backend al subir (PDFs y Word pueden tener varias páginas).
  const minTotalPages = files.length;
  const minTotal = pricePerPage * minTotalPages * Math.max(1, Number(copies) || 1);

  const pickDocuments = async () => {
    const pick = await DocumentPicker.getDocumentAsync({
      multiple: true,
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (pick.canceled) return;
    const newFiles: PickedFile[] = pick.assets.map((a) => ({
      uri: a.uri,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const onCreate = async () => {
    if (!printerData) return;
    if (files.length === 0) {
      Alert.alert(
        'Faltan documentos',
        'Debes agregar al menos un archivo (PDF o foto) antes de crear el pedido.',
      );
      return;
    }
    setSubmitting(true);

    const res = await PrintJobsService.create({
      printer_id: printerData.id,
      copies: Math.max(1, Number(copies) || 1),
      color_mode: colorMode,
      is_duplex: isDuplex,
      paper_size: paperSize,
    });
    if (!res.ok) {
      setSubmitting(false);
      Alert.alert('Error', res.message);
      return;
    }
    const job = res.data;

    // Subir todos los archivos en una sola llamada multipart.
    // No mandamos pages_i para que el backend cuente automáticamente
    // (PDF exacto, DOCX por palabras + page-breaks, imágenes = 1).
    const fd = new FormData();
    files.forEach((f) => {
      fd.append('files', {
        uri: f.uri,
        name: f.name,
        type: f.mimeType ?? 'application/octet-stream',
      } as any);
    });

    const upload = await PrintJobsService.uploadDocument(job.id, fd);
    setSubmitting(false);

    if (!upload.ok) {
      Alert.alert(
        'Pedido creado pero los documentos fallaron',
        upload.message + '. Puedes reintentar la subida desde el detalle del pedido.',
      );
    }

    router.replace(`/job/${job.id}`);
  };

  if (loading || !pendingChecked) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      </Screen>
    );
  }

  if (!printerData) {
    return (
      <Screen>
        <Text style={{ color: theme.danger }}>No se pudo cargar la impresora.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: printerData.name }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Text style={{ color: theme.textMuted, marginBottom: 16 }}>
          Configura tu pedido y agrega los documentos a imprimir.
        </Text>

        {/* Documentos */}
        <View style={[styles.section, { borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Documentos ({files.length})
          </Text>

          {files.length === 0 && (
            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 12 }}>
              Aún no agregas documentos. Cada archivo cuenta como mínimo 1 página.
            </Text>
          )}

          <FlatList
            data={files}
            keyExtractor={(_, i) => String(i)}
            scrollEnabled={false}
            renderItem={({ item, index }) => (
              <View style={[styles.fileRow, { borderColor: theme.border }]}>
                <Ionicons
                  name={item.mimeType?.startsWith('image/') ? 'image' : 'document'}
                  size={20}
                  color={theme.text}
                  style={{ marginRight: 8 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text }} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                    {item.size ? `${(item.size / 1024).toFixed(0)} KB` : 'Tamaño desconocido'}
                  </Text>
                </View>
                <Pressable onPress={() => removeFile(index)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={20} color={theme.danger} />
                </Pressable>
              </View>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
          />

          <Pressable
            onPress={pickDocuments}
            style={[styles.addBtn, { borderColor: theme.primary }]}
          >
            <Ionicons name="add" size={18} color={theme.primary} />
            <Text style={{ color: theme.primary, fontWeight: '600', marginLeft: 4 }}>
              Agregar archivos
            </Text>
          </Pressable>
        </View>

        {/* Opciones */}
        <View style={[styles.section, { borderColor: theme.border, marginTop: 16 }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Opciones</Text>

          <InputField
            label="Copias"
            value={copies}
            onChangeText={setCopies}
            keyboardType="number-pad"
          />

          <View style={[styles.row, { borderColor: theme.border }]}>
            <Text style={{ color: theme.text }}>Color</Text>
            <Switch
              value={colorMode === 'color'}
              onValueChange={(v) => setColorMode(v ? 'color' : 'bw')}
              disabled={!printerData.supports_color}
            />
          </View>
          <View style={[styles.row, { borderColor: theme.border }]}>
            <Text style={{ color: theme.text }}>Doble cara</Text>
            <Switch
              value={isDuplex}
              onValueChange={setIsDuplex}
              disabled={!printerData.supports_duplex}
            />
          </View>
          <View style={[styles.row, { borderColor: theme.border }]}>
            <Text style={{ color: theme.text }}>Tamaño Carta</Text>
            <Switch
              value={paperSize === 'letter'}
              onValueChange={(v) => setPaperSize(v ? 'letter' : 'legal')}
              disabled={!printerData.supports_legal && paperSize === 'letter'}
            />
          </View>
        </View>

        {/* Resumen */}
        <View style={[styles.summary, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            ${pricePerPage.toLocaleString('es-CL')} CLP × pág × {Math.max(1, Number(copies) || 1)} copia(s)
          </Text>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 22, marginTop: 4 }}>
            Estimado mínimo: ${minTotal.toLocaleString('es-CL')} CLP
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 4 }}>
            El total final se calcula al subir los archivos (PDF y Word pueden tener varias páginas).
          </Text>
        </View>

        <BtnPrimary
          label={submitting ? 'Creando…' : `Crear pedido (${files.length} archivo${files.length === 1 ? '' : 's'})`}
          onPress={onCreate}
          loading={submitting}
          disabled={files.length === 0}
          style={{ marginTop: 24 }}
        />
        <BtnSecondary label="Cancelar" onPress={() => router.back()} style={{ marginTop: 12 }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  section: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  addBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  summary: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
});
