import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useExpoPushToken } from '@/hooks/useExpoPushToken';

export default function Gate() {
  const { bootstrapped, role } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();
  useExpoPushToken();

  useEffect(() => {
    if (!bootstrapped) return;
    if (!role) router.replace('/(auth)/login');
    else if (role === 'host') router.replace('/(host-tabs)/jobs');
    else router.replace('/(client-tabs)/home');
  }, [bootstrapped, role, router]);

  if (!bootstrapped) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }
  return <Redirect href="/(auth)/login" />;
}
