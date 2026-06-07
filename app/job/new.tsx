import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { ImagesToPdfModal, CreatedPdf } from '@/components/job/ImagesToPdfModal';

interface FileOptions {
  copies: number;
  colorMode: ColorMode;
  isDuplex: boolean;
  paperSize: PaperSize;
}

interface PickedFile extends FileOptions {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
  expanded?: boolean;
}

const defaultOptions: FileOptions = {
  copies: 1,
  colorMode: 'bw',
  isDuplex: false,
  paperSize: 'letter',
};

const computePrice = (
  opts: FileOptions,
  printer: Printer | null,
  assumedPages = 1,
): number => {
  if (!printer) return 0;
  const isColor = opts.colorMode === 'color';
  const base = isColor
    ? opts.paperSize === 'letter'
      ? Number(printer.price_color_letter)
      : Number(printer.price_color_legal)
    : opts.paperSize === 'letter'
    ? Number(printer.price_bw_letter)
    : Number(printer.price_bw_legal);
  const duplex = opts.isDuplex ? Number(printer.price_duplex_extra) : 0;
  return (base + duplex) * Math.max(1, assumedPages) * Math.max(1, opts.copies);
};

export default function NewJobScreen() {
  const { printer } = useLocalSearchParams<{ printer?: string }>();
  const printerId = Number(printer);
  const { theme } = useTheme();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [printerData, setPrinterData] = useState<Printer | null>(null);

  // Defaults aplicados a archivos NUEVOS (cómodo para el caso común).
  const [defaults, setDefaults] = useState<FileOptions>(defaultOptions);

  const [files, setFiles] = useState<PickedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [pendingChecked, setPendingChecked] = useState(false);
  const [pdfModalVisible, setPdfModalVisible] = useState(false);
  const [defaultsOpen, setDefaultsOpen] = useState(false);

  useEffect(() => {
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
          [{ text: 'Ir al pedido', onPress: () => router.replace(`/job/${pendingId}`) }],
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

  const minTotal = useMemo(() => {
    if (!printerData) return 0;
    return files.reduce((acc, f) => acc + computePrice(f, printerData, 1), 0);
  }, [files, printerData]);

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
      ...defaults,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const onPdfCreated = (file: CreatedPdf) => {
    setPdfModalVisible(false);
    setFiles((prev) => [
      ...prev,
      {
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType,
        size: null,
        ...defaults,
      },
    ]);
  };

  const removeFile = (idx: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== idx));

  const toggleExpand = (idx: number) =>
    setFiles((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, expanded: !f.expanded } : f)),
    );

  const updateFile = (idx: number, patch: Partial<FileOptions>) =>
    setFiles((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));

  const applyDefaultsToAll = () => {
    setFiles((prev) => prev.map((f) => ({ ...f, ...defaults })));
    Alert.alert('Aplicado', 'Los valores por defecto se aplicaron a todos los archivos.');
  };

  const onCreate = async () => {
    if (!printerData) return;
    if (files.length === 0) {
      Alert.alert('Faltan documentos', 'Debes agregar al menos un archivo.');
      return;
    }
    setSubmitting(true);

    // Creamos el pedido con los defaults (se usan para futuros uploads).
    const res = await PrintJobsService.create({
      printer_id: printerData.id,
      copies: Math.max(1, defaults.copies),
      color_mode: defaults.colorMode,
      is_duplex: defaults.isDuplex,
      paper_size: defaults.paperSize,
    });
    if (!res.ok) {
      setSubmitting(false);
      Alert.alert('Error', res.message);
      return;
    }
    const job = res.data;

    // Cada archivo va con SUS opciones (`copies_i`, `color_mode_i`, ...).
    const fd = new FormData();
    files.forEach((f, i) => {
      fd.append('files', {
        uri: f.uri,
        name: f.name,
        type: f.mimeType ?? 'application/octet-stream',
      } as any);
      fd.append(`copies_${i}`, String(Math.max(1, f.copies)));
      fd.append(`color_mode_${i}`, f.colorMode);
      fd.append(`paper_size_${i}`, f.paperSize);
      fd.append(`is_duplex_${i}`, f.isDuplex ? 'true' : 'false');
    });

    const upload = await PrintJobsService.uploadDocument(job.id, fd);
    setSubmitting(false);

    if (!upload.ok) {
      Alert.alert(
        'Pedido creado pero los documentos fallaron',
        `${upload.message}. Puedes reintentar la subida desde el detalle del pedido.`,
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
        <Text style={{ color: theme.textMuted, marginBottom: 14 }}>
          Agrega los archivos que quieres imprimir. También puedes crear un PDF a
          partir de tus fotos.
        </Text>

        {/* ====================== DOCUMENTOS (acción principal) ====================== */}
        <View style={[styles.section, { borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Documentos ({files.length})
          </Text>

          {files.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="cloud-upload-outline" size={40} color={theme.primary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Agrega tu primer documento
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
                Sube PDF o imágenes, o crea un PDF combinando varias fotos (por
                ejemplo, las dos caras de un carnet).
              </Text>
            </View>
          ) : null}

          {files.map((f, idx) => {
            const subtotalMin = computePrice(f, printerData, 1);
            const isImage = f.mimeType?.startsWith('image/');
            return (
              <View key={`${f.uri}-${idx}`} style={[styles.fileCard, { borderColor: theme.border }]}>
                <Pressable
                  style={styles.fileHeader}
                  onPress={() => toggleExpand(idx)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={isImage ? 'image' : 'document'}
                    size={22}
                    color={theme.primary}
                  />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{ color: theme.text, fontWeight: '600' }} numberOfLines={1}>
                      {f.name}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                      {f.copies}× · {f.colorMode === 'color' ? 'Color' : 'B/N'} ·{' '}
                      {f.paperSize === 'letter' ? 'Carta' : 'Oficio'}
                      {f.isDuplex ? ' · Dúplex' : ''} · desde $
                      {subtotalMin.toLocaleString('es-CL')}
                    </Text>
                  </View>
                  <Pressable onPress={() => removeFile(idx)} hitSlop={10}>
                    <Ionicons name="trash-outline" size={20} color={theme.danger} />
                  </Pressable>
                  <Ionicons
                    name={f.expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={theme.textMuted}
                    style={{ marginLeft: 8 }}
                  />
                </Pressable>

                {f.expanded && (
                  <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: theme.border }}>
                    <OptionsForm
                      value={{
                        copies: f.copies,
                        colorMode: f.colorMode,
                        isDuplex: f.isDuplex,
                        paperSize: f.paperSize,
                      }}
                      onChange={(v) => updateFile(idx, v)}
                      printer={printerData}
                      theme={theme}
                    />
                  </View>
                )}
              </View>
            );
          })}

          <View style={styles.addRow}>
            <Pressable
              onPress={pickDocuments}
              style={[styles.addBtn, { borderColor: theme.primary, flex: 1 }]}
            >
              <Ionicons name="document-attach-outline" size={18} color={theme.primary} />
              <Text style={{ color: theme.primary, fontWeight: '600', marginLeft: 6 }}>
                Subir archivos
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPdfModalVisible(true)}
              style={[styles.addBtn, { borderColor: theme.primary, flex: 1 }]}
            >
              <Ionicons name="images-outline" size={18} color={theme.primary} />
              <Text style={{ color: theme.primary, fontWeight: '600', marginLeft: 6 }}>
                PDF desde fotos
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ============== OPCIONES POR DEFECTO (avanzado, colapsable) ============== */}
        <View style={[styles.section, { borderColor: theme.border, marginTop: 16 }]}>
          <Pressable
            style={styles.sectionHeader}
            onPress={() => setDefaultsOpen((v) => !v)}
            hitSlop={6}
          >
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Opciones por defecto
            </Text>
            <Ionicons
              name={defaultsOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={theme.textMuted}
            />
          </Pressable>
          <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: defaultsOpen ? 8 : 0 }}>
            Se aplican a los archivos nuevos. Después puedes personalizar cada uno.
          </Text>

          {defaultsOpen && (
            <>
              <OptionsForm
                value={defaults}
                onChange={setDefaults}
                printer={printerData}
                theme={theme}
              />
              {files.length > 0 && (
                <Pressable onPress={applyDefaultsToAll} hitSlop={8} style={{ marginTop: 4 }}>
                  <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 13 }}>
                    Aplicar a todos los archivos
                  </Text>
                </Pressable>
              )}
            </>
          )}
        </View>

        {/* ====================== RESUMEN ====================== */}
        <View
          style={[
            styles.summary,
            { backgroundColor: theme.bgElevated, borderColor: theme.border },
          ]}
        >
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            Suma de {files.length} archivo{files.length === 1 ? '' : 's'} · mínimo 1 pág c/u
          </Text>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 22, marginTop: 4 }}>
            Estimado mínimo: ${minTotal.toLocaleString('es-CL')} CLP
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 4 }}>
            El total final se calcula al subir los archivos (PDF y Word pueden tener
            varias páginas).
          </Text>
        </View>

        <BtnPrimary
          label={
            submitting
              ? 'Creando…'
              : `Crear pedido (${files.length} archivo${files.length === 1 ? '' : 's'})`
          }
          onPress={onCreate}
          loading={submitting}
          disabled={files.length === 0}
          style={{ marginTop: 24 }}
        />
        <BtnSecondary
          label="Cancelar"
          onPress={() => router.back()}
          style={{ marginTop: 12 }}
        />
      </ScrollView>

      <ImagesToPdfModal
        visible={pdfModalVisible}
        onClose={() => setPdfModalVisible(false)}
        onCreated={onPdfCreated}
      />
    </Screen>
  );
}

// ============================================================
// Formulario reutilizable de opciones de un set (copies, color, etc.)
// ============================================================
const OptionsForm: React.FC<{
  value: FileOptions;
  onChange: (v: FileOptions) => void;
  printer: Printer;
  theme: any;
}> = ({ value, onChange, printer, theme }) => {
  return (
    <View>
      <InputField
        label="Copias"
        value={String(value.copies)}
        onChangeText={(v) =>
          onChange({ ...value, copies: Math.max(1, parseInt(v, 10) || 1) })
        }
        keyboardType="number-pad"
      />

      <View style={[styles.row, { borderColor: theme.border }]}>
        <Text style={{ color: theme.text }}>Color</Text>
        <Switch
          value={value.colorMode === 'color'}
          onValueChange={(v) =>
            onChange({ ...value, colorMode: v ? 'color' : 'bw' })
          }
          disabled={!printer.supports_color}
        />
      </View>

      <View style={[styles.row, { borderColor: theme.border }]}>
        <Text style={{ color: theme.text }}>Doble cara</Text>
        <Switch
          value={value.isDuplex}
          onValueChange={(v) => onChange({ ...value, isDuplex: v })}
          disabled={!printer.supports_duplex}
        />
      </View>

      <View style={[styles.row, { borderColor: theme.border }]}>
        <Text style={{ color: theme.text }}>Tamaño Carta</Text>
        <Switch
          value={value.paperSize === 'letter'}
          onValueChange={(v) =>
            onChange({ ...value, paperSize: v ? 'letter' : 'legal' })
          }
          disabled={!printer.supports_legal && value.paperSize === 'letter'}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  section: { borderWidth: 1, borderRadius: 12, padding: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fileCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  fileHeader: { flexDirection: 'row', alignItems: 'center' },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  summary: { marginTop: 16, padding: 14, borderRadius: 12, borderWidth: 1 },
});
