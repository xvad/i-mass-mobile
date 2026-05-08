import { api } from './api';
import { EndPoints } from '@/config/endpoints';
import { NotificationItem } from '@/models';

export const NotificationsService = {
  mine: () => api.get<NotificationItem[]>(EndPoints.notifications.mine),
};
