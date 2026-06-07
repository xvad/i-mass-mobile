import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { BtnSecondary } from '@/components/buttons/BtnSecondary';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { AuthService } from '@/services/shared/auth.service';
import { Role, normalizeRole } from '@/config';
import { AuthResponse, User } from '@/models';

const HOME_BY_ROLE: Record<Role, Href> = {
  client: '/(client-tabs)/home',
  host: '/(host-tabs)/jobs',
};

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingSession, setPendingSession] = useState<AuthResponse | null>(null);

  const enterAs = async (token: string, user: User, role: Role) => {
    await signIn(token, user, role);
    router.replace(HOME_BY_ROLE[role]);
  };

  const onSubmit = async () => {
    if (!email || !password) {
      Alert.alert('Faltan datos', 'Completa email y contraseña.');
      return;
    }
    setLoading(true);
    const res = await AuthService.login({ email: email.trim(), password });
    setLoading(false);
    if (!res.ok) {
      Alert.alert('No pudimos iniciar sesión', res.message);
      return;
    }

    const { token, user } = res.data;
    const available = (user.available_roles || []).map(normalizeRole).filter(Boolean) as Role[];

    if (available.length > 1) {
      setPendingSession(res.data);
      return;
    }

    const finalRole = available[0] || normalizeRole(user.role) || 'client';
    await enterAs(token, user, finalRole);
  };

  const cancelRoleChoice = () => setPendingSession(null);

  const confirmRoleChoice = async (role: Role) => {
    if (!pendingSession) return;
    const session = pendingSession;
    setPendingSession(null);
    await enterAs(session.token, session.user, role);
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.brand, { color: theme.primary }]}>i-mass</Text>
          <Text style={[styles.title, { color: theme.text }]}>Iniciar sesión</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Imprime cerca tuyo o atiende pedidos en tu impresora.
          </Text>

          <InputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <InputField label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry />
          <BtnPrimary label="Entrar" onPress={onSubmit} loading={loading} />

          <View style={styles.registerBlock}>
            <Text style={[styles.registerLabel, { color: theme.textMuted }]}>¿No tienes cuenta?</Text>
            <BtnSecondary
              label="Registrarme como Cliente"
              onPress={() => router.push('/(auth)/register?role=client')}
            />
            <View style={{ height: 8 }} />
            <BtnSecondary
              label="Registrar mi impresora (Anfitrión)"
              onPress={() => router.push('/(auth)/register?role=host')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        animationType="fade"
        transparent
        visible={pendingSession !== null}
        onRequestClose={cancelRoleChoice}
      >
        <Pressable style={styles.backdrop} onPress={cancelRoleChoice}>
          <Pressable style={[styles.sheet, { backgroundColor: theme.bg }]} onPress={() => undefined}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>¿Cómo quieres entrar?</Text>
            <Text style={[styles.sheetSubtitle, { color: theme.textMuted }]}>
              Tu cuenta puede operar como Anfitrión o como Cliente. Elige el modo para esta sesión.
            </Text>

            <Pressable
              style={[styles.choice, { borderColor: theme.primary }]}
              onPress={() => confirmRoleChoice('host')}
            >
              <Text style={[styles.choiceTitle, { color: theme.text }]}>Anfitrión</Text>
              <Text style={[styles.choiceDesc, { color: theme.textMuted }]}>
                Recibe pedidos y administra tu impresora.
              </Text>
            </Pressable>

            <Pressable
              style={[styles.choice, { borderColor: theme.primary }]}
              onPress={() => confirmRoleChoice('client')}
            >
              <Text style={[styles.choiceTitle, { color: theme.text }]}>Cliente</Text>
              <Text style={[styles.choiceDesc, { color: theme.textMuted }]}>
                Busca impresoras cercanas y envía documentos a imprimir.
              </Text>
            </Pressable>

            <Pressable style={styles.cancelBtn} onPress={cancelRoleChoice}>
              <Text style={[styles.cancelText, { color: theme.textMuted }]}>Cancelar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 40, paddingBottom: 32 },
  brand: { fontSize: 36, fontWeight: '800', letterSpacing: -1, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 24 },
  registerBlock: { marginTop: 28 },
  registerLabel: { fontSize: 13, marginBottom: 10, textAlign: 'center' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 32,
  },
  sheetTitle: { fontSize: 20, fontWeight: '700', marginBottom: 6 },
  sheetSubtitle: { fontSize: 13, marginBottom: 16 },
  choice: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  choiceTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  choiceDesc: { fontSize: 13 },
  cancelBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  cancelText: { fontSize: 14, fontWeight: '600' },
});
