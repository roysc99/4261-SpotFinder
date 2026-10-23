export type Visibility = 'public' | 'friends';

export type Place = {
  id: string; // Google place ID
  name: string;
  category: string;
  formattedAddress: string;
  googleMapsUrl: string;
  visibility?: Visibility;
  latitude?: number;
  longitude?: number;
};

export type LocatedPlace = Place & { latitude: number; longitude: number };
