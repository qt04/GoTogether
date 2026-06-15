export interface PlaceSearchResult {
  place_id: string;
  name: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  types: string[];
  opening_hours?: {
    open_now: boolean;
  };
  price_level?: number;
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
}

export interface PlaceDetails extends PlaceSearchResult {
  formatted_phone_number?: string;
  international_phone_number?: string;
  website?: string;
  url?: string;
  vicinity?: string;
  reviews?: Array<{
    author_name: string;
    rating: number;
    text: string;
    time: number;
  }>;
}

export interface DirectionResponse {
  routes: Array<{
    legs: Array<{
      distance: { text: string; value: number };
      duration: { text: string; value: number };
      steps: Array<{
        distance: { text: string; value: number };
        duration: { text: string; value: number };
        end_location: { lat: number; lng: number };
        start_location: { lat: number; lng: number };
        html_instructions: string;
        polyline: { 
          points: string;
          coordinates?: Array<{ lat: number; lng: number }>;
        };
        travel_mode: string;
      }>;
    }>;
    overview_polyline: { 
      points: string;
      coordinates?: Array<{ lat: number; lng: number }>;
    };
  }>;
}

export interface NearbyPlace {
  place_id: string;
  name: string;
  geometry: {
    location: { lat: number; lng: number };
  };
  rating?: number;
  types: string[];
  vicinity?: string;
  price_level?: number;
  opening_hours?: {
    open_now: boolean;
  };
}

import Constants from 'expo-constants';
import * as FlexPolyline from '@here/flexpolyline';

class MapService {
  private readonly HERE_API_KEY = Constants.expoConfig?.extra?.hereApiKey || 'YOUR_HERE_API_KEY';
  private readonly BASE_URL = 'https://geocode.search.hereapi.com/v1';
  private readonly AUTOSUGGEST_URL = 'https://autosuggest.search.hereapi.com/v1';
  private readonly ROUTING_URL = 'https://router.hereapi.com/v8';

  // Search for places using Here Maps Geocoding & Search API
  async searchPlaces(query: string, location?: { lat: number; lng: number }): Promise<PlaceSearchResult[]> {
    try {
      let url = `${this.AUTOSUGGEST_URL}/autosuggest?q=${encodeURIComponent(query)}&apiKey=${this.HERE_API_KEY}&lang=vi&limit=10`;
      
      if (location) {
        url += `&at=${location.lat},${location.lng}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.items) {
        return data.items.map((item: any) => ({
          place_id: item.id,
          name: item.title,
          formatted_address: item.address?.label || item.vicinity || '',
          geometry: {
            location: {
              lat: item.position?.lat || 0,
              lng: item.position?.lng || 0
            }
          },
          rating: item.averageRating || undefined,
          types: item.categories?.map((c: any) => c.id) || [],
          opening_hours: item.openingHours ? {
            open_now: item.openingHours.isOpen
          } : undefined
        }));
      }

      return [];
    } catch (error) {
      console.error('Error searching places:', error);
      throw error;
    }
  }

  // Get place details by place_id
  async getPlaceDetails(placeId: string): Promise<PlaceDetails> {
    try {
      const url = `${this.BASE_URL}/lookup?id=${placeId}&apiKey=${this.HERE_API_KEY}&lang=vi`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data) {
        const item = data;
        return {
          place_id: item.id,
          name: item.title,
          formatted_address: item.address?.label || '',
          geometry: {
            location: {
              lat: item.position?.lat || 0,
              lng: item.position?.lng || 0
            }
          },
          rating: item.averageRating,
          types: item.categories?.map((c: any) => c.id) || [],
          formatted_phone_number: item.contacts?.[0]?.phone?.[0]?.value,
          website: item.contacts?.[0]?.www?.[0]?.value,
          vicinity: item.address?.district
        };
      }

      throw new Error('Place not found');
    } catch (error) {
      console.error('Error getting place details:', error);
      throw error;
    }
  }

  // Get nearby places
  async getNearbyPlaces(
    location: { lat: number; lng: number },
    radius: number = 1000,
    type?: string
  ): Promise<NearbyPlace[]> {
    try {
      let url = `${this.BASE_URL}/discover?at=${location.lat},${location.lng}&limit=20&apiKey=${this.HERE_API_KEY}&lang=vi`;
      
      if (type) {
        url += `&categories=${type}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.items) {
        return data.items.map((item: any) => ({
          place_id: item.id,
          name: item.title,
          geometry: {
            location: {
              lat: item.position?.lat || 0,
              lng: item.position?.lng || 0
            }
          },
          rating: item.averageRating,
          types: item.categories?.map((c: any) => c.id) || [],
          vicinity: item.address?.label,
          opening_hours: item.openingHours ? {
            open_now: item.openingHours.isOpen
          } : undefined
        }));
      }

      return [];
    } catch (error) {
      console.error('Error getting nearby places:', error);
      throw error;
    }
  }

  // Get directions between two points
  async getDirections(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
    mode: 'driving' | 'walking' | 'bicycling' | 'transit' = 'driving'
  ): Promise<DirectionResponse> {
    try {
      const transportMode = mode === 'driving' ? 'car' : mode === 'walking' ? 'pedestrian' : mode === 'bicycling' ? 'bicycle' : 'car';
      
      // Request with polyline and actions to get turn-by-turn coordinates
      const url = `${this.ROUTING_URL}/routes?transportMode=${transportMode}&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&return=polyline,actions,summary&apiKey=${this.HERE_API_KEY}`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        const section = route.sections[0];
        
        // Decode flexible polyline to get detailed route coordinates
        const coordinates: Array<{lat: number, lng: number}> = [];
        
        try {
          // Decode the flexible polyline string
          const decoded = FlexPolyline.decode(section.polyline);
          
          // Convert decoded coordinates to our format
          decoded.polyline.forEach((point: number[]) => {
            if (point.length >= 2) {
              coordinates.push({
                lat: point[0],
                lng: point[1]
              });
            }
          });
        } catch (error) {
          console.error('Error decoding polyline:', error);
          // Fallback: use straight line
          coordinates.push(origin);
          coordinates.push(destination);
        }
        
        return {
          routes: [{
            legs: [{
              distance: {
                text: `${(section.summary.length / 1000).toFixed(1)} km`,
                value: section.summary.length
              },
              duration: {
                text: `${Math.round(section.summary.duration / 60)} mins`,
                value: section.summary.duration
              },
              steps: [{
                distance: {
                  text: `${(section.summary.length / 1000).toFixed(1)} km`,
                  value: section.summary.length
                },
                duration: {
                  text: `${Math.round(section.summary.duration / 60)} mins`,
                  value: section.summary.duration
                },
                end_location: destination,
                start_location: origin,
                html_instructions: 'Follow the route',
                polyline: { 
                  points: section.polyline,
                  coordinates: coordinates // Add actual coordinates array
                },
                travel_mode: transportMode.toUpperCase()
              }]
            }],
            overview_polyline: { 
              points: section.polyline,
              coordinates: coordinates // Add actual coordinates array
            }
          }]
        };
      }

      throw new Error('No routes found');
    } catch (error) {
      console.error('Error getting directions:', error);
      throw error;
    }
  }

  // Geocode address to coordinates
  async geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const url = `${this.BASE_URL}/geocode?q=${encodeURIComponent(address)}&apiKey=${this.HERE_API_KEY}&lang=vi`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data.items && data.items.length > 0) {
        const location = data.items[0].position;
        return { lat: location.lat, lng: location.lng };
      }

      return null;
    } catch (error) {
      console.error('Error geocoding address:', error);
      return null;
    }
  }

  // Reverse geocode coordinates to address
  async reverseGeocode(lat: number, lng: number): Promise<string | null> {
    try {
      const url = `${this.BASE_URL}/revgeocode?at=${lat},${lng}&apiKey=${this.HERE_API_KEY}&lang=vi`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data.items && data.items.length > 0) {
        return data.items[0].address.label;
      }

      return null;
    } catch (error) {
      console.error('Error reverse geocoding:', error);
      return null;
    }
  }
}

export default new MapService();