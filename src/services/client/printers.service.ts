import { api } from '../shared/api';
import { EndPoints } from '@/config/endpoints';
import { Printer } from '@/models';

export interface NearbyParams {
  lat: number;
  lng: number;
  radius_km?: number;
  supports_color?: boolean;
}

export const PrintersService = {
  nearby: (params: NearbyParams) =>
    api.get<Printer[]>(EndPoints.printers.nearby, {
      params: {
        lat: params.lat,
        lng: params.lng,
        // El backend espera "radius" (no "radius_km").
        radius: params.radius_km ?? 50,
      },
    }),
  detail: (id: number) => api.get<Printer>(EndPoints.printers.detail(id)),
};
