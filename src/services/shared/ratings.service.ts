import { api } from './api';
import { EndPoints } from '@/config/endpoints';

export interface CreateRatingBody {
  stars: number;
  comment?: string;
}

export const RatingsService = {
  create: (jobId: number, body: CreateRatingBody) =>
    api.post(EndPoints.ratings.create(jobId), body),
};
