import { useState, useEffect } from 'react';
import * as Location from 'expo-location';

let cachedLocation: Location.LocationObject | null = null;
let isLocationFetching = false;
let locationPromise: Promise<Location.LocationObject | null> | null = null;

export const useLocation = () => {
  const [location, setLocation] = useState<Location.LocationObject | null>(cachedLocation);
  const [isLoading, setIsLoading] = useState(!cachedLocation);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // If we already have cached location, use it immediately
    if (cachedLocation) {
      setLocation(cachedLocation);
      setIsLoading(false);
      return;
    }

    // If location is already being fetched, wait for it
    if (isLocationFetching && locationPromise) {
      locationPromise.then(loc => {
        setLocation(loc);
        setIsLoading(false);
      });
      return;
    }

    // Fetch location for the first time
    const fetchLocation = async () => {
      isLocationFetching = true;
      setIsLoading(true);

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setError('Location permission denied');
          setIsLoading(false);
          isLocationFetching = false;
          return null;
        }

        const currentLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced, // Changed from High to Balanced for faster response
        });

        cachedLocation = currentLocation;
        setLocation(currentLocation);
        setError(null);
        isLocationFetching = false;
        return currentLocation;
      } catch (err) {
        console.error('Error getting location:', err);
        setError('Failed to get location');
        isLocationFetching = false;
        return null;
      } finally {
        setIsLoading(false);
      }
    };

    locationPromise = fetchLocation();
  }, []);

  const refreshLocation = async () => {
    setIsLoading(true);
    try {
      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      cachedLocation = currentLocation;
      setLocation(currentLocation);
      setError(null);
    } catch (err) {
      console.error('Error refreshing location:', err);
      setError('Failed to refresh location');
    } finally {
      setIsLoading(false);
    }
  };

  return { location, isLoading, error, refreshLocation };
};
