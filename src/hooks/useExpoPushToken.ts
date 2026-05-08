import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { useAuth } from '@/contexts/AuthContext';
import { AuthService } from '@/services/shared/auth.service';
import { storage } from '@/services/shared/storage';
import { STORAGE_KEYS } from '@/config';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const useExpoPushToken = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      if (!Device.isDevice) return;
      const settings = await Notifications.getPermissionsAsync();
      let status = settings.status;
      if (status !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        status = req.status;
      }
      if (status !== 'granted') return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'i-mass',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }

      const tokenData = await Notifications.getExpoPushTokenAsync();
      const token = tokenData.data;
      if (cancelled || !token) return;

      const stored = await storage.get(STORAGE_KEYS.EXPO_PUSH_TOKEN);
      if (stored === token) return;

      const res = await AuthService.saveExpoToken(token);
      if (res.ok) await storage.set(STORAGE_KEYS.EXPO_PUSH_TOKEN, token);
    })().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [user]);
};
