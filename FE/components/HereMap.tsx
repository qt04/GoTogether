import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { WebView } from 'react-native-webview';

interface Marker {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
}

interface HereMapProps {
  apiKey: string;
  center: { latitude: number; longitude: number };
  zoom?: number;
  markers?: Marker[];
  onMarkerPress?: (marker: Marker) => void;
  onMapPress?: (coordinate: { latitude: number; longitude: number }) => void;
  showUserLocation?: boolean;
  userLocation?: { latitude: number; longitude: number };
  mapStyle?: 'normal' | 'satellite' | 'terrain';
  polyline?: Array<{latitude: number, longitude: number}>;
  style?: any;
}

const HereMap: React.FC<HereMapProps> = ({
  apiKey,
  center,
  zoom = 13,
  markers = [],
  onMarkerPress,
  onMapPress,
  showUserLocation = true,
  userLocation,
  mapStyle = 'normal',
  polyline = [],
  style
}) => {
  const webViewRef = useRef<WebView>(null);

  // Check if API key is valid
  if (!apiKey || apiKey === 'YOUR_HERE_API_KEY') {
    return (
      <View style={[styles.container, style, styles.errorContainer]}>
        <View style={styles.errorContent}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>Here Maps API Key not configured</Text>
          <Text style={styles.errorSubtext}>
            Please add EXPO_PUBLIC_HERE_API_KEY to your .env file
          </Text>
        </View>
      </View>
    );
  }

  const getMapType = () => {
    switch (mapStyle) {
      case 'satellite': return 'satellite.day';
      case 'terrain': return 'terrain.day';
      default: return 'normal.day';
    }
  };

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <script src="https://js.api.here.com/v3/3.1/mapsjs-core.js"></script>
      <script src="https://js.api.here.com/v3/3.1/mapsjs-service.js"></script>
      <script src="https://js.api.here.com/v3/3.1/mapsjs-ui.js"></script>
      <script src="https://js.api.here.com/v3/3.1/mapsjs-mapevents.js"></script>
      <link rel="stylesheet" type="text/css" href="https://js.api.here.com/v3/3.1/mapsjs-ui.css" />
      <style>
        body, html {
          margin: 0;
          padding: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          background-color: #e0e0e0;
        }
        #map {
          width: 100%;
          height: 100%;
          background-color: #c0c0c0;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        try {
          // Check if H object is loaded
          if (typeof H === 'undefined') {
            throw new Error('HERE Maps library not loaded');
          }
          
          // Initialize platform and map
          const platform = new H.service.Platform({
            apikey: '${apiKey}'
          });

        const defaultLayers = platform.createDefaultLayers();
        
        // Get correct map layer based on style
        let mapLayer;
        const mapType = '${getMapType()}';
        if (mapType === 'satellite.day') {
          mapLayer = defaultLayers.raster.satellite.map;
        } else if (mapType === 'terrain.day') {
          mapLayer = defaultLayers.raster.terrain.map;
        } else {
          mapLayer = defaultLayers.vector.normal.map;
        }
        
        const map = new H.Map(
          document.getElementById('map'),
          mapLayer,
          {
            center: { lat: ${center.latitude}, lng: ${center.longitude} },
            zoom: ${zoom},
            pixelRatio: window.devicePixelRatio || 1
          }
        );
        
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapLoaded' }));

        // Enable map interaction
        const behavior = new H.mapevents.Behavior(new H.mapevents.MapEvents(map));
        const ui = H.ui.UI.createDefault(map, defaultLayers);

        // Add markers
        const markers = ${JSON.stringify(markers)};
        markers.forEach(marker => {
          const markerObj = new H.map.Marker({
            lat: marker.latitude,
            lng: marker.longitude
          });
          
          markerObj.setData(marker);
          map.addObject(markerObj);

          markerObj.addEventListener('tap', function(evt) {
            const data = evt.target.getData();
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'markerPress',
              data: data
            }));
          });
        });
        
        // Draw polyline route
        const polylineCoords = ${JSON.stringify(polyline)};
        if (polylineCoords && polylineCoords.length > 0) {
          const lineString = new H.geo.LineString();
          polylineCoords.forEach(coord => {
            lineString.pushPoint({ lat: coord.latitude, lng: coord.longitude });
          });
          
          const polylineObj = new H.map.Polyline(lineString, {
            style: {
              strokeColor: 'rgba(0, 128, 255, 0.7)',
              lineWidth: 5
            }
          });
          map.addObject(polylineObj);
          
          // Fit map to show entire route
          map.getViewModel().setLookAtData({
            bounds: polylineObj.getBoundingBox()
          });
        }

        // Map click event
        map.addEventListener('tap', function(evt) {
          const coord = map.screenToGeo(
            evt.currentPointer.viewportX,
            evt.currentPointer.viewportY
          );
          
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'mapPress',
            coordinate: {
              latitude: coord.lat,
              longitude: coord.lng
            }
          }));
        });

        // User location
        const userLoc = ${JSON.stringify(userLocation)};
        if (${showUserLocation} && userLoc && userLoc.latitude && userLoc.longitude) {
          const userMarker = new H.map.Marker({
            lat: userLoc.latitude,
            lng: userLoc.longitude
          });
          
          // Custom user location icon (blue dot)
          const userIcon = new H.map.Icon(
            '<svg width="20" height="20" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="10" cy="10" r="8" fill="#4285F4" stroke="white" stroke-width="2"/>' +
            '</svg>',
            { size: { w: 20, h: 20 } }
          );
          
          userMarker.setIcon(userIcon);
          map.addObject(userMarker);
        } else if (${showUserLocation}) {
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(function(position) {
              const userMarker = new H.map.Marker({
                lat: position.coords.latitude,
                lng: position.coords.longitude
              });
              
              // Custom user location icon (blue dot)
              const userIcon = new H.map.Icon(
                '<svg width="20" height="20" xmlns="http://www.w3.org/2000/svg">' +
                '<circle cx="10" cy="10" r="8" fill="#4285F4" stroke="white" stroke-width="2"/>' +
                '</svg>',
                { size: { w: 20, h: 20 } }
              );
              
              userMarker.setIcon(userIcon);
              map.addObject(userMarker);
            });
          }
        }

        // Listen for messages from React Native
        window.addEventListener('message', function(event) {
          const data = JSON.parse(event.data);
          
          if (data.type === 'setCenter') {
            map.setCenter({ lat: data.latitude, lng: data.longitude });
          }
          
          if (data.type === 'setZoom') {
            map.setZoom(data.zoom);
          }
          
          if (data.type === 'addMarker') {
            const marker = new H.map.Marker({
              lat: data.latitude,
              lng: data.longitude
            });
            map.addObject(marker);
          }
        });

        // Resize map on window resize
        window.addEventListener('resize', () => map.getViewPort().resize());
        
        } catch (error) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ 
            type: 'error', 
            message: error.toString() 
          }));
        }
      </script>
    </body>
    </html>
  `;

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      
      if (data.type === 'error') {
        console.error('Here Map Error:', data.message);
      }
      
      if (data.type === 'markerPress' && onMarkerPress) {
        onMarkerPress(data.data);
      }
      
      if (data.type === 'mapPress' && onMapPress) {
        onMapPress(data.coordinate);
      }
    } catch (error) {
      console.error('Error handling message from WebView:', error);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webViewRef}
        source={{ 
          html: htmlContent,
          baseUrl: 'https://js.api.here.com'
        }}
        onMessage={handleMessage}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        style={styles.webview}
        originWhitelist={['*']}
        mixedContentMode="always"
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        onError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          console.error('WebView error:', nativeEvent);
        }}
        onHttpError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          console.error('WebView HTTP error:', nativeEvent);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  errorContainer: {
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContent: {
    alignItems: 'center',
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});

export default HereMap;
