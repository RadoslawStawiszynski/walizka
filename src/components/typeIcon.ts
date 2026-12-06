import type { IconName } from './Icon';
import type { TripType } from '../domain/types';

export const TYPE_ICON: Record<TripType, IconName> = {
  mountains: 'mountains',
  sea: 'sea',
  city: 'city',
  business: 'business',
};
