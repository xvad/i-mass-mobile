import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_DEFAULT, Region } from 'react-native-maps';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/default/Screen';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { AuthService } from '@/services/shared/auth.service';
import { Role } from '@/config';

const DEFAULT_REGION: Region = {
  latitude: -33.4489,
  longitude: -70.6693,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const role = (params.role === 'host' ? 'host' : 'client') as Role;
  const router = useRouter();
  const { signIn } = useAuth();
  const { theme } = useTheme();

  const scrollRef = useRef<ScrollView>(null);
  const fieldOffsets = useRef<Record<string, number>>({});
  const mapRef = useRef<MapView | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [printerName, setPrinterName] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapVisible, setMapVisible] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const onFieldLayout = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      fieldOffsets.current[key] = e.nativeEvent.layout.y;
    },
    [],
  );

  const scrollToField = useCallback((key: string) => {
    setTimeout(
      () => {
        const y = fieldOffsets.current[key];
        if (y != null) {
          scrollRef.current?.scrollTo({ y: Math.max(y - 24, 0), animated: true });
        }
      },
      Platform.OS === 'android' ? 120 : 60,
    );
  }, []);

  const centerMap = useCallback((lat: number, lng: number) => {
    mapRef.current?.animateToRegion(
      { latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 },
      600,
    );
  }, []);

  const detectLocation = useCallback(async () => {
    setLocationError(null);
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setLocationError(
          'Necesitamos permiso de ubicación para registrar tu local. Actívalo y reintenta.',
        );
        return;
      }
      const services = await Location.hasServicesEnabledAsync();
      if (!services) {
        setLocationError('El GPS está desactivado. Actívalo en tu teléfono y reintenta.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      centerMap(pos.coords.latitude, pos.coords.longitude);
    } catch {
      setLocationError(
        'No pudimos obtener tu ubicación. Reintenta o revisa los permisos del teléfono.',
      );
    } finally {
      setLocating(false);
    }
  }, [centerMap]);

  const geocodeAddress = useCallback(async () => {
    const q = address.trim();
    if (!q) {
      setLocationError('Escribe la dirección para buscarla en el mapa.');
      return;
    }
    setLocationError(null);
    setGeocoding(true);
    try {
      const results = await Location.geocodeAsync(q);
      if (results?.length) {
        const c = { lat: results[0].latitude, lng: results[0].longitude };
        setCoords(c);
        centerMap(c.lat, c.lng);
      } else {
        setLocationError('No encontramos esa dirección. Ajusta el pin manualmente en el mapa.');
      }
    } catch {
      setLocationError('No pudimos buscar la dirección. Ajusta el pin manualmente en el mapa.');
    } finally {
      setGeocoding(false);
    }
  }, [address, centerMap]);

  const openMap = useCallback(() => {
    setMapVisible(true);
    if (address.trim()) {
      geocodeAddress();
    } else if (!coords) {
      detectLocation();
    } else {
      centerMap(coords.lat, coords.lng);
    }
    scrollToField('mapSection');
  }, [address, coords, geocodeAddress, detectLocation, centerMap, scrollToField]);

  useEffect(() => {
    if (role !== 'host') return;
    detectLocation();
  }, [role, detectLocation]);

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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.title, { color: theme.text }]}>Crear cuenta</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {role === 'host' ? 'Registro Anfitrión' : 'Registro Cliente'}
          </Text>

          <View onLayout={onFieldLayout('firstName')}>
            <InputField
              label="Nombre"
              value={firstName}
              onChangeText={setFirstName}
              onFocus={() => scrollToField('firstName')}
            />
          </View>
          <View onLayout={onFieldLayout('lastName')}>
            <InputField
              label="Apellido"
              value={lastName}
              onChangeText={setLastName}
              onFocus={() => scrollToField('lastName')}
            />
          </View>
          <View onLayout={onFieldLayout('email')}>
            <InputField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              onFocus={() => scrollToField('email')}
            />
          </View>
          <View onLayout={onFieldLayout('phone')}>
            <InputField
              label="Teléfono (opcional)"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              onFocus={() => scrollToField('phone')}
            />
          </View>
          <View onLayout={onFieldLayout('password')}>
            <InputField
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              onFocus={() => scrollToField('password')}
            />
          </View>

          {role === 'host' && (
            <>
              <View onLayout={onFieldLayout('printerName')}>
                <InputField
                  label="Nombre de la impresora"
                  value={printerName}
                  onChangeText={setPrinterName}
                  onFocus={() => scrollToField('printerName')}
                />
              </View>
              <View onLayout={onFieldLayout('address')}>
                <InputField
                  label="Dirección"
                  value={address}
                  onChangeText={setAddress}
                  onFocus={() => scrollToField('address')}
                />
              </View>

              <View onLayout={onFieldLayout('mapSection')}>
                <Pressable
                  onPress={openMap}
                  style={[styles.mapBtn, { borderColor: theme.primary }]}
                >
                  <Ionicons name="map-outline" size={18} color={theme.primary} />
                  <Text style={[styles.mapBtnText, { color: theme.primary }]}>
                    {mapVisible ? 'Buscar dirección en el mapa' : 'Ubicar en el mapa'}
                  </Text>
                  {geocoding && <ActivityIndicator size="small" color={theme.primary} />}
                </Pressable>

                {coords ? (
                  <Text style={[styles.statusText, { color: theme.success }]}>
                    Ubicación lista: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </Text>
                ) : locationError ? (
                  <Text style={[styles.statusText, { color: theme.danger }]}>{locationError}</Text>
                ) : (
                  <Text style={[styles.statusText, { color: theme.textMuted }]}>
                    {locating ? 'Detectando ubicación…' : 'Toca “Ubicar en el mapa” para fijar tu local.'}
                  </Text>
                )}

                {locationError && coords && (
                  <Text style={[styles.statusText, { color: theme.danger }]}>{locationError}</Text>
                )}

                {mapVisible && (
                  <View style={[styles.mapWrap, { borderColor: theme.border }]}>
                    <MapView
                      ref={mapRef}
                      provider={PROVIDER_DEFAULT}
                      style={styles.map}
                      initialRegion={
                        coords
                          ? {
                              latitude: coords.lat,
                              longitude: coords.lng,
                              latitudeDelta: 0.01,
                              longitudeDelta: 0.01,
                            }
                          : DEFAULT_REGION
                      }
                      onPress={(e) =>
                        setCoords({
                          lat: e.nativeEvent.coordinate.latitude,
                          lng: e.nativeEvent.coordinate.longitude,
                        })
                      }
                    >
                      {coords && (
                        <Marker
                          draggable
                          coordinate={{ latitude: coords.lat, longitude: coords.lng }}
                          onDragEnd={(e) =>
                            setCoords({
                              lat: e.nativeEvent.coordinate.latitude,
                              lng: e.nativeEvent.coordinate.longitude,
                            })
                          }
                        />
                      )}
                    </MapView>
                    <Text style={[styles.mapHelp, { color: theme.textMuted }]}>
                      Arrastra el pin o toca el mapa para ajustar la ubicación exacta de tu local.
                    </Text>
                    <Pressable onPress={detectLocation} style={styles.useGpsBtn}>
                      <Ionicons name="locate-outline" size={16} color={theme.primary} />
                      <Text style={[styles.useGpsText, { color: theme.primary }]}>
                        Usar mi ubicación actual (GPS)
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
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
  scroll: { paddingTop: 24, paddingBottom: 80 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 16 },
  link: { textAlign: 'center', marginTop: 16, fontSize: 14, fontWeight: '600' },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  mapBtnText: { fontSize: 14, fontWeight: '600' },
  statusText: { fontSize: 12, marginBottom: 8 },
  mapWrap: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 14,
  },
  map: { width: '100%', height: 240 },
  mapHelp: { fontSize: 12, paddingHorizontal: 12, paddingTop: 10 },
  useGpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  useGpsText: { fontSize: 13, fontWeight: '600' },
});
