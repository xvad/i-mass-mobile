import { StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { BtnSecondary } from '@/components/buttons/BtnSecondary';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export default function HostProfile() {
  const { user, signOut } = useAuth();
  const { theme, mode, toggle } = useTheme();
  const router = useRouter();

  const onLogout = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Perfil de Anfitrión</Text>
      {user && (
        <View style={[styles.card, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <Text style={[styles.name, { color: theme.text }]}>
            {user.first_name} {user.last_name}
          </Text>
          <Text style={{ color: theme.textMuted }}>{user.email}</Text>
        </View>
      )}

      <View style={[styles.row, { borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontSize: 16 }}>Modo oscuro</Text>
        <Switch value={mode === 'dark'} onValueChange={toggle} />
      </View>

      <BtnSecondary label="Cerrar sesión" onPress={onLogout} style={{ marginTop: 24 }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', marginBottom: 16 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 16 },
  name: { fontSize: 18, fontWeight: '600', marginBottom: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
});
