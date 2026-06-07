import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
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
import { ColorMode, PaperSize, PrintJobDocument, Printer } from '@/models';

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = Number(id);
  const { theme } = useTheme();
  const { role } = useAuth();
  const router = useRouter();
  const { job, loading, status, refresh } = useJobStatus(
    Number.isFinite(jobId) ? jobId : null,
  );

  const [uploading, setUploading] = useState(false);
  const [expandedDocId, setExpandedDocId] = useState<number | null>(null);
  // Estado local mientras el usuario edita un doc (antes de guardar)
  const [docEdits, setDocEdits] = useState<
    Record<number, Partial<PrintJobDocument>>
  >({});
  const [savingDocId, setSavingDocId] = useState<number | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<number | null>(null);
  const [rejectVisible, setRejectVisible] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const qrPayload = useMemo(
    () => (job ? JSON.stringify({ job_id: job.id, qr_code: job.qr_code }) : ''),
    [job],
  );

  const setDocEdit = useCallback(
    (docId: number, patch: Partial<PrintJobDocument>) => {
      setDocEdits((prev) => ({ ...prev, [docId]: { ...prev[docId], ...patch } }));
    },
    [],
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
  const canPay = isClient && isPending && documents.length > 0;

  // Como el back devuelve printer parcial en algunas vistas, usamos cast a Printer para opciones.
  const printerForOptions = job.printer as unknown as Printer;

  const onPay = () => {
    if (!canPay) {
      Alert.alert(
        'Faltan documentos',
        'Debes agregar al menos un archivo antes de pagar.',
      );
      return;
    }
    router.push(`/payment/${job.id}`);
  };

  const callAndRefresh = async (
    fn: () => Promise<{ ok: boolean; message?: string }>,
  ) => {
    const res = await fn();
    if (!res.ok) Alert.alert('Error', res.message ?? 'Acción fallida');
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

  const saveDoc = async (doc: PrintJobDocument) => {
    const edits = docEdits[doc.id];
    if (!edits || Object.keys(edits).length === 0) {
      setExpandedDocId(null);
      return;
    }
    setSavingDocId(doc.id);
    const res = await PrintJobsService.updateDocument(job.id, doc.id, edits);
    setSavingDocId(null);
    if (!res.ok) {
      Alert.alert('No pudimos guardar', res.message);
      return;
    }
    setDocEdits((prev) => {
      const { [doc.id]: _, ...rest } = prev;
      return rest;
    });
    setExpandedDocId(null);
    refresh();
  };

  const getDocValue = <K extends keyof PrintJobDocument>(
    doc: PrintJobDocument,
    key: K,
  ): PrintJobDocument[K] => {
    const edit = docEdits[doc.id]?.[key];
    return edit !== undefined ? (edit as PrintJobDocument[K]) : doc[key];
  };

  const onDownloadDoc = async (d: PrintJobDocument) => {
    if (!d.file) {
      Alert.alert('Sin archivo', 'Este documento no tiene archivo disponible.');
      return;
    }
    try {
      setDownloadingDocId(d.id);
      const rawName = d.original_filename || `documento-${d.id}`;
      const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const target = `${FileSystem.cacheDirectory}${Date.now()}_${safeName}`;
      const { uri } = await FileSystem.downloadAsync(d.file, target);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { dialogTitle: rawName });
      } else {
        Alert.alert('Descargado', `Archivo guardado en:\n${uri}`);
      }
    } catch {
      Alert.alert('Error', 'No pudimos descargar el archivo. Revisa tu conexión.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const submitReject = async () => {
    const reason = rejectReason.trim();
    if (!reason) {
      Alert.alert('Falta el motivo', 'Escribe el motivo del rechazo para continuar.');
      return;
    }
    setRejecting(true);
    const res = await PrintJobsService.reject(job.id, reason);
    setRejecting(false);
    if (!res.ok) {
      Alert.alert('Error', res.message ?? 'No se pudo rechazar el pedido.');
      return;
    }
    setRejectVisible(false);
    setRejectReason('');
    refresh();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: `Pedido #${job.id}` }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={styles.headerRow}>
          <StatusBadge status={job.status} />
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            Realtime: {status}
          </Text>
        </View>

        {/* RECHAZO + TRAZABILIDAD DE DEVOLUCIÓN */}
        {job.status === 'rejected' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgElevated, borderColor: theme.danger },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.danger }]}>
              Pedido rechazado
            </Text>
            <Text style={{ color: theme.text, fontSize: 14 }}>
              {job.rejection_reason || 'El anfitrión rechazó este pedido.'}
            </Text>

            {job.payment?.status === 'refunded' && (
              <View style={[styles.refundRow, { borderColor: theme.border }]}>
                <Ionicons name="checkmark-circle" size={18} color={theme.success} />
                <Text style={{ color: theme.success, fontSize: 13, marginLeft: 6 }}>
                  Dinero reembolsado
                  {job.payment.refunded_at
                    ? ` el ${new Date(job.payment.refunded_at).toLocaleDateString('es-CL')}`
                    : ''}
                  .
                </Text>
              </View>
            )}
            {job.payment?.status === 'refund_pending' && (
              <View style={[styles.refundRow, { borderColor: theme.border }]}>
                <Ionicons name="time-outline" size={18} color={theme.warning} />
                <Text style={{ color: theme.warning, fontSize: 13, marginLeft: 6 }}>
                  Devolución en proceso. Te reembolsaremos a la brevedad.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* IMPRESORA */}
        <Card theme={theme} title="Impresora">
          <Text style={{ color: theme.text, fontWeight: '600' }}>
            {job.printer.name}
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 13 }}>
            {job.printer.address}
          </Text>
        </Card>

        {/* DOCUMENTOS — cada uno con SUS opciones */}
        <Card theme={theme} title={`Documentos (${documents.length})`}>
          {documents.length === 0 && (
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>
              Aún no hay archivos en este pedido.
            </Text>
          )}

          {documents.map((d) => {
            const isImage = (d.original_filename || '').match(
              /\.(png|jpe?g|webp|gif)$/i,
            );
            const expanded = expandedDocId === d.id;
            const copies = (getDocValue(d, 'copies') as number) ?? 1;
            const colorMode =
              (getDocValue(d, 'color_mode') as ColorMode) ?? 'bw';
            const paperSize =
              (getDocValue(d, 'paper_size') as PaperSize) ?? 'letter';
            const isDuplex = (getDocValue(d, 'is_duplex') as boolean) ?? false;

            return (
              <View
                key={d.id}
                style={[styles.docCard, { borderColor: theme.border }]}
              >
                <Pressable
                  style={styles.docHeader}
                  onPress={() =>
                    isClient && isPending
                      ? setExpandedDocId(expanded ? null : d.id)
                      : undefined
                  }
                  hitSlop={8}
                >
                  <Ionicons
                    name={isImage ? 'image' : 'document-text'}
                    size={22}
                    color={theme.primary}
                  />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text
                      style={{ color: theme.text, fontWeight: '600' }}
                      numberOfLines={1}
                    >
                      {d.original_filename || `Documento #${d.id}`}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                      {Math.max(1, d.pages_count || 1)} pág · {copies}× ·{' '}
                      {colorMode === 'color' ? 'Color' : 'B/N'} ·{' '}
                      {paperSize === 'letter' ? 'Carta' : 'Oficio'}
                      {isDuplex ? ' · Dúplex' : ''}
                    </Text>
                    {typeof d.subtotal === 'number' && (
                      <Text
                        style={{
                          color: theme.text,
                          fontWeight: '700',
                          fontSize: 14,
                          marginTop: 2,
                        }}
                      >
                        ${d.subtotal.toLocaleString('es-CL')} CLP
                      </Text>
                    )}
                  </View>

                  {d.file && (
                    <Pressable
                      onPress={() => onDownloadDoc(d)}
                      hitSlop={10}
                      style={{ marginRight: 10 }}
                      disabled={downloadingDocId === d.id}
                    >
                      {downloadingDocId === d.id ? (
                        <ActivityIndicator size="small" color={theme.primary} />
                      ) : (
                        <Ionicons
                          name="download-outline"
                          size={20}
                          color={theme.primary}
                        />
                      )}
                    </Pressable>
                  )}

                  {isClient && isPending && (
                    <Pressable
                      onPress={() => onDeleteDoc(d.id)}
                      hitSlop={10}
                      style={{ marginRight: 6 }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color={theme.danger}
                      />
                    </Pressable>
                  )}

                  {isClient && isPending && (
                    <Ionicons
                      name={expanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={theme.textMuted}
                    />
                  )}
                </Pressable>

                {expanded && isClient && isPending && (
                  <View
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <InputField
                      label="Copias"
                      value={String(copies)}
                      onChangeText={(v) =>
                        setDocEdit(d.id, {
                          copies: Math.max(1, parseInt(v, 10) || 1),
                        })
                      }
                      keyboardType="number-pad"
                    />
                    <InputField
                      label="Páginas (manual)"
                      value={String(getDocValue(d, 'pages_count') ?? 1)}
                      onChangeText={(v) =>
                        setDocEdit(d.id, {
                          pages_count: Math.max(1, parseInt(v, 10) || 1),
                        })
                      }
                      keyboardType="number-pad"
                    />
                    <View style={[styles.row, { borderColor: theme.border }]}>
                      <Text style={{ color: theme.text }}>Color</Text>
                      <Switch
                        value={colorMode === 'color'}
                        onValueChange={(v) =>
                          setDocEdit(d.id, { color_mode: v ? 'color' : 'bw' })
                        }
                        disabled={!printerForOptions.supports_color}
                      />
                    </View>
                    <View style={[styles.row, { borderColor: theme.border }]}>
                      <Text style={{ color: theme.text }}>Doble cara</Text>
                      <Switch
                        value={isDuplex}
                        onValueChange={(v) =>
                          setDocEdit(d.id, { is_duplex: v })
                        }
                        disabled={!printerForOptions.supports_duplex}
                      />
                    </View>
                    <View style={[styles.row, { borderColor: theme.border }]}>
                      <Text style={{ color: theme.text }}>Tamaño Carta</Text>
                      <Switch
                        value={paperSize === 'letter'}
                        onValueChange={(v) =>
                          setDocEdit(d.id, {
                            paper_size: v ? 'letter' : 'legal',
                          })
                        }
                      />
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <View style={{ flex: 1 }}>
                        <BtnPrimary
                          label="Guardar"
                          onPress={() => saveDoc(d)}
                          loading={savingDocId === d.id}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <BtnSecondary
                          label="Cancelar"
                          onPress={() => {
                            setDocEdits((prev) => {
                              const { [d.id]: _, ...rest } = prev;
                              return rest;
                            });
                            setExpandedDocId(null);
                          }}
                        />
                      </View>
                    </View>
                  </View>
                )}
              </View>
            );
          })}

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
                  <Text
                    style={{
                      color: theme.primary,
                      fontWeight: '600',
                      marginLeft: 4,
                    }}
                  >
                    Agregar más archivos
                  </Text>
                </>
              )}
            </Pressable>
          )}
        </Card>

        {/* TOTAL */}
        <Card theme={theme} title="Total">
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 24 }}>
            ${Math.round(job.total_price).toLocaleString('es-CL')} CLP
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
            Suma de los subtotales de cada documento.
          </Text>
        </Card>

        {isClient && isPending && (
          <BtnPrimary
            label={canPay ? 'Pagar' : 'Agrega documentos para pagar'}
            onPress={onPay}
            disabled={!canPay}
          />
        )}

        {isClient && job.status === 'ready' && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.bgElevated,
                borderColor: theme.border,
                alignItems: 'center',
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Tu QR de retiro
            </Text>
            <Text
              style={{
                color: theme.textMuted,
                fontSize: 12,
                marginBottom: 12,
              }}
            >
              Muestra este código al anfitrión:
            </Text>
            <View
              style={{
                backgroundColor: '#ffffff',
                padding: 16,
                borderRadius: 8,
              }}
            >
              <QRCode value={qrPayload} size={220} />
            </View>
          </View>
        )}

        {isHost && job.status === 'paid' && (
          <View style={styles.actions}>
            <BtnPrimary
              label="Aceptar"
              onPress={() =>
                callAndRefresh(() => PrintJobsService.accept(job.id))
              }
            />
            <View style={{ height: 10 }} />
            <BtnSecondary
              label="Rechazar"
              onPress={() => {
                setRejectReason('');
                setRejectVisible(true);
              }}
            />
          </View>
        )}
        {isHost && job.status === 'accepted' && (
          <BtnPrimary
            label="Iniciar impresión"
            onPress={() =>
              callAndRefresh(() => PrintJobsService.startPrinting(job.id))
            }
          />
        )}
        {isHost && job.status === 'printing' && (
          <BtnPrimary
            label="Marcar como listo"
            onPress={() =>
              callAndRefresh(() => PrintJobsService.ready(job.id))
            }
          />
        )}

        <BtnSecondary
          label="Abrir chat"
          onPress={() => router.push(`/chat/${job.id}`)}
          style={{ marginTop: 16 }}
        />
      </ScrollView>

      <Modal
        visible={rejectVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Rechazar pedido
            </Text>
            <Text
              style={{ color: theme.textMuted, fontSize: 13, marginBottom: 12 }}
            >
              Indica el motivo. El cliente lo verá y se reembolsará su pago
              automáticamente.
            </Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Ej: No tengo papel oficio disponible…"
              placeholderTextColor={theme.textMuted}
              multiline
              style={[
                styles.reasonInput,
                {
                  color: theme.text,
                  borderColor: theme.border,
                  backgroundColor: theme.bg,
                },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <View style={{ flex: 1 }}>
                <BtnSecondary
                  label="Cancelar"
                  onPress={() => setRejectVisible(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <BtnPrimary
                  label="Rechazar"
                  onPress={submitReject}
                  loading={rejecting}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const Card: React.FC<{
  theme: any;
  title: string;
  children: React.ReactNode;
}> = ({ theme, title, children }) => (
  <View
    style={[
      styles.card,
      { backgroundColor: theme.bgElevated, borderColor: theme.border },
    ]}
  >
    <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, marginVertical: 8 },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  docCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  docHeader: { flexDirection: 'row', alignItems: 'center' },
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
  refundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
  },
  reasonInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 14,
  },
});
