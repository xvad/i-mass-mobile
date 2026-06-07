import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { PrintersService } from '@/services/client/printers.service';
import { Printer } from '@/models';

const DEFAULT_REGION = {
  latitude: -23.6509,
  longitude: -70.3975,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

type Coords = { lat: number; lng: number };

const SCREEN_HEIGHT = Dimensions.get('window').height;
const SHEET_COLLAPSED = 200;
const SHEET_EXPANDED = SCREEN_HEIGHT * 0.65;
const CARD_HEIGHT = 168;
const CARD_SEP = 10;

function Chip({
  icon,
  label,
  theme,
  iconColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  theme: ReturnType<typeof useTheme>['theme'];
  iconColor?: string;
}) {
  return (
    <View style={[styles.tag, { backgroundColor: theme.bg, borderColor: theme.border }]}>
      <Ionicons name={icon} size={12} color={iconColor ?? theme.textMuted} />
      <Text style={[styles.tagText, { color: theme.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export default function ClientHome() {
  const { theme, mode } = useTheme();
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);
  const listRef = useRef<FlatList<Printer> | null>(null);
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [coords, setCoords] = useState<Coords>({
    lat: DEFAULT_REGION.latitude,
    lng: DEFAULT_REGION.longitude,
  });
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const sheetHeight = useRef(new Animated.Value(SHEET_COLLAPSED)).current;
  const expandedRef = useRef(false);

  const animateSheet = useCallback(
    (toValue: number) => {
      Animated.spring(sheetHeight, {
        toValue,
        useNativeDriver: false,
        bounciness: 4,
      }).start();
      expandedRef.current = toValue >= SHEET_EXPANDED - 1;
    },
    [sheetHeight],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6,
        onPanResponderMove: (_e, g) => {
          const base = expandedRef.current ? SHEET_EXPANDED : SHEET_COLLAPSED;
          const next = Math.min(
            SHEET_EXPANDED,
            Math.max(SHEET_COLLAPSED, base - g.dy),
          );
          sheetHeight.setValue(next);
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy < -40) animateSheet(SHEET_EXPANDED);
          else if (g.dy > 40) animateSheet(SHEET_COLLAPSED);
          else animateSheet(expandedRef.current ? SHEET_EXPANDED : SHEET_COLLAPSED);
        },
      }),
    [animateSheet, sheetHeight],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setWarning(null);

    let lat = DEFAULT_REGION.latitude;
    let lng = DEFAULT_REGION.longitude;

    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        setWarning('Sin permiso de ubicación. Mostrando Antofagasta.');
      }
    } catch {
      setWarning('No pudimos obtener tu ubicación. Mostrando Antofagasta.');
    }

    setCoords({ lat, lng });

    const res = await PrintersService.nearby({ lat, lng, radius_km: 50 });
    if (res.ok) setPrinters(res.data);
    else setWarning(res.message || 'No se pudieron cargar las impresoras.');

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const region = useMemo(
    () => ({
      latitude: coords.lat,
      longitude: coords.lng,
      latitudeDelta: 0.06,
      longitudeDelta: 0.06,
    }),
    [coords],
  );

  const focusPrinter = useCallback(
    (p: Printer) => {
      setSelectedId(p.id);

      mapRef.current?.animateToRegion(
        {
          latitude: Number(p.lat),
          longitude: Number(p.lng),
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
        500,
      );

      const idx = printers.findIndex((x) => x.id === p.id);
      if (idx >= 0 && listRef.current) {
        // No expandimos el sheet: solo scrolleamos a la card dentro del
        // espacio visible actual. Si el sheet está colapsado, la card
        // resaltada queda en la primera posición visible.
        try {
          listRef.current.scrollToIndex({ index: idx, animated: true, viewPosition: 0 });
        } catch {
          listRef.current.scrollToOffset({
            offset: idx * (CARD_HEIGHT + CARD_SEP),
            animated: true,
          });
        }
      }
    },
    [printers],
  );

  const renderItem = ({ item }: { item: Printer }) => {
    const isSelected = item.id === selectedId;
    return (
      <Pressable
        onPress={() => focusPrinter(item)}
        style={[
          styles.card,
          {
            backgroundColor: theme.bgElevated,
            borderColor: isSelected ? theme.primary : theme.border,
            borderWidth: isSelected ? 2 : 1,
          },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.cardMeta, { color: theme.textMuted }]} numberOfLines={1}>
          {item.address}
        </Text>
        <View style={styles.row}>
          <Chip
            icon={item.supports_color ? 'color-palette' : 'contrast'}
            label={item.supports_color ? 'Color' : 'B/N'}
            theme={theme}
          />
          {item.supports_duplex && (
            <Chip icon="copy" label="Dúplex" theme={theme} />
          )}
          {typeof item.distance_km === 'number' && (
            <Chip
              icon="navigate"
              label={`${item.distance_km.toFixed(1)} km`}
              theme={theme}
            />
          )}
          <Chip
            icon="star"
            iconColor={theme.warning}
            label={item.rating_avg ? item.rating_avg.toFixed(1) : 'Nuevo'}
            theme={theme}
          />
        </View>
        <Pressable
          onPress={() => router.push(`/job/new?printer=${item.id}`)}
          style={[styles.cta, { backgroundColor: theme.primary }]}
        >
          <Text style={styles.ctaText}>Imprimir aquí</Text>
        </Pressable>
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />

      <MapView
        ref={mapRef}
        provider={PROVIDER_DEFAULT}
        style={StyleSheet.absoluteFillObject}
        initialRegion={region}
        showsUserLocation
        showsMyLocationButton
        onPress={() => setSelectedId(null)}
      >
        {printers.map((p) => {
          const isSelected = p.id === selectedId;
          return (
            <Marker
              key={p.id}
              coordinate={{ latitude: Number(p.lat), longitude: Number(p.lng) }}
              pinColor={isSelected ? theme.primary : '#E11D48'}
              title={p.name}
              description={p.address}
              onPress={(e) => {
                e.stopPropagation?.();
                focusPrinter(p);
              }}
            />
          );
        })}
      </MapView>

      <SafeAreaView style={styles.topOverlay} edges={['top']} pointerEvents="box-none">
        <View style={[styles.headerPill, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Impresoras cerca</Text>
          <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
            {loading ? 'Buscando…' : `${printers.length} disponible${printers.length === 1 ? '' : 's'}`}
          </Text>
        </View>
        {warning && (
          <View style={[styles.warningPill, { backgroundColor: theme.bgElevated, borderColor: theme.border }]}>
            <Text style={[styles.warningText, { color: theme.textMuted }]}>{warning}</Text>
          </View>
        )}
      </SafeAreaView>

      {loading && (
        <View style={styles.mapLoading} pointerEvents="none">
          <ActivityIndicator color={theme.primary} />
        </View>
      )}

      <Animated.View
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            backgroundColor: theme.bgElevated,
            borderColor: theme.border,
          },
        ]}
      >
        <View {...panResponder.panHandlers} style={styles.sheetHandleArea}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
        </View>
        <FlatList
          ref={listRef}
          data={printers}
          keyExtractor={(it) => String(it.id)}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={{ height: CARD_SEP }} />}
          ListEmptyComponent={
            !loading ? (
              <Text style={{ color: theme.textMuted, textAlign: 'center', marginTop: 16 }}>
                No hay impresoras en tu zona aún.
              </Text>
            ) : null
          }
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          getItemLayout={(_data, index) => ({
            length: CARD_HEIGHT,
            offset: (CARD_HEIGHT + CARD_SEP) * index,
            index,
          })}
          onScrollToIndexFailed={({ index }) => {
            setTimeout(() => {
              listRef.current?.scrollToOffset({
                offset: index * (CARD_HEIGHT + CARD_SEP),
                animated: true,
              });
            }, 100);
          }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    gap: 8,
  },
  headerPill: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
      android: { elevation: 3 },
    }),
  },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  headerSubtitle: { fontSize: 12, marginTop: 2 },
  warningPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  warningText: { fontSize: 12 },
  mapLoading: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    padding: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: -3 } },
      android: { elevation: 8 },
    }),
  },
  sheetHandleArea: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 999,
  },
  card: {
    padding: 14,
    borderRadius: 12,
    height: CARD_HEIGHT,
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  cardMeta: { fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tagText: { fontSize: 11, fontWeight: '600' },
  cta: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  ctaText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
