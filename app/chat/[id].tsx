import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useChat } from '@/hooks/useChat';
import { ChatMessage } from '@/models';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = Number(id);
  const { theme } = useTheme();
  const { user } = useAuth();
  const { messages, status, loading, send } = useChat(Number.isFinite(jobId) ? jobId : null);
  const [input, setInput] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  useEffect(() => {
    if (messages.length > 0) {
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    }
  }, [messages.length]);

  const onSend = () => {
    if (!input.trim()) return;
    if (send(input)) setInput('');
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ title: `Chat · Pedido #${jobId}` }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={headerHeight}
      >
        <View
          style={[
            styles.statusBar,
            { backgroundColor: theme.bgElevated, borderColor: theme.border },
          ]}
        >
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>WS: {status}</Text>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(it) => String(it.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
          renderItem={({ item }) => {
            const mine = user?.id === item.sender.id;
            return (
              <View
                style={[
                  styles.bubble,
                  mine
                    ? { backgroundColor: theme.primary, alignSelf: 'flex-end' }
                    : {
                        backgroundColor: theme.bgElevated,
                        alignSelf: 'flex-start',
                        borderColor: theme.border,
                        borderWidth: 1,
                      },
                ]}
              >
                <Text style={{ color: mine ? theme.primaryText : theme.text }}>
                  {item.body}
                </Text>
                <Text
                  style={{
                    color: mine ? theme.primaryText : theme.textMuted,
                    fontSize: 10,
                    marginTop: 4,
                    opacity: 0.8,
                  }}
                >
                  {new Date(item.created_at).toLocaleTimeString('es-CL', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            );
          }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={
            <Text
              style={{
                color: theme.textMuted,
                textAlign: 'center',
                marginTop: 32,
                fontSize: 13,
              }}
            >
              Aún no hay mensajes. ¡Saluda al anfitrión!
            </Text>
          }
        />

        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: theme.bg,
              borderTopColor: theme.border,
              paddingBottom: 8 + Math.max(insets.bottom, 4),
            },
          ]}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Escribe un mensaje…"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                color: theme.text,
                backgroundColor: theme.bgElevated,
                borderColor: theme.border,
              },
            ]}
            multiline
          />
          <Pressable
            onPress={onSend}
            style={[styles.sendBtn, { backgroundColor: theme.primary }]}
          >
            <Ionicons name="send" size={18} color={theme.primaryText} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statusBar: { paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1 },
  bubble: { padding: 10, borderRadius: 14, maxWidth: '80%' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
