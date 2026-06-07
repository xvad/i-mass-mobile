import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { WebView } from 'react-native-webview';
import { useTheme } from '@/contexts/ThemeContext';
import { InputField } from '@/components/inputs/InputField';
import { BtnPrimary } from '@/components/buttons/BtnPrimary';
import {
  buildImagesPdf,
  buildPreviewHtml,
  PdfLayout,
  PdfPageSize,
} from '@/utils/imagesToPdf';

export interface CreatedPdf {
  uri: string;
  name: string;
  mimeType: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onCreated: (file: CreatedPdf) => void;
}

interface LocalImage {
  uri: string;
  base64: string;
  mimeType: string;
}

const LAYOUTS: { key: PdfLayout; label: string; hint: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'one', label: '1 por hoja', hint: 'Una imagen grande por página', icon: 'square-outline' },
  { key: 'two', label: '2 por hoja', hint: 'Ideal para carnet (frente y dorso)', icon: 'reorder-two-outline' },
  { key: 'four', label: '4 por hoja', hint: 'Cuatro imágenes en grilla', icon: 'grid-outline' },
];

export const ImagesToPdfModal: React.FC<Props> = ({ visible, onClose, onCreated }) => {
  const { theme } = useTheme();
  const [images, setImages] = useState<LocalImage[]>([]);
  const [layout, setLayout] = useState<PdfLayout>('two');
  const [pageSize, setPageSize] = useState<PdfPageSize>('letter');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setImages([]);
    setLayout('two');
    setPageSize('letter');
    setName('');
    setBusy(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const addFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tus fotos para continuar.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      base64: true,
      quality: 0.7,
    });
    if (res.canceled) return;
    const picked: LocalImage[] = res.assets
      .filter((a) => a.base64)
      .map((a) => ({
        uri: a.uri,
        base64: a.base64 as string,
        mimeType: a.mimeType || 'image/jpeg',
      }));
    setImages((prev) => [...prev, ...picked]);
  };

  const addFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a la cámara para continuar.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.7,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    if (!a?.base64) return;
    setImages((prev) => [
      ...prev,
      { uri: a.uri, base64: a.base64 as string, mimeType: a.mimeType || 'image/jpeg' },
    ]);
  };

  const removeImage = (idx: number) =>
    setImages((prev) => prev.filter((_, i) => i !== idx));

  const rotateImage = async (idx: number) => {
    const img = images[idx];
    if (!img) return;
    try {
      // Rotamos el bitmap real para que la previsualización y el PDF queden
      // idénticos (no usamos transform CSS para evitar recortes al imprimir).
      const res = await manipulateAsync(img.uri, [{ rotate: 90 }], {
        base64: true,
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
      setImages((prev) =>
        prev.map((it, i) =>
          i === idx
            ? { uri: res.uri, base64: res.base64 ?? it.base64, mimeType: 'image/jpeg' }
            : it,
        ),
      );
    } catch {
      Alert.alert('No se pudo rotar', 'Inténtalo nuevamente.');
    }
  };

  const move = (idx: number, dir: -1 | 1) =>
    setImages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });

  const previewHtml = useMemo(
    () =>
      buildPreviewHtml(
        images.map((i) => ({ base64: i.base64, mimeType: i.mimeType })),
        layout,
        pageSize,
      ),
    [images, layout, pageSize],
  );

  const create = async () => {
    if (images.length === 0) {
      Alert.alert('Sin imágenes', 'Agrega al menos una imagen para crear el PDF.');
      return;
    }
    setBusy(true);
    try {
      const result = await buildImagesPdf(
        images.map((i) => ({ base64: i.base64, mimeType: i.mimeType })),
        { layout, pageSize, fileName: name },
      );
      onCreated({ uri: result.uri, name: result.name, mimeType: 'application/pdf' });
      reset();
    } catch (e: any) {
      Alert.alert('No se pudo crear el PDF', e?.message ?? 'Inténtalo nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Crear PDF desde fotos</Text>
            <Pressable onPress={close} hitSlop={10}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              Combina varias fotos en un solo archivo imprimible. Por ejemplo, las dos
              caras de un carnet en una hoja.
            </Text>

            {/* Origen de imágenes */}
            <View style={styles.pickRow}>
              <Pressable
                onPress={addFromLibrary}
                style={[styles.pickBtn, { borderColor: theme.primary }]}
              >
                <Ionicons name="images-outline" size={20} color={theme.primary} />
                <Text style={[styles.pickBtnText, { color: theme.primary }]}>Galería</Text>
              </Pressable>
              <Pressable
                onPress={addFromCamera}
                style={[styles.pickBtn, { borderColor: theme.primary }]}
              >
                <Ionicons name="camera-outline" size={20} color={theme.primary} />
                <Text style={[styles.pickBtnText, { color: theme.primary }]}>Cámara</Text>
              </Pressable>
            </View>

            {/* Lista de imágenes seleccionadas */}
            {images.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Text style={[styles.sectionLabel, { color: theme.text }]}>
                  Imágenes ({images.length}) · en orden de impresión
                </Text>
                {images.map((img, idx) => (
                  <View
                    key={`${img.uri}-${idx}`}
                    style={[styles.imageRow, { borderColor: theme.border }]}
                  >
                    <Image source={{ uri: img.uri }} style={styles.thumb} />
                    <Text style={{ color: theme.textMuted, flex: 1, marginLeft: 10 }}>
                      Página {Math.floor(idx / (layout === 'one' ? 1 : layout === 'two' ? 2 : 4)) + 1}
                    </Text>
                    <Pressable onPress={() => rotateImage(idx)} hitSlop={8} style={{ marginRight: 4 }}>
                      <Ionicons name="refresh-outline" size={20} color={theme.textMuted} />
                    </Pressable>
                    <Pressable onPress={() => move(idx, -1)} hitSlop={8} disabled={idx === 0}>
                      <Ionicons
                        name="chevron-up"
                        size={20}
                        color={idx === 0 ? theme.border : theme.textMuted}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => move(idx, 1)}
                      hitSlop={8}
                      disabled={idx === images.length - 1}
                      style={{ marginLeft: 6 }}
                    >
                      <Ionicons
                        name="chevron-down"
                        size={20}
                        color={idx === images.length - 1 ? theme.border : theme.textMuted}
                      />
                    </Pressable>
                    <Pressable onPress={() => removeImage(idx)} hitSlop={8} style={{ marginLeft: 10 }}>
                      <Ionicons name="trash-outline" size={20} color={theme.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {/* Distribución por hoja */}
            <Text style={[styles.sectionLabel, { color: theme.text, marginTop: 18 }]}>
              Distribución
            </Text>
            {LAYOUTS.map((opt) => {
              const selected = layout === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setLayout(opt.key)}
                  style={[
                    styles.layoutOption,
                    {
                      borderColor: selected ? theme.primary : theme.border,
                      backgroundColor: selected ? theme.bgElevated : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={22}
                    color={selected ? theme.primary : theme.textMuted}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: theme.text, fontWeight: '600' }}>{opt.label}</Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12 }}>{opt.hint}</Text>
                  </View>
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={selected ? theme.primary : theme.textMuted}
                  />
                </Pressable>
              );
            })}

            {/* Tamaño de hoja */}
            <Text style={[styles.sectionLabel, { color: theme.text, marginTop: 18 }]}>
              Tamaño de hoja
            </Text>
            <View style={styles.segment}>
              {(['letter', 'legal'] as PdfPageSize[]).map((sz) => {
                const selected = pageSize === sz;
                return (
                  <Pressable
                    key={sz}
                    onPress={() => setPageSize(sz)}
                    style={[
                      styles.segmentItem,
                      {
                        borderColor: theme.border,
                        backgroundColor: selected ? theme.primary : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? theme.primaryText : theme.text,
                        fontWeight: '600',
                      }}
                    >
                      {sz === 'letter' ? 'Carta' : 'Oficio'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Vista previa en vivo */}
            <Text style={[styles.sectionLabel, { color: theme.text, marginTop: 18 }]}>
              Vista previa
            </Text>
            {images.length === 0 ? (
              <View style={[styles.previewEmpty, { borderColor: theme.border }]}>
                <Ionicons name="eye-off-outline" size={22} color={theme.textMuted} />
                <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 6 }}>
                  Agrega imágenes para ver cómo queda
                </Text>
              </View>
            ) : (
              <View style={[styles.previewBox, { borderColor: theme.border }]}>
                <WebView
                  originWhitelist={['*']}
                  source={{ html: previewHtml }}
                  style={{ flex: 1, backgroundColor: '#8a8f98' }}
                  scrollEnabled
                  showsVerticalScrollIndicator
                />
              </View>
            )}

            {/* Nombre del archivo */}
            <View style={{ marginTop: 18 }}>
              <InputField
                label="Nombre del archivo (opcional)"
                value={name}
                onChangeText={setName}
                placeholder="Ej: Carnet"
              />
            </View>

            <BtnPrimary
              label={busy ? 'Creando PDF…' : 'Crear PDF y agregar'}
              onPress={create}
              loading={busy}
              disabled={images.length === 0}
              style={{ marginTop: 6 }}
            />
          </ScrollView>
        </View>
      </View>
      {busy && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '92%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700' },
  pickRow: { flexDirection: 'row', gap: 12 },
  pickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 14,
  },
  pickBtnText: { fontWeight: '600' },
  sectionLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
    marginBottom: 8,
  },
  thumb: { width: 44, height: 44, borderRadius: 6, backgroundColor: '#0002' },
  layoutOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  previewBox: {
    height: 380,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  previewEmpty: {
    height: 120,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { flexDirection: 'row', gap: 10 },
  segmentItem: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
});
