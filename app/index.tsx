import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useExpoPushToken } from '@/hooks/useExpoPushToken';

export default function Gate() {
  const { bootstrapped, role } = useAuth();
  const { theme } = useTheme();
  useExpoPushToken();

  if (!bootstrapped) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  // Redirección declarativa según el rol restaurado. Hacerlo en el render (y no
  // en un useEffect) evita una carrera donde el fallback a /login se mostraba
  // antes de que el efecto navegara al home correcto.
  if (role === 'host') return <Redirect href="/(host-tabs)/jobs" />;
  if (role === 'client') return <Redirect href="/(client-tabs)/home" />;
  return <Redirect href="/(auth)/login" />;
}
