import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { router } from 'expo-router';


import { TripService } from '../../services/tripService';
import { Trip } from '../../types/trip.type';
import notificationService from '../../services/notificationService';
import { AuthService } from '../../services/authService';
import { useAlert } from '../../components/CustomAlertContext';

interface LocationCoords {
  latitude: number;
  longitude: number;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<any>(null);
  const { showAlert } = useAlert();
  const [dailyTip, setDailyTip] = useState<string>('');

  // Collection of travel tips
  const travelTips = [
    "Pack a power bank — you'll thank yourself later.",
    "Always keep a photocopy of your passport in a separate bag.",
    "Download offline maps before you travel to save data and stay oriented.",
    "Roll your clothes instead of folding to save space and reduce wrinkles.",
    "Bring an empty water bottle through security and fill it up after.",
    "Pack a small first-aid kit with band-aids, pain relievers, and any prescriptions.",
    "Take photos of important documents and email them to yourself.",
    "Learn a few basic phrases in the local language — locals appreciate the effort.",
    "Wear your heaviest shoes and jacket on the plane to save luggage space.",
    "Keep a small bag of snacks handy for long travel days.",
    "Notify your bank about your travel plans to avoid card issues.",
    "Pack a universal adapter for charging your devices anywhere.",
    "Arrive at the airport at least 2-3 hours early for international flights.",
    "Use packing cubes to organize your luggage and find things easily.",
    "Keep valuables and electronics in your carry-on, never in checked luggage.",
    "Take advantage of free walking tours to explore new cities.",
    "Always have some local currency on hand for small purchases.",
    "Book accommodations with free cancellation when possible.",
    "Check visa requirements well in advance of your trip.",
    "Download translation apps like Google Translate for easy communication.",
    "Pack a reusable shopping bag — it's useful for groceries and souvenirs.",
    "Invest in travel insurance for peace of mind on longer trips.",
    "Keep your phone charged and enable location services for emergencies.",
    "Try local street food — it's often delicious and budget-friendly.",
    "Stay hydrated, especially on long flights and in hot climates.",
    "Book flights on Tuesday or Wednesday for better deals.",
    "Join loyalty programs for airlines and hotels to earn rewards.",
    "Pack a small flashlight or use your phone's flashlight feature.",
    "Bring a travel pillow and eye mask for comfortable long-haul flights.",
    "Research local customs and etiquette before visiting a new country.",
  ];

  // Quick action items
  const quickActions = [
    { id: 1, icon: 'add-circle', label: 'New Trip', color: '#4CAF50', onPress: () => router.push('/createTrip') },
    { id: 2, icon: 'people', label: 'Invitations', color: '#2196F3', onPress: () => router.push('/(tabs)/trips') },
    { id: 3, icon: 'map', label: 'Explore', color: '#FF9800', onPress: () => router.push('/(tabs)/map') },
    { id: 4, icon: 'person', label: 'Profile', color: '#9C27B0', onPress: () => router.push('/(tabs)/profile') },
  ];


  // Update status bar when page is focused
  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBackgroundColor('#F4C430', true);
      StatusBar.setBarStyle('dark-content');
    }, [])
  );

  // Trip data from API
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [userLocation, setUserLocation] = useState<LocationCoords | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<LocationCoords[]>([]);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Function to get appropriate greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    if (hour < 21) return 'Good Evening';
    return 'Good Night';
  };
  
  // Get display name from user data
  const getDisplayName = () => {
    if (user) {
      return user.username || user.email?.split('@')[0] || 'User';
    }
    return 'User';
  };
  
  // Coordinates for Đà Lạt, Việt Nam
  const daLatCoordinates = {
    latitude: 11.9404,
    longitude: 108.4583,
    latitudeDelta: 0.05, // Increased for better route view
    longitudeDelta: 0.05,
  };

  // Select a random tip on component mount only
  useEffect(() => {
    const randomTip = travelTips[Math.floor(Math.random() * travelTips.length)];
    setDailyTip(randomTip);
  }, []);

  // Load user from AuthService
  const loadUser = async () => {
    try {
      const userData = await AuthService.getCurrentUser();
      setUser(userData);
    } catch (error: any) {
      // If unauthorized, user will be redirected to login by apiClient
      if (error?.message?.includes('Unauthorized')) {
        setLoadingTrips(false);
        return;
      }
    }
  };

  // Load when screen is focused
  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        if (isActive) {
          await Promise.all([
            loadUser(),
            loadTrips(),
            loadUnreadCount()
          ]);
          
          // Only get location once if not already loaded
          if (!userLocation && isActive) {
            getCurrentLocation();
          }
        }
      };

      loadData();

      return () => {
        isActive = false;
      };
    }, [userLocation])
  );

  // Load trips from API
  const loadTrips = async () => {
    try {
      setLoadingTrips(true);
      const response = await TripService.getAllTrips();
      setTrips(response.data);
    } catch (error) {
      //console.error('Error loading trips on home:', error);
      // Don't show alert on home page, just log the error
    } finally {
      setLoadingTrips(false);
    }
  };

  // Load unread notification count
  const loadUnreadCount = async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch (error: any) {
      // Silently set count to 0 on any error
      setUnreadCount(0);
    }
  };

  // Get ongoing trip (PLANNING or ACTIVE status)
  const getOngoingTrip = (): Trip | null => {
    return trips.find(trip => 
      trip.status === 'PLANNING' || trip.status === 'ACTIVE'
    ) || null;
  };

  // Format date range for display
  const formatDateRange = (startDate: string, endDate: string): string => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    const startFormatted = start.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
    const endFormatted = end.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
    
    return `${startFormatted} - ${endFormatted} (${diffDays} days)`;
  };

  // Get member names for display
  const getMemberNames = (trip: Trip): string => {
    if (!trip.members || trip.members.length === 0) {
      return 'No members yet';
    }
    
    // Filter only accepted members, exclude pending invitations
    const acceptedMembers = trip.members.filter((member: any) => 
      member.status === 'ACCEPTED'
    );
    
    if (acceptedMembers.length === 0) {
      return 'No members yet';
    }
    
    const memberNames = acceptedMembers.map((member: any) => 
      member.user?.username || member.user?.email?.split('@')[0] || 'Unknown'
    );
    
    const count = memberNames.length;
    if (count <= 3) {
      return `${count} Members (${memberNames.join(', ')})`;
    } else {
      return `${count} Members (${memberNames.slice(0, 2).join(', ')}, +${count - 2} more)`;
    }
  };

  // Get next upcoming activity
  const getNextActivity = (trip: Trip): { 
    name: string; 
    timeUntil: string;
    location?: string;
    transportation?: string;
  } | null => {
    if (!trip.activities || trip.activities.length === 0) {
      return null;
    }

    const now = new Date();
    
    // Filter activities that haven't started yet and sort by start time
    const upcomingActivities = trip.activities
      .filter((activity: any) => {
        const activityStart = new Date(activity.start_time);
        return activityStart > now;
      })
      .sort((a: any, b: any) => {
        const dateA = new Date(a.start_time);
        const dateB = new Date(b.start_time);
        return dateA.getTime() - dateB.getTime();
      });

    if (upcomingActivities.length === 0) {
      return null;
    }

    const nextActivity = upcomingActivities[0];
    const activityStart = new Date(nextActivity.start_time);
    
    // Calculate time difference
    const diffMs = activityStart.getTime() - now.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    let timeUntil = '';
    if (diffDays > 0) {
      timeUntil = `${diffDays} day${diffDays > 1 ? 's' : ''}`;
      if (diffHours > 0) {
        timeUntil += `, ${diffHours} hour${diffHours > 1 ? 's' : ''}`;
      }
    } else if (diffHours > 0) {
      timeUntil = `${diffHours} hour${diffHours > 1 ? 's' : ''}`;
      if (diffMinutes > 0) {
        timeUntil += `, ${diffMinutes} min${diffMinutes > 1 ? 's' : ''}`;
      }
    } else {
      timeUntil = `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''}`;
    }

    // Find transportation to this activity
    let transportationMethod: string | undefined;
    if (trip.transportations && trip.transportations.length > 0) {
      const transportToNextActivity = trip.transportations.find((trans: any) => 
        trans.toActivityId === nextActivity.id || trans.toActivityId === nextActivity.activityId
      );
      if (transportToNextActivity) {
        transportationMethod = transportToNextActivity.method;
      }
    }

    return {
      name: nextActivity.name,
      timeUntil: timeUntil + ' from now',
      location: nextActivity.location,
      transportation: transportationMethod
    };
  };

  const getCurrentLocation = async () => {
    try {
      setIsLoadingLocation(true);
      
      // Request permission
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsLoadingLocation(false);
        return;
      }

      // Get current position
      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const currentLocation = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };

      setUserLocation(currentLocation);
      
      // Get directions from current location to destination
      await getDirections(currentLocation, {
        latitude: daLatCoordinates.latitude,
        longitude: daLatCoordinates.longitude,
      });
      
    } catch (error) {
      // Silently fail on location error
    } finally {
      setIsLoadingLocation(false);
    }
  };

  // Get directions using Google Directions API
  const getDirections = async (origin: LocationCoords, destination: LocationCoords) => {
    try {
      // This is a simplified route calculation
      // In production, you should use Google Directions API
      const route: LocationCoords[] = [
        origin,
        {
          latitude: (origin.latitude + destination.latitude) / 2,
          longitude: (origin.longitude + destination.longitude) / 2,
        },
        destination,
      ];
      
      setRouteCoordinates(route);
    } catch (error) {
    }
  };

  // Calculate map region to fit both user location and destination
  const getMapRegion = () => {
    if (!userLocation) return daLatCoordinates;

    const minLat = Math.min(userLocation.latitude, daLatCoordinates.latitude);
    const maxLat = Math.max(userLocation.latitude, daLatCoordinates.latitude);
    const minLng = Math.min(userLocation.longitude, daLatCoordinates.longitude);
    const maxLng = Math.max(userLocation.longitude, daLatCoordinates.longitude);

    const latDelta = (maxLat - minLat) * 1.5; // Add padding
    const lngDelta = (maxLng - minLng) * 1.5;

    return {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2,
      latitudeDelta: Math.max(latDelta, 0.01),
      longitudeDelta: Math.max(lngDelta, 0.01),
    };
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#F4C430" barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerContent}>
          <View style={styles.userInfo}>
            <Image 
              source={
                user?.avatar_url 
                  ? { uri: user.avatar_url }
                  : require('../../assets/images/user/default_user_avatar.png')
              }
              style={styles.avatar}
            />
            <View>
              <Text style={styles.greetingText}>{getGreeting()}, {getDisplayName()}</Text>
              <Text style={styles.subtitleText}>Ready for your next trip?</Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => router.push('/notification')}
          >
            <Ionicons name="notifications" size={20} color="#fff" />
            {unreadCount > 0 && (
              <View style={styles.notificationBadge}>
                {unreadCount < 10 ? (
                  <Text style={styles.badgeText}>{unreadCount}</Text>
                ) : (
                  <Text style={styles.badgeText}>9+</Text>
                )}
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Quick Actions */}
        <View style={styles.quickActionsContainer}>
          {quickActions.map((action) => (
            <TouchableOpacity 
              key={action.id} 
              style={styles.quickActionItem}
              onPress={action.onPress}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.color + '20' }]}>
                <Ionicons name={action.icon as any} size={24} color={action.color} />
              </View>
              <Text style={styles.quickActionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Ongoing Trip Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ongoing Trip</Text>
          
          {(() => {
            const ongoingTrip = getOngoingTrip();
            
            if (loadingTrips) {
              return (
                <View style={styles.loadingCard}>
                  <Text style={styles.loadingText}>Loading trips...</Text>
                </View>
              );
            }
            
            if (ongoingTrip) {
              return (
                <TouchableOpacity 
                  style={styles.tripCard}
                  onPress={() => router.push({
                    pathname: '/tripDetails',
                    params: {
                      tripId: ongoingTrip.tripId,
                      tripName: ongoingTrip.name,
                      startDate: ongoingTrip.start_date,
                      endDate: ongoingTrip.end_date
                    }
                  })}
                >
                  <Image 
                    source={ongoingTrip.image ? 
                      { uri: ongoingTrip.image } : 
                      require('../../assets/images/home/placeholder.png')
                    }
                    style={styles.tripImage}
                    resizeMode="cover"
                  />
                  <View style={styles.tripInfo}>
                    <Text style={styles.tripName}>{ongoingTrip.name}</Text>
                    <View style={styles.tripDetailRow}>
                      <Ionicons name="calendar-outline" size={14} color="#666" />
                      <Text style={styles.tripDetail}>
                        {formatDateRange(ongoingTrip.start_date, ongoingTrip.end_date)}
                      </Text>
                    </View>
                    <View style={styles.tripDetailRow}>
                      <Ionicons name="people-outline" size={14} color="#666" />
                      <Text style={styles.tripDetail}>{getMemberNames(ongoingTrip)}</Text>
                    </View>
                    {(() => {
                      const nextActivity = getNextActivity(ongoingTrip);
                      if (nextActivity) {
                        return (
                          <View style={styles.tripDetailRow}>
                            <Ionicons name="time-outline" size={14} color="#666" />
                            <Text style={styles.tripDetail}>
                              Upcoming Activity: {nextActivity.name} ({nextActivity.timeUntil})
                            </Text>
                          </View>
                        );
                      } else {
                        return (
                          <View style={styles.tripDetailRow}>
                            <Ionicons name="time-outline" size={14} color="#999" />
                            <Text style={[styles.tripDetail, { color: '#999' }]}>
                              No upcoming activities
                            </Text>
                          </View>
                        );
                      }
                    })()}
                    {(() => {
                      const nextActivity = getNextActivity(ongoingTrip);
                      if (nextActivity?.location) {
                        return (
                          <View style={styles.tripDetailSubRow}>
                            <Ionicons name="location-outline" size={14} color="#999" />
                            <Text style={styles.tripDetailSub}>{nextActivity.location}</Text>
                          </View>
                        );
                      }
                      return null;
                    })()}
                    {(() => {
                      const nextActivity = getNextActivity(ongoingTrip);
                      if (nextActivity?.transportation) {
                        return (
                          <View style={styles.tripDetailSubRow}>
                            <Ionicons name="car-outline" size={14} color="#999" />
                            <Text style={styles.tripDetailSub}>By {nextActivity.transportation}</Text>
                          </View>
                        );
                      }
                      return null;
                    })()}
                    <TouchableOpacity 
                      style={styles.addActivityButton}
                      onPress={() => router.push({
                        pathname: '/tripDetails',
                        params: {
                          tripId: ongoingTrip.tripId,
                          tripName: ongoingTrip.name,
                          startDate: ongoingTrip.start_date,
                          endDate: ongoingTrip.end_date
                        }
                      })}
                    >
                      <Text style={styles.addActivityText}>Add More Activity</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            } else {
              return (
                <View style={styles.noTripCard}>
                  <Image 
                    source={require('../../assets/images/home/notripsyet_big.png')}
                    style={styles.noTripImage}
                  />
                  <Text style={styles.noTripTitle}>No ongoing trips.</Text>
                  <Text style={styles.noTripSubtitle}>Start your adventure today!</Text>
                  <TouchableOpacity 
                    style={styles.createTripButton}
                    onPress={() => router.push('/(tabs)/trips')}
                  >
                    <Text style={styles.createTripText}>Create New Trip</Text>
                  </TouchableOpacity>
                </View>
              );
            }
          })()}
        </View>

        {/* Next Activity Location Section */}
        {/* <View style={styles.section}>
          <Text style={styles.sectionTitle}>Next Activity Location</Text>
          
          {(() => {
            const ongoingTrip = getOngoingTrip();
            
            if (ongoingTrip) {
              const mapMarkers = [];
              
              // Add user location marker
              if (userLocation) {
                mapMarkers.push({
                  id: 'user-location',
                  latitude: userLocation.latitude,
                  longitude: userLocation.longitude,
                  title: 'Your Location',
                  description: 'You are here'
                });
              }
              
              // Add destination marker
              mapMarkers.push({
                id: 'destination',
                latitude: daLatCoordinates.latitude,
                longitude: daLatCoordinates.longitude,
                title: 'Trip Location',
                description: ongoingTrip.name
              });
              
              return (
                <View style={styles.mapCard}>
                  <HereMap
                    apiKey={HERE_API_KEY}
                    center={{
                      latitude: getMapRegion().latitude,
                      longitude: getMapRegion().longitude
                    }}
                    zoom={12}
                    markers={mapMarkers}
                    showUserLocation={true}
                    mapStyle="normal"
                    style={styles.map}
                  />
                  
                  <View style={styles.mapOverlay}>
                    <Text style={styles.mapLocationText}>{ongoingTrip.location}</Text>
                    <Text style={styles.mapActivityText}>{ongoingTrip.name} - {ongoingTrip.status}</Text>
                    {isLoadingLocation && (
                      <Text style={styles.mapLoadingText}>Getting your location...</Text>
                    )}
                  </View>

                  {/* Refresh Location Button */}
                  {/* <TouchableOpacity 
                    style={styles.refreshLocationButton}
                    onPress={getCurrentLocation}
                    disabled={isLoadingLocation}
                  >
                    <Ionicons 
                      name={isLoadingLocation ? "refresh" : "location"} 
                      size={20} 
                      color="#fff" 
                    />
                  </TouchableOpacity>
                </View>
              );
            } else {
              return (
                <View style={styles.noActivityCard}>
                  <Image 
                    source={require('../../assets/images/home/notripsyet_sm.png')}
                    style={styles.noActivityImage}
                  />
                  <Text style={styles.noActivityText}>Create a trip to see your next destination.</Text>
                </View>
              );
            }
          })()} */}
        {/* </View> */} 

        {/* Travel Tip of the Day Section */}
        <View style={[styles.BottomSection]}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Travel Tip of the Day</Text>
            </View>
            <View style={styles.tipCard}>
              <Text style={styles.tipText}>"{dailyTip}"</Text>
            </View>
          </View>
        </View>

        {/* Trip Stats Summary */}
        {trips.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Trip Stats</Text>
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <View style={[styles.statIconBg, { backgroundColor: '#E3F2FD' }]}>
                  <Ionicons name="airplane" size={20} color="#2196F3" />
                </View>
                <Text style={styles.statNumber}>{trips.length}</Text>
                <Text style={styles.statLabel}>Total Trips</Text>
              </View>
              <View style={styles.statItem}>
                <View style={[styles.statIconBg, { backgroundColor: '#E8F5E9' }]}>
                  <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
                </View>
                <Text style={styles.statNumber}>
                  {trips.filter(t => t.status === 'COMPLETED').length}
                </Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>
              <View style={styles.statItem}>
                <View style={[styles.statIconBg, { backgroundColor: '#FFF3E0' }]}>
                  <Ionicons name="time" size={20} color="#FF9800" />
                </View>
                <Text style={styles.statNumber}>
                  {trips.filter(t => t.status === 'PLANNING' || t.status === 'ACTIVE').length}
                </Text>
                <Text style={styles.statLabel}>In Progress</Text>
              </View>
            </View>
          </View>
        )}

        {/* Bottom Spacing */}
        <View style={{ padding: 80 }} />
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    backgroundColor: '#F4C430',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  greetingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  subtitleText: {
    fontSize: 12,
    color: '#666',
  },
  notificationButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF4444',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#F4C430',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tripImage: {
    width: '100%',
    height: 130,
    borderRadius: 8,
  },
  tripInfo: {
    padding: 16,
  },
  tripName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  tripDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  tripDetailSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    marginLeft: 20, // Indent sub-items
  },
  tripDetail: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
  tripDetailSub: {
    fontSize: 11,
    color: '#999',
    marginLeft: 6,
    flex: 1,
  },
  addActivityButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  addActivityText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  noTripCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  noTripImage: {
    width: 150,
    height: 100,
    marginBottom: 10,
  },
  noTripTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  noTripSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  createTripButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  createTripText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  mapCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  map: {
    height: 250,
    width: '100%',
  },
  customMarker: {
    backgroundColor: '#fff',
    padding: 5,
    borderRadius: 50,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  userMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F4C430',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  userMarkerInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    alignSelf: 'center',
    marginTop: 5,
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12,
  },
  mapLocationText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
  },
  mapActivityText: {
    fontSize: 12,
    color: '#F4C430',
  },
  mapLoadingText: {
    fontSize: 11,
    color: '#ccc',
    marginTop: 2,
  },
  refreshLocationButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F4C430',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  mapPlaceholder: {
    height: 150,
    backgroundColor: '#E8F5E8',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  noActivityCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  mapIconContainer: {
    marginBottom: 12,
  },
  mapIconBackground: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noActivityText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  tipCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 0, // Space for FAB and tab bar
    alignItems: 'center',
  },
  tipIcon: {
    marginBottom: 12,
  },
  tipText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    bottom: 90, // Above tab bar
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F4C430',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  noActivityImage: {
    width: 150,
    height: 100,
    marginBottom: 10,
    marginTop:-10
  },
  loadingCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  BottomSection: {
    marginBottom: 0, // Extra space at bottom
  },
  // Quick Actions
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 4,
  },
  quickActionItem: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickActionLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  // Section Header
  sectionHeader: {
    marginBottom: 0,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  seeAllText: {
    fontSize: 14,
    color: '#F4C430',
    fontWeight: '600',
  },
  // Tip Card Enhancement
  tipIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  // Stats
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
  },
  // Recent Trips
  recentTripsScroll: {
    paddingRight: 20,
  },
  recentTripCard: {
    width: 160,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  recentTripImage: {
    width: '100%',
    height: 100,
  },
  recentTripOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  tripStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tripStatusText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#fff',
  },
  recentTripInfo: {
    padding: 10,
  },
  recentTripName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  recentTripLocation: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentTripLocationText: {
    fontSize: 11,
    color: '#666',
    marginLeft: 4,
    flex: 1,
  },
});
