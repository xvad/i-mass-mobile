import AsyncStorage from '@react-native-async-storage/async-storage';

// Usamos AsyncStorage en lugar de SecureStore porque SecureStore tiene
// problemas en Expo Go (no persiste o no está disponible en algunas
// plataformas). Para tokens de auth en una app no bancaria es suficiente.
// Cuando se haga build nativo se puede migrar a SecureStore con un wrapper.

export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // ignore
    }
  },
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};
