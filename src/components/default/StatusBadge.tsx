import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintJobStatus } from '@/models';

const labelMap: Record<PrintJobStatus, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  printing: 'Imprimiendo',
  ready: 'Listo',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const StatusBadge: React.FC<{ status: PrintJobStatus }> = ({ status }) => {
  const { theme } = useTheme();
  const colorByStatus: Record<PrintJobStatus, string> = {
    pending: theme.warning,
    paid: theme.primary,
    accepted: theme.primary,
    rejected: theme.danger,
    printing: theme.primary,
    ready: theme.success,
    delivered: theme.success,
    cancelled: theme.danger,
  };
  const bg = colorByStatus[status] ?? theme.textMuted;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={styles.label}>{labelMap[status] ?? status}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  label: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
