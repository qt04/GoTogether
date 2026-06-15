// Here Maps Routing API integration

interface DirectionsResponse {
  routes: Array<{
    sections: Array<{
      polyline: string;
      summary: {
        length: number;
        duration: number;
      };
    }>;
  }>;
}

// Decode Here Maps flexible polyline
export const decodeHerePolyline = (encoded: string) => {
  const points: Array<{ latitude: number; longitude: number }> = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }
  return points;
};

// Get directions from Here Maps Routing API
export const getDirectionsFromHere = async (
  origin: { latitude: number; longitude: number },
  destination: { latitude: number; longitude: number },
  apiKey: string
): Promise<Array<{ latitude: number; longitude: number }>> => {
  try {
    const originStr = `${origin.latitude},${origin.longitude}`;
    const destinationStr = `${destination.latitude},${destination.longitude}`;
    
    const url = `https://router.hereapi.com/v8/routes?transportMode=car&origin=${originStr}&destination=${destinationStr}&return=polyline,summary&apiKey=${apiKey}`;
    
    const response = await fetch(url);
    const data: DirectionsResponse = await response.json();
    
    if (data.routes && data.routes.length > 0) {
      const points = decodeHerePolyline(data.routes[0].sections[0].polyline);
      return points;
    }
    
    return [];
  } catch (error) {
    console.error('Error fetching directions from Here Maps:', error);
    return [];
  }
};

// Usage example:
// const directions = await getDirectionsFromHere(
//   { latitude: 10.7769, longitude: 106.7009 },
//   { latitude: 10.8231, longitude: 106.6297 },
//   'YOUR_HERE_API_KEY'
// );
// setRouteCoordinates(directions);