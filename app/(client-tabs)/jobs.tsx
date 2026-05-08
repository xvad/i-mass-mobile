import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { StatusBadge } from '@/components/default/StatusBadge';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintJobsService } from '@/services/shared/print-jobs.service';
import { PrintJob } from '@/models';

export default function ClientJobs() {
  const { theme } = useTheme();
  const router = useRouter();
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await PrintJobsService.mine();
    if (res.ok) setJobs(res.data);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Mis pedidos</Text>
      <FlatList
        data={jobs}
        keyExtractor={(it) => String(it.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/job/${item.id}`)}
            style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Pedido #{item.id}</Text>
              <StatusBadge status={item.status} />
            </View>
            <Text style={{ color: theme.textMuted, marginTop: 4 }}>{item.printer.name}</Text>
            <Text style={{ color: theme.text, marginTop: 4, fontWeight: '600' }}>
              ${Math.round(item.total_price).toLocaleString('es-CL')} CLP
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={{ color: theme.textMuted, textAlign: 'center', marginTop: 24 }}>
            Aún no tienes pedidos.
          </Text>
        }
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', marginBottom: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 16, borderRadius: 12, borderWidth: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
