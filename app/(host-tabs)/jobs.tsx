import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { StatusBadge } from '@/components/default/StatusBadge';
import { useTheme } from '@/contexts/ThemeContext';
import { useHostInbox } from '@/hooks/useHostInbox';

export default function HostJobs() {
  const { theme } = useTheme();
  const router = useRouter();
  const { jobs, loading, refresh } = useHostInbox();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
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
      <Text style={[styles.title, { color: theme.text }]}>Pedidos entrantes</Text>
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
            <Text style={{ color: theme.textMuted, marginTop: 4 }}>
              {item.client.full_name}
            </Text>
            <Text style={{ color: theme.text, marginTop: 4 }}>
              {item.total_pages} pág × {item.copies} · {item.color_mode === 'color' ? 'Color' : 'B/N'} · {item.paper_size === 'letter' ? 'Carta' : 'Oficio'}
            </Text>
            <Text style={{ color: theme.text, marginTop: 4, fontWeight: '600' }}>
              ${Math.round(item.total_price).toLocaleString('es-CL')} CLP
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={{ color: theme.textMuted, textAlign: 'center', marginTop: 24 }}>
            No hay pedidos por ahora.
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
