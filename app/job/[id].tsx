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
import QRCode from 'react-native-qrcode-svg';
import { Screen } from '@/components/default/Screen';
import { StatusBadge } from '@/components/default/StatusBadge';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { BtnSecondary } from '@/components/buttons/BtnSecondary';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useJobStatus } from '@/hooks/useJobStatus';
import { PrintJobsService } from '@/services/shared/print-jobs.service';
import { ColorMode, PaperSize, PrintJobDocument } from '@/models';

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = Number(id);
  const { theme } = useTheme();
  const { role } = useAuth();
  const router = useRouter();
  const { job, loading, status, refresh } = useJobStatus(Number.isFinite(jobId) ? jobId : null);

  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copies, setCopies] = useState('1');
  const [colorMode, setColorMode] = useState<ColorMode>('bw');
  const [isDuplex, setIsDuplex] = useState(false);
  const [paperSize, setPaperSize] = useState<PaperSize>('letter');

  // Sincronizamos el form con el job cuando cambia.
  useEffect(() => {
    if (!job) return;
    setCopies(String(job.copies));
    setColorMode(job.color_mode);
    setIsDuplex(job.is_duplex);
    setPaperSize(job.paper_size);
  }, [job]);

  const qrPayload = useMemo(
    () => (job ? JSON.stringify({ job_id: job.id, qr_code: job.qr_code }) : ''),
    [job],
  );

  if (loading || !job) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      </Screen>
    );
  }

  const isClient = role === 'client';
  const isHost = role === 'host';
  const isPending = job.status === 'pending';
  const documents: PrintJobDocument[] = job.documents ?? [];
  const totalPages = documents.reduce((acc, d) => acc + Math.max(1, d.pages_count || 1), 0);
  const canPay = isClient && isPending && documents.length > 0;

  const onPay = () => {
    if (!canPay) {
      Alert.alert(
        'Faltan documentos',
        'Debes agregar al menos un archivo antes de pagar.',
      );
      return;
    }
    // El checkout se abre dentro de la app en una pantalla con WebView
    // para que cambiar de pestaña/app no cierre la sesión de Flow.
    router.push(`/payment/${job.id}`);
  };

  const callAndRefresh = async (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    const res = await fn();
    if (!res.ok) Alert.alert('Error', res.message ?? 'Acción fallida');
    refresh();
  };

  const onSaveEdit = async () => {
    setSavingEdit(true);
    const res = await PrintJobsService.updateOptions(job.id, {
      copies: Math.max(1, Number(copies) || 1),
      color_mode: colorMode,
      is_duplex: isDuplex,
      paper_size: paperSize,
    });
    setSavingEdit(false);
    if (!res.ok) {
      Alert.alert('No pudimos guardar', res.message);
      return;
    }
    setEditing(false);
    refresh();
  };

  const onAddMoreDocs = async () => {
    const pick = await DocumentPicker.getDocumentAsync({
      multiple: true,
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (pick.canceled) return;

    setUploading(true);
    const fd = new FormData();
    pick.assets.forEach((a) => {
      fd.append('files', {
        uri: a.uri,
        name: a.name,
        type: a.mimeType ?? 'application/octet-stream',
      } as any);
    });
    const res = await PrintJobsService.uploadDocument(job.id, fd);
    setUploading(false);
    if (!res.ok) {
      Alert.alert('No pudimos subir', res.message);
      return;
    }
    refresh();
  };

  const onDeleteDoc = (docId: number) => {
    Alert.alert('Eliminar documento', '¿Seguro que quieres quitar este archivo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const res = await PrintJobsService.deleteDocument(job.id, docId);
          if (!res.ok) Alert.alert('Error', res.message);
          refresh();
        },
      },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: `Pedido #${job.id}` }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={styles.headerRow}>
          <StatusBadge status={job.status} />
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>Realtime: {status}</Text>
        </View>

        <View style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Impresora</Text>
          <Text style={{ color: theme.text }}>{job.printer.name}</Text>
          <Text style={{ color: theme.textMuted }}>{job.printer.address}</Text>
        </View>

        {/* Documentos */}
        <View style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Documentos ({documents.length})
          </Text>

          {documents.length === 0 && (
            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 8 }}>
              Aún no hay archivos en este pedido.
            </Text>
          )}

          {documents.map((d) => (
            <View
              key={d.id}
              style={[styles.docRow, { borderColor: theme.border }]}
            >
              <Ionicons
                name={(d.original_filename || '').match(/\.(png|jpe?g|webp|gif)$/i) ? 'image' : 'document'}
                size={18}
                color={theme.text}
                style={{ marginRight: 8 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text }} numberOfLines={1}>
                  {d.original_filename || `Documento #${d.id}`}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                  {Math.max(1, d.pages_count || 1)} pág.
                </Text>
              </View>
              {isClient && isPending && (
                <Pressable onPress={() => onDeleteDoc(d.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={theme.danger} />
                </Pressable>
              )}
            </View>
          ))}

          {isClient && isPending && (
            <Pressable
              onPress={onAddMoreDocs}
              style={[styles.addBtn, { borderColor: theme.primary }]}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color={theme.primary} />
              ) : (
                <>
                  <Ionicons name="add" size={18} color={theme.primary} />
                  <Text style={{ color: theme.primary, fontWeight: '600', marginLeft: 4 }}>
                    Agregar más archivos
                  </Text>
                </>
              )}
            </Pressable>
          )}
        </View>

        {/* Detalle / Edición */}
        <View style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>Detalle</Text>
            {isClient && isPending && !editing && (
              <Pressable onPress={() => setEditing(true)} hitSlop={8}>
                <Text style={{ color: theme.primary, fontWeight: '600' }}>Editar</Text>
              </Pressable>
            )}
          </View>

          {!editing ? (
            <>
              <Text style={{ color: theme.text }}>
                {totalPages} {totalPages === 1 ? 'página' : 'páginas'} × {job.copies} {job.copies > 1 ? 'copias' : 'copia'}
              </Text>
              <Text style={{ color: theme.text }}>
                {job.color_mode === 'color' ? 'Color' : 'Blanco y negro'} · {job.paper_size === 'letter' ? 'Carta' : 'Oficio'} {job.is_duplex ? '· Dúplex' : ''}
              </Text>
              <Text style={{ color: theme.text, marginTop: 8, fontWeight: '700', fontSize: 18 }}>
                ${Math.round(job.total_price).toLocaleString('es-CL')} CLP
              </Text>
            </>
          ) : (
            <View>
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
                />
              </View>
              <View style={[styles.row, { borderColor: theme.border }]}>
                <Text style={{ color: theme.text }}>Doble cara</Text>
                <Switch value={isDuplex} onValueChange={setIsDuplex} />
              </View>
              <View style={[styles.row, { borderColor: theme.border }]}>
                <Text style={{ color: theme.text }}>Tamaño Carta</Text>
                <Switch
                  value={paperSize === 'letter'}
                  onValueChange={(v) => setPaperSize(v ? 'letter' : 'legal')}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <BtnPrimary
                    label={savingEdit ? 'Guardando…' : 'Guardar cambios'}
                    onPress={onSaveEdit}
                    loading={savingEdit}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <BtnSecondary label="Cancelar" onPress={() => setEditing(false)} />
                </View>
              </View>
            </View>
          )}
        </View>

        {isClient && isPending && (
          <BtnPrimary
            label={canPay ? 'Pagar con Flow' : 'Agrega documentos para pagar'}
            onPress={onPay}
            disabled={!canPay}
          />
        )}

        {isClient && job.status === 'ready' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgElevated, borderColor: theme.border, alignItems: 'center' },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>Tu QR de retiro</Text>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 12 }}>
              Muestra este código al anfitrión:
            </Text>
            <View style={{ backgroundColor: '#ffffff', padding: 16, borderRadius: 8 }}>
              <QRCode value={qrPayload} size={220} />
            </View>
          </View>
        )}

        {isHost && job.status === 'paid' && (
          <View style={styles.actions}>
            <BtnPrimary
              label="Aceptar"
              onPress={() => callAndRefresh(() => PrintJobsService.accept(job.id))}
            />
            <View style={{ height: 10 }} />
            <BtnSecondary
              label="Rechazar"
              onPress={() => callAndRefresh(() => PrintJobsService.reject(job.id))}
            />
          </View>
        )}
        {isHost && job.status === 'accepted' && (
          <BtnPrimary
            label="Iniciar impresión"
            onPress={() => callAndRefresh(() => PrintJobsService.startPrinting(job.id))}
          />
        )}
        {isHost && job.status === 'printing' && (
          <BtnPrimary
            label="Marcar como listo"
            onPress={() => callAndRefresh(() => PrintJobsService.ready(job.id))}
          />
        )}

        <BtnSecondary
          label="Abrir chat"
          onPress={() => router.push(`/chat/${job.id}`)}
          style={{ marginTop: 16 }}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, marginVertical: 8 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 6,
  },
  addBtn: {
    marginTop: 8,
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
  actions: { marginTop: 12 },
});
