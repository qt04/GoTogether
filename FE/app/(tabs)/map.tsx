import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity,
  StatusBar,
  TextInput,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Keyboard
} from 'react-native';
import HereMap from '../../components/HereMap';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import mapService, { PlaceSearchResult, NearbyPlace } from '../../services/mapService';
import { useAlert } from '../../components/CustomAlertContext';
import { useLocation } from '../../hooks/useLocation';
import Constants from 'expo-constants';

const { width, height } = Dimensions.get('window');

const HERE_API_KEY = Constants.expoConfig?.extra?.hereApiKey;

interface SavedPlace {
  id: string;
  name: string;
  address: string;
  coordinate: {
    latitude: number;
    longitude: number;
  };
  type: 'home' | 'work' | 'saved';
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  
  // State
  const { showAlert } = useAlert();
  const { location, isLoading: isLoadingLocation, error: locationError } = useLocation();
  const [center, setCenter] = useState({ latitude: 10.8231, longitude: 106.6297 });
  const [zoom, setZoom] = useState(13);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [mapMarkers, setMapMarkers] = useState<any[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlaceSearchResult | null>(null);
  const [mapType, setMapType] = useState<'normal' | 'satellite' | 'terrain'>('normal');
  const [routePolyline, setRoutePolyline] = useState<Array<{latitude: number, longitude: number}>>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [routeInfo, setRouteInfo] = useState<{distance: string, duration: string} | null>(null);
  
  // Refs for debouncing and caching
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchCacheRef = useRef<Map<string, PlaceSearchResult[]>>(new Map());
  const directionsCache = useRef<Map<string, any>>(new Map());

  // Update status bar when page is focused
  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBackgroundColor('transparent', true);
      StatusBar.setBarStyle('dark-content');
    }, [])
  );

  // Set center when location is first available
  useEffect(() => {
    if (location && center.latitude === 10.8231 && center.longitude === 106.6297) {
      // Only update center if it's still the default value
      setCenter({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      });
      setZoom(15);
    }
  }, [location]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  // Search places using mapService with debouncing and caching
  const searchPlaces = (query: string) => {
    // Clear existing timer
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    
    if (!query.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    
    // Check cache first
    const cached = searchCacheRef.current.get(query.toLowerCase());
    if (cached) {
      setSearchResults(cached);
      setShowSearchResults(true);
      return;
    }

    setIsSearching(true);
    
    // Debounce API call - wait 500ms after user stops typing
    searchTimerRef.current = setTimeout(async () => {
      try {
        const results = await mapService.searchPlaces(query, location ? {
          lat: location.coords.latitude,
          lng: location.coords.longitude
        } : undefined);
        
        // Cache the results
        searchCacheRef.current.set(query.toLowerCase(), results);
        
        setSearchResults(results);
        setShowSearchResults(true);
        
      } catch (error) {
        console.error('Search error:', error);
        showAlert({
          title: 'Search Error',
          message: 'Failed to search places. Please try again.',
          type: 'error'
        });
      } finally {
        setIsSearching(false);
      }
    }, 2000);
  };

  const selectPlace = (place: PlaceSearchResult) => {
    setCenter({
      latitude: place.geometry.location.lat,
      longitude: place.geometry.location.lng
    });
    setZoom(16);
    
    setMapMarkers([{
      id: place.place_id,
      latitude: place.geometry.location.lat,
      longitude: place.geometry.location.lng,
      title: place.name,
      description: place.formatted_address
    }]);
    setSelectedPlace(place);
    setShowSearchResults(false);
    setSearchQuery(place.name);
    
    // Clear previous route
    setRoutePolyline([]);
    setRouteInfo(null);
    
    Keyboard.dismiss();
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
    setMapMarkers([]);
    setSelectedPlace(null);
    setRoutePolyline([]);
    setRouteInfo(null);
    Keyboard.dismiss();
  };

  const getDirections = async (destinationPlace: PlaceSearchResult) => {
    if (!location) {
      showAlert({
        title: 'Location Required',
        message: 'Please enable location to get directions.',
        type: 'error'
      });
      return;
    }

    try {
      const origin = { lat: location.coords.latitude, lng: location.coords.longitude };
      const destination = { lat: destinationPlace.geometry.location.lat, lng: destinationPlace.geometry.location.lng };
      const cacheKey = `${origin.lat},${origin.lng}-${destination.lat},${destination.lng}`;
      
      // Check cache first
      let directions = directionsCache.current.get(cacheKey);
      
      if (!directions) {
        // Call API only if not cached
        directions = await mapService.getDirections(origin, destination);
        console.log('Directions fetched from API:', directions);
        directionsCache.current.set(cacheKey, directions);
      }
      
      // Draw route on map
      const route = directions.routes[0];
      if (route && route.legs[0]) {
        const leg = route.legs[0];
        
        // Use coordinates from actions instead of decoding polyline
        const polylineCoords: Array<{latitude: number, longitude: number}> = [];
        
        // Check if we have coordinates in the polyline object
        if (leg.steps[0]?.polyline && (leg.steps[0].polyline as any).coordinates) {
          const coords = (leg.steps[0].polyline as any).coordinates;
          coords.forEach((coord: any) => {
            polylineCoords.push({
              latitude: coord.lat,
              longitude: coord.lng
            });
          });
        } else {
          // Fallback: just draw a straight line from origin to destination
          polylineCoords.push({
            latitude: origin.lat,
            longitude: origin.lng
          });
          polylineCoords.push({
            latitude: destination.lat,
            longitude: destination.lng
          });
        }
        
        setRoutePolyline(polylineCoords);
        
        // Save route info to display in card
        setRouteInfo({
          distance: leg.distance.text,
          duration: leg.duration.text
        });
      }
    } catch (error) {
      console.error('Error getting directions:', error);
      showAlert({
        title: 'Error',
        message: 'Failed to get directions. Please try again.',
        type: 'error'
      });
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />
      
      {/* Map */}
      <HereMap
        apiKey={HERE_API_KEY}
        center={center}
        zoom={zoom}
        markers={[
          ...mapMarkers,
          ...savedPlaces.map(place => ({
            id: place.id,
            latitude: place.coordinate.latitude,
            longitude: place.coordinate.longitude,
            title: place.name,
            description: place.address
          }))
        ]}
        onMarkerPress={(marker) => {
          const place = searchResults.find(p => p.place_id === marker.id) ||
                       savedPlaces.find(p => p.id === marker.id);
          if (place && 'geometry' in place) {
            setSelectedPlace(place);
          }
        }}
        showUserLocation={true}
        userLocation={location ? {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        } : undefined}
        polyline={routePolyline}
        mapStyle={mapType}
        style={styles.map}
      />

      {/* Search Bar */}
      <View style={[styles.searchContainer, { paddingTop: insets.top + 10 }]}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search for places..."
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              searchPlaces(text);
            }}
            onFocus={() => setShowSearchResults(true)}
          />
          {(searchQuery || isSearching) && (
            <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
              {isSearching ? (
                <ActivityIndicator size="small" color="#666" />
              ) : (
                <Ionicons name="close-circle" size={20} color="#666" />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search Results */}
      {showSearchResults && searchResults.length > 0 && (
        <View style={styles.searchResultsContainer}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {searchResults.map((result) => (
              <TouchableOpacity
                key={result.place_id}
                style={styles.searchResultItem}
                onPress={() => selectPlace(result)}
              >
                <View style={styles.resultIconContainer}>
                  <Ionicons name="location-outline" size={20} color="#666" />
                </View>
                <View style={styles.resultTextContainer}>
                  <Text style={styles.resultName}>{result.name}</Text>
                  <Text style={styles.resultAddress}>{result.formatted_address}</Text>
                  {result.rating && (
                    <View style={styles.ratingContainer}>
                      <Ionicons name="star" size={12} color="#F4C430" />
                      <Text style={styles.ratingText}>{result.rating}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Loading overlay */}
      {isLoadingLocation && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#F4C430" />
          <Text style={styles.loadingText}>Getting your location...</Text>
        </View>
      )}

      {/* Place info card */}
      {selectedPlace && (
        <View style={styles.placeInfoCard}>
          <View style={styles.placeInfoHeader}>
            <View style={styles.placeInfoLeft}>
              <Text style={styles.placeName}>{selectedPlace.name}</Text>
              <Text style={styles.placeAddress}>{selectedPlace.formatted_address}</Text>
              {selectedPlace.rating && (
                <View style={styles.placeRating}>
                  <Ionicons name="star" size={14} color="#F4C430" />
                  <Text style={styles.placeRatingText}>{selectedPlace.rating}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={() => {
                setSelectedPlace(null);
                setRoutePolyline([]);
                setRouteInfo(null);
              }}
            >
              <Ionicons name="close" size={20} color="#666" />
            </TouchableOpacity>
          </View>
          
          {routeInfo && (
            <View style={styles.routeInfoContainer}>
              <View style={styles.routeInfoItem}>
                <Ionicons name="map-outline" size={16} color="#666" />
                <Text style={styles.routeInfoText}>{routeInfo.distance}</Text>
              </View>
              <View style={styles.routeInfoItem}>
                <Ionicons name="time-outline" size={16} color="#666" />
                <Text style={styles.routeInfoText}>{routeInfo.duration}</Text>
              </View>
            </View>
          )}
          
          <View style={styles.placeActions}>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => selectedPlace && getDirections(selectedPlace)}
            >
              <Ionicons name="navigate" size={20} color="#F4C430" />
              <Text style={styles.actionText}>Directions</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingBottom: 40,
  },
  map: {
    flex: 1,
    width: width,
    height: height - 200,
  },
  searchContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    zIndex: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 12,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  clearButton: {
    padding: 5,
  },
  searchResultsContainer: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    borderRadius: 15,
    maxHeight: 300,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    zIndex: 10,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  resultIconContainer: {
    width: 40,
    height: 40,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  resultTextContainer: {
    flex: 1,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  resultAddress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  customMarker: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  savedPlaceMarker: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#F4C430',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  nearbyPlaceMarker: {
    backgroundColor: '#fff',
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#4CAF50',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#333',
  },
  controlsContainer: {
    position: 'absolute',
    right: 20,
    bottom: 150,
    zIndex: 10,
  },
  controlButton: {
    width: 50,
    height: 50,
    backgroundColor: '#fff',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  controlButtonActive: {
    backgroundColor: '#f0f8ff',
    borderWidth: 2,
    borderColor: '#F4C430',
  },
  placeInfoCard: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    zIndex: 10,
    marginBottom: 45,
  },
  placeInfoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  placeInfoLeft: {
    flex: 1,
  },
  placeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  placeAddress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  placeRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeRatingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 5,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeInfoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#f0f8ff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 15,
  },
  routeInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeInfoText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  placeActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  actionButton: {
    alignItems: 'center',
    paddingBottom: 30,
    paddingHorizontal: 15,
  },
  actionText: {
    fontSize: 12,
    color: '#333',
    marginTop: 5,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  layersModal: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  layerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 5,
  },
  layerOptionSelected: {
    backgroundColor: '#f0f8ff',
  },
  layerOptionText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 15,
    flex: 1,
  },
  layerOptionTextSelected: {
    color: '#F4C430',
    fontWeight: '600',
  },
});