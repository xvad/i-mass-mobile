import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import * as Location from 'expo-location';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { AuthService } from '@/services/shared/auth.service';
import { Role } from '@/config';

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const role = (params.role === 'host' ? 'host' : 'client') as Role;
  const router = useRouter();
  const { signIn } = useAuth();
  const { theme } = useTheme();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [printerName, setPrinterName] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (role !== 'host') return;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const pos = await Location.getCurrentPositionAsync({});
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })();
  }, [role]);

  const onSubmit = async () => {
    if (!firstName || !lastName || !email || !password) {
      Alert.alert('Faltan datos', 'Completa los campos obligatorios.');
      return;
    }
    setLoading(true);
    let res;
    if (role === 'host') {
      if (!printerName || !address || !coords) {
        setLoading(false);
        Alert.alert('Faltan datos', 'Completa los datos de tu impresora y ubicación.');
        return;
      }
      res = await AuthService.registerHost({
        first_name: firstName,
        last_name: lastName,
        email: email.trim(),
        phone: phone || undefined,
        password,
        printer_name: printerName,
        address,
        lat: coords.lat,
        lng: coords.lng,
      });
    } else {
      res = await AuthService.registerClient({
        first_name: firstName,
        last_name: lastName,
        email: email.trim(),
        phone: phone || undefined,
        password,
      });
    }
    setLoading(false);
    if (!res.ok) {
      Alert.alert('No pudimos crear la cuenta', res.message);
      return;
    }
    await signIn(res.data.token, res.data.user, role);
    router.replace(role === 'host' ? '/(host-tabs)/jobs' : '/(client-tabs)/home');
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: theme.text }]}>Crear cuenta</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {role === 'host' ? 'Registro Anfitrión' : 'Registro Cliente'}
          </Text>

          <InputField label="Nombre" value={firstName} onChangeText={setFirstName} />
          <InputField label="Apellido" value={lastName} onChangeText={setLastName} />
          <InputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <InputField label="Teléfono (opcional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <InputField label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry />

          {role === 'host' && (
            <>
              <InputField label="Nombre de la impresora" value={printerName} onChangeText={setPrinterName} />
              <InputField label="Dirección" value={address} onChangeText={setAddress} />
              <Text style={{ color: theme.textMuted, marginBottom: 12, fontSize: 12 }}>
                {coords
                  ? `Ubicación detectada: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                  : 'Esperando permiso de ubicación…'}
              </Text>
            </>
          )}

          <BtnPrimary label="Crear cuenta" onPress={onSubmit} loading={loading} />
          <Link href={`/(auth)/login?role=${role}`} style={[styles.link, { color: theme.primary }]}>
            ¿Ya tienes cuenta? Inicia sesión
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 24, paddingBottom: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 16 },
  link: { textAlign: 'center', marginTop: 16, fontSize: 14, fontWeight: '600' },
});
