import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { BtnSecondary } from '@/components/buttons/BtnSecondary';
import { Screen } from '@/components/default/Screen';
import { StatusBadge } from '@/components/default/StatusBadge';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintJob, PrintJobDocument } from '@/models';
import { PrintJobsService } from '@/services/shared/print-jobs.service';

const fmtCLP = (n: number) => `$${Math.round(n || 0).toLocaleString('es-CL')} CLP`;

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('es-CL', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const colorModeLabel = (m: string) => (m === 'color' ? 'Color' : 'Blanco y negro');
const paperLabel = (p: string) => (p === 'letter' ? 'Carta' : 'Oficio');

export default function DeliverJobScreen() {
  const { id, qr } = useLocalSearchParams<{ id: string; qr?: string }>();
  const jobId = Number(id);
  const router = useRouter();
  const { theme } = useTheme();

  const [job, setJob] = useState<PrintJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(jobId)) return;
    let active = true;
    (async () => {
      setLoading(true);
      const res = await PrintJobsService.detail(jobId);
      if (!active) return;
      if (!res.ok) {
        setErrorMsg(res.message ?? 'No pudimos cargar el pedido.');
        setLoading(false);
        return;
      }
      const fetched = res.data;
      if (qr && fetched.qr_code && qr !== fetched.qr_code) {
        setErrorMsg('El código QR no corresponde a este pedido.');
        setJob(fetched);
        setLoading(false);
        return;
      }
      setJob(fetched);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [jobId, qr]);

  const onConfirm = async () => {
    if (!job) return;
    if (job.status !== 'ready') {
      Alert.alert(
        'No se puede entregar',
        `El pedido está en estado "${job.status}". Solo se entrega cuando está listo para retiro.`,
      );
      return;
    }
    setSubmitting(true);
    const res = await PrintJobsService.deliver(job.id, job.qr_code);
    setSubmitting(false);
    if (!res.ok) {
      Alert.alert('No pudimos confirmar', res.message);
      return;
    }
    Alert.alert(
      '¡Entrega confirmada!',
      `Pedido #${job.id} entregado al cliente. El pago se libera a tu cuenta.`,
      [{ text: 'OK', onPress: () => router.replace('/(host-tabs)/scan') }],
    );
  };

  if (loading) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Cargando pedido…' }} />
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      </Screen>
    );
  }

  if (!job) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Pedido no encontrado' }} />
        <View style={styles.center}>
          <Ionicons name="alert-circle" size={48} color={theme.danger} />
          <Text style={[styles.errorTitle, { color: theme.text }]}>
            {errorMsg ?? 'Pedido no encontrado'}
          </Text>
          <BtnSecondary label="Volver a escanear" onPress={() => router.back()} style={{ marginTop: 16 }} />
        </View>
      </Screen>
    );
  }

  const docs: PrintJobDocument[] = job.documents ?? [];
  const isReady = job.status === 'ready';
  const isDelivered = job.status === 'delivered';

  return (
    <Screen padded={false}>
      <Stack.Screen options={{ title: `Pedido #${job.id}` }} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {/* ============================ HEADER ============================ */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.kicker, { color: theme.textMuted }]}>PEDIDO</Text>
            <Text style={[styles.bigTitle, { color: theme.text }]}>#{job.id}</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>
              Creado: {fmtDateTime(job.created_at)}
            </Text>
          </View>
          <StatusBadge status={job.status} />
        </View>

        {/* Banner de error de QR si aplica */}
        {errorMsg && (
          <View style={[styles.alertBanner, { backgroundColor: '#7f1d1d' }]}>
            <Ionicons name="warning" size={18} color="#fff" />
            <Text style={styles.alertBannerText}>{errorMsg}</Text>
          </View>
        )}

        {/* Banner de estado si no es ready */}
        {!isReady && !isDelivered && (
          <View style={[styles.alertBanner, { backgroundColor: theme.warning }]}>
            <Ionicons name="information-circle" size={18} color="#fff" />
            <Text style={styles.alertBannerText}>
              Este pedido aún no está listo para retiro (estado: {job.status}).
            </Text>
          </View>
        )}

        {isDelivered && (
          <View style={[styles.alertBanner, { backgroundColor: theme.success }]}>
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.alertBannerText}>
              Este pedido ya fue entregado el {fmtDateTime(job.qr_scanned_at)}.
            </Text>
          </View>
        )}

        {/* ============================ CLIENTE ============================ */}
        <Card title="Cliente" theme={theme}>
          <View style={styles.clientRow}>
            {job.client.avatar ? (
              <Image source={{ uri: job.client.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.primary }]}>
                <Text style={styles.avatarInitial}>
                  {(job.client.first_name?.[0] || job.client.full_name?.[0] || '?').toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.clientName, { color: theme.text }]}>
                {job.client.full_name}
              </Text>
              {!!job.client.email && (
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{job.client.email}</Text>
              )}
              {!!job.client.phone && (
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{job.client.phone}</Text>
              )}
            </View>
          </View>

          {(job.client.phone || job.client.email) && (
            <View style={styles.contactBtns}>
              {!!job.client.phone && (
                <Pressable
                  style={[styles.contactBtn, { borderColor: theme.border }]}
                  onPress={() => Linking.openURL(`tel:${job.client.phone}`)}
                >
                  <Ionicons name="call" size={16} color={theme.primary} />
                  <Text style={[styles.contactBtnText, { color: theme.text }]}>Llamar</Text>
                </Pressable>
              )}
              {!!job.client.phone && (
                <Pressable
                  style={[styles.contactBtn, { borderColor: theme.border }]}
                  onPress={() =>
                    Linking.openURL(`https://wa.me/${job.client.phone?.replace(/\D/g, '')}`)
                  }
                >
                  <Ionicons name="logo-whatsapp" size={16} color={theme.primary} />
                  <Text style={[styles.contactBtnText, { color: theme.text }]}>WhatsApp</Text>
                </Pressable>
              )}
              <Pressable
                style={[styles.contactBtn, { borderColor: theme.border }]}
                onPress={() => router.push(`/chat/${job.id}`)}
              >
                <Ionicons name="chatbubbles" size={16} color={theme.primary} />
                <Text style={[styles.contactBtnText, { color: theme.text }]}>Chat</Text>
              </Pressable>
            </View>
          )}
        </Card>

        {/* ============================ DETALLE DEL PEDIDO ============================ */}
        <Card title="Detalle de impresión" theme={theme}>
          <DataRow label="Páginas totales" value={`${job.total_pages}`} theme={theme} />
          <DataRow label="Copias" value={`${job.copies}`} theme={theme} />
          <DataRow label="Color" value={colorModeLabel(job.color_mode)} theme={theme} />
          <DataRow label="Tamaño" value={paperLabel(job.paper_size)} theme={theme} />
          <DataRow
            label="Doble cara"
            value={job.is_duplex ? 'Sí (dúplex)' : 'No'}
            theme={theme}
          />
        </Card>

        {/* ============================ DOCUMENTOS ============================ */}
        <Card title={`Documentos (${docs.length})`} theme={theme}>
          {docs.length === 0 && (
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>
              No hay documentos en este pedido.
            </Text>
          )}
          {docs.map((d, idx) => {
            const isImage = (d.original_filename || '').match(/\.(png|jpe?g|webp|gif)$/i);
            const copies = d.copies ?? 1;
            const color = (d.color_mode ?? 'bw') === 'color' ? 'Color' : 'B/N';
            const paper = (d.paper_size ?? 'letter') === 'letter' ? 'Carta' : 'Oficio';
            const duplex = d.is_duplex ? ' · Dúplex' : '';
            return (
              <Pressable
                key={d.id}
                style={[styles.docRow, { borderColor: theme.border }]}
                onPress={() => d.file && Linking.openURL(d.file)}
              >
                <Ionicons
                  name={isImage ? 'image' : 'document-text'}
                  size={22}
                  color={theme.primary}
                  style={{ marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '600' }} numberOfLines={1}>
                    #{idx + 1} · {d.original_filename || `Documento #${d.id}`}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                    {Math.max(1, d.pages_count || 1)} pág × {copies} {copies > 1 ? 'copias' : 'copia'}
                    {d.is_id_scan ? ' · Cédula' : ''}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                    {color} · {paper}{duplex}
                  </Text>
                  {typeof d.subtotal === 'number' && (
                    <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13, marginTop: 2 }}>
                      Subtotal: ${d.subtotal.toLocaleString('es-CL')} CLP
                    </Text>
                  )}
                </View>
                {d.file && <Ionicons name="open-outline" size={18} color={theme.textMuted} />}
              </Pressable>
            );
          })}
        </Card>

        {/* ============================ PAGO Y MONTOS ============================ */}
        <Card title="Pago" theme={theme}>
          <DataRow
            label="Total cobrado"
            value={fmtCLP(job.total_price)}
            theme={theme}
            big
          />
          {job.payment && (
            <>
              <DataRow
                label="Comisión plataforma"
                value={`− ${fmtCLP(job.payment.commission_amount)}`}
                theme={theme}
              />
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <DataRow
                label="A tu cuenta"
                value={fmtCLP(job.payment.host_amount)}
                theme={theme}
                emphasis
              />
              <DataRow
                label="Estado del pago"
                value={
                  job.payment.status === 'paid'
                    ? 'Pagado'
                    : job.payment.status === 'rejected'
                    ? 'Rechazado'
                    : job.payment.status === 'refunded'
                    ? 'Reembolsado'
                    : 'Pendiente'
                }
                theme={theme}
              />
              <DataRow
                label="Proveedor"
                value={job.payment.provider}
                theme={theme}
              />
              {!!job.payment.paid_at && (
                <DataRow
                  label="Pagado el"
                  value={fmtDateTime(job.payment.paid_at)}
                  theme={theme}
                />
              )}
            </>
          )}
        </Card>

        {/* ============================ IMPRESORA ============================ */}
        <Card title="Impresora" theme={theme}>
          <Text style={{ color: theme.text, fontWeight: '600', marginBottom: 2 }}>
            {job.printer.name}
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 13 }}>
            {job.printer.address}
          </Text>
        </Card>

        {/* ============================ NOTAS ============================ */}
        {!!job.notes && (
          <Card title="Notas del cliente" theme={theme}>
            <Text style={{ color: theme.text, lineHeight: 20 }}>{job.notes}</Text>
          </Card>
        )}
      </ScrollView>

      {/* ============================ CTA INFERIOR ============================ */}
      <View style={[styles.cta, { backgroundColor: theme.bg, borderColor: theme.border }]}>
        {isReady && (
          <BtnPrimary
            label={submitting ? 'Confirmando…' : 'Confirmar entrega'}
            onPress={onConfirm}
            loading={submitting}
          />
        )}
        {!isReady && (
          <BtnSecondary label="Volver a escanear" onPress={() => router.back()} />
        )}
      </View>
    </Screen>
  );
}

// ============================ Subcomponentes ============================

const Card: React.FC<{ title: string; children: React.ReactNode; theme: any }> = ({
  title,
  children,
  theme,
}) => (
  <View style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
    <Text style={[styles.cardTitle, { color: theme.textMuted }]}>{title}</Text>
    {children}
  </View>
);

const DataRow: React.FC<{
  label: string;
  value: string;
  theme: any;
  big?: boolean;
  emphasis?: boolean;
}> = ({ label, value, theme, big, emphasis }) => (
  <View style={styles.dataRow}>
    <Text style={{ color: theme.textMuted, fontSize: 13 }}>{label}</Text>
    <Text
      style={{
        color: emphasis ? theme.success : theme.text,
        fontSize: big ? 18 : emphasis ? 17 : 14,
        fontWeight: big || emphasis ? '700' : '500',
      }}
    >
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorTitle: { fontSize: 16, fontWeight: '600', marginTop: 12, textAlign: 'center' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 2 },
  bigTitle: { fontSize: 32, fontWeight: '800', marginBottom: 2 },
  card: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#fff', fontWeight: '700', fontSize: 22 },
  clientName: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
  contactBtns: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  contactBtnText: { fontSize: 13, fontWeight: '500' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 6,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  divider: { height: 1, marginVertical: 6 },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  alertBannerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  cta: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
  },
});
