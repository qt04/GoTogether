import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { TripService } from '../../services/tripService';
import { Trip } from '../../types/trip.type';
import { router, useLocalSearchParams } from 'expo-router';
import { useAlert } from '../../components/CustomAlertContext';


export default function TripsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'ongoing' | 'past'>('ongoing');
  const [expandedTrips, setExpandedTrips] = useState<Set<string>>(new Set());
  const [lastRefreshParam, setLastRefreshParam] = useState<string>('');
  const { showAlert } = useAlert();

  // Update status bar and reload trips when page is focused
  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBackgroundColor('#ffffff', true);
      StatusBar.setBarStyle('dark-content');
      // Reload trips to get updated status
      loadTrips();
      
      // Check if we should switch to past tab
      const tab = params.tab as string;
      if (tab === 'past') {
        setActiveTab('past');
      }
    }, [params.tab])
  );

  useEffect(() => {
    loadTrips();
  }, []);

  // Detect refresh parameter to reload trips after delete
  useEffect(() => {
    const refreshParam = params.refresh as string;
    if (refreshParam && refreshParam !== lastRefreshParam) {
      setLastRefreshParam(refreshParam);
      loadTrips();
    }
  }, [params.refresh, lastRefreshParam]);

  const loadTrips = async () => {
    try {
      const response = await TripService.getAllTrips();
      setTrips(response.data);
    } catch (error: any) {
      //console.error('Error loading trips:', error);
      // If unauthorized, don't show alert to prevent loop
      if (!error?.message?.includes('Unauthorized')) {
        showAlert({
          title: 'Error',
          message: 'Failed to load trips. Please try again.',
          type: 'error'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTrips();
    setRefreshing(false);
  };

  const toggleExpand = (tripId: string) => {
    const newExpanded = new Set(expandedTrips);
    if (newExpanded.has(tripId)) {
      newExpanded.delete(tripId);
    } else {
      newExpanded.add(tripId);
    }
    setExpandedTrips(newExpanded);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getOngoingTrips = () => {
    return trips.filter(trip => trip.status === 'PLANNING' || trip.status === 'ACTIVE');
  };

  const getPastTrips = () => {
    return trips.filter(trip => trip.status === 'COMPLETED' || trip.status === 'CANCELLED');
  };

  const currentTrips = activeTab === 'ongoing' ? getOngoingTrips() : getPastTrips();

  const renderTripCard = (trip: Trip) => {
    const isExpanded = expandedTrips.has(trip.tripId);
    const isCancelled = trip.status === 'CANCELLED';
    const isCompleted = trip.status === 'COMPLETED';

    const handleCardPress = () => {
      if (activeTab === 'ongoing') {
        // Navigate to trip details with trip data
        router.push({
          pathname: '/tripDetails',
          params: {
            tripId: trip.tripId,
            tripName: trip.name,
            startDate: trip.start_date,
            endDate: trip.end_date,
            location: trip.location,
            description: trip.description || '',
            budget: trip.budget?.toString() || '0',
            status: trip.status,
            createdBy: trip.created_by,
            createdAt: trip.created_at,
            updatedAt: trip.updated_at
          }
        });
      } else {
        // Navigate to trip statistics for past trips
        router.push({
          pathname: '/tripStatistics',
          params: {
            tripId: trip.tripId,
          }
        });
      }
    };

    return (
      <TouchableOpacity 
        key={trip.tripId} 
        style={[
          styles.tripCard,
          isCancelled && styles.cancelledTripCard,
        ]}
        activeOpacity={0.7}
        onPress={handleCardPress}
      >
        <Image 
          source={trip.image ? { uri: trip.image } : require('../../assets/images/home/placeholder.png')}
          style={styles.tripImage}
          resizeMode="cover"
        />
        {(isCancelled || isCompleted) && (
          <View style={[
            styles.statusBadge, 
            isCancelled ? styles.cancelledBadge : styles.completedBadge
          ]}>
            <Text style={styles.statusBadgeText}>
              {isCancelled ? 'CANCELLED' : 'COMPLETED'}
            </Text>
          </View>
        )}
        <View style={styles.tripContent}>
          <Text style={styles.tripTitle}>{trip.name}</Text>
          <Text style={styles.tripDates}>{formatDate(trip.start_date)}</Text>
          
          <TouchableOpacity 
            style={styles.expandButton}
            onPress={(e) => {
              e.stopPropagation();
              toggleExpand(trip.tripId);
            }}
          >
            <Text style={styles.expandButtonText}>
              {isExpanded ? 'See Less' : 'See More'} 
            </Text>
            <Ionicons 
              name={isExpanded ? 'chevron-up' : 'chevron-down'} 
              size={16} 
              color="#4A90E2" 
            />
          </TouchableOpacity>
          
          {isExpanded && (
            <View style={styles.expandedContent}>
              <Text style={styles.summaryTitle}>Brief Summary</Text>
              <View style={styles.summaryContent}>
                <View style={styles.summaryRow}>
                  <Ionicons name="calendar-outline" size={16} color="#999" />
                  <Text style={styles.summaryText}>
                    {formatDate(trip.start_date)} - {formatDate(trip.end_date)} {" "}
                    ({(() => {
                      const days = Math.ceil((new Date(trip.end_date).getTime() - new Date(trip.start_date).getTime()) / (1000 * 60 * 60 * 24));
                      return days === 0 ? 'Same day' : `${days} days`;
                    })()})
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Ionicons name="people-outline" size={16} color="#999" />
                  <Text style={styles.summaryText}>
                    {(() => {
                      const acceptedMembers = trip.members?.filter((m: any) => m.status === 'ACCEPTED') || [];
                      const memberNames = acceptedMembers.map((m: any) => 
                        m.user?.username || m.user?.email?.split('@')[0] || 'Unknown'
                      );
                      
                      // Add creator if not already in members list
                      const creatorName = trip.creator?.username || trip.creator?.user?.username || 'You';
                      if (!memberNames.includes(creatorName)) {
                        memberNames.unshift(creatorName);
                      }
                      
                      const totalCount = memberNames.length;
                      if (totalCount === 0) {
                        return 'No members yet';
                      } else if (totalCount <= 3) {
                        return `${totalCount} Members (${memberNames.join(', ')})`;
                      } else {
                        return `${totalCount} Members (${memberNames.slice(0, 2).join(', ')}, +${totalCount - 2} more)`;
                      }
                    })()}
                  </Text>
                </View>
                {trip.budget && (
                  <View style={styles.summaryRow}>
                    <Ionicons name="card-outline" size={16} color="#999" />
                    <Text style={styles.summaryText}>Total Cost: {trip.budget.toLocaleString()} VND</Text>
                  </View>
                )}
                <View style={styles.summaryRow}>
                  <Ionicons name="location-outline" size={16} color="#999" />
                  <Text style={styles.summaryText}>Main Location: {trip.location || 'Not specified'}</Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Image 
        source={require('../../assets/images/home/notripsyet_big.png')}
        style={styles.emptyImage}
        resizeMode="contain"
      />
      <Text style={styles.emptyTitle}>
        {activeTab === 'ongoing' ? 'No ongoing trips' : 'No past trips'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {activeTab === 'ongoing' 
          ? 'Start planning your next adventure!' 
          : 'Your completed trips will appear here'}
      </Text>
      {activeTab === 'ongoing' && (
        <TouchableOpacity 
          style={styles.createButton}
          onPress={() => router.push('/createTrip')}
        >
          <Text style={styles.createButtonText}>Create Trip</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom  }]}>
      <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
      
      {/* Header with back button and tabs */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>        
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color="#333" />
          </TouchableOpacity>
          
          {/* Tab Navigation */}
          <View style={styles.tabContainer}>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'ongoing' && styles.activeTab]}
              onPress={() => setActiveTab('ongoing')}
            >
              <Text style={[styles.tabText, activeTab === 'ongoing' && styles.activeTabText]}>
                Ongoing Trips
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'past' && styles.activeTab]}
              onPress={() => setActiveTab('past')}
            >
              <Text style={[styles.tabText, activeTab === 'past' && styles.activeTabText]}>
                Past Trips
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.backButton, { opacity: 0 }]}>
            <Ionicons name="chevron-forward" size={24} color="#333" />
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F4C430" />
          <Text style={styles.loadingText}>Loading trips...</Text>
        </View>
      ) : (
        <ScrollView 
          style={styles.content} 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {currentTrips.length > 0 ? (
            currentTrips.map(renderTripCard)
          ) : (
            renderEmptyState()
          )}
        </ScrollView>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 14,
    backgroundColor: '#D9D9D9',
    borderRadius: 10,
    flex: 1,
  },
  tab: {
    width: '50%',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: '#F4C430',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  activeTabText: {
    color: '#fff',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  scrollContent: {
    paddingBottom: 100, // Add padding to avoid tab bar overlap
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  cancelledTripCard: {
    borderWidth: 2,
    borderColor: '#ff6b6b',
    opacity: 0.85,
  },
  statusBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 1,
  },
  cancelledBadge: {
    backgroundColor: '#ff6b6b',
  },
  completedBadge: {
    backgroundColor: '#4CAF50',
  },
  statusBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tripImage: {
    width: '100%',
    height: 130,
  },
  tripContent: {
    padding: 16,
  },
  tripTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  tripDates: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  summaryContent: {
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
  expandedContent: {
    marginTop: 8,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingVertical: 4,
    marginTop: 4,
  },
  expandButtonText: {
    fontSize: 13,
    color: '#4A90E2',
    fontWeight: '500',
    marginRight: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    paddingHorizontal: 40,
  },
  emptyImage: {
    width: 120,
    height: 120,
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  createButton: {
    backgroundColor: '#F4C430',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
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
});