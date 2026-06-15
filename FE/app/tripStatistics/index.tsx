import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Dimensions,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, Stack } from 'expo-router';
import { TripService } from '../../services/tripService';
import { TripStatisticsData } from '../../types/trip.type';
import { useAlert } from '../../components/CustomAlertContext';

const { width } = Dimensions.get('window');

export default function TripStatisticsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { showAlert } = useAlert();
  
  const [statisticsData, setStatisticsData] = useState<TripStatisticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    StatusBar.setBackgroundColor('#F4C430', true);
    StatusBar.setBarStyle('dark-content');
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const tripId = params.tripId as string;
      
      const response = await TripService.getTripStatistics(tripId);
      setStatisticsData(response.data);
    } catch (error: any) {
      console.error('Error loading data:', error);
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to load trip statistics',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4C430" />
      </View>
    );
  }

  if (!statisticsData) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity onPress={() => router.replace({ pathname: '/(tabs)/trips', params: { tab: 'past' } })} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Trip Statistics</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No statistics available</Text>
        </View>
      </View>
    );
  }

  const { trip, statistics } = statisticsData;
  const isCancelled = trip.status === 'CANCELLED';
  
  // Calculate total cost from both activities and transportations
  const totalActivityCost = statistics.activityDetails?.reduce((sum, activity) => 
    sum + activity.totalCost, 0
  ) || 0;
  
  const totalTransportationCost = statistics.transportationDetails?.reduce((sum, trans) => 
    sum + trans.totalCost, 0
  ) || 0;
  
  const totalCost = totalActivityCost + totalTransportationCost;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <StatusBar translucent backgroundColor="#F4C430" barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.replace({ pathname: '/(tabs)/trips', params: { tab: 'past' } })} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Trip Statistics</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Trip Image */}
        {trip.image && (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: trip.image }}
              style={styles.tripImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Trip Info Card */}
        <View style={[styles.card, isCancelled && styles.cancelledCard]}>
          <View style={styles.cardHeader}>
            <Text style={styles.tripName}>{trip.name}</Text>
            <View style={[styles.statusBadge, isCancelled ? styles.cancelledBadge : styles.completedBadge]}>
              <Text style={styles.statusText}>
                {isCancelled ? 'CANCELLED' : 'COMPLETED'}
              </Text>
            </View>
          </View>
          
          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color="#666" />
            <Text style={styles.infoText}>{trip.location}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#666" />
            <Text style={styles.infoText}>
              {formatDate(trip.start_date)} - {formatDate(trip.end_date)}
            </Text>
          </View>
        </View>

        {/* Cost Overview */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cost Overview</Text>
          
          <View style={styles.budgetRow}>
            <Text style={styles.budgetLabel}>Your Share</Text>
            <Text style={styles.budgetAmount}>{formatCurrency(statistics.totalUserCost)}</Text>
          </View>
          
          <View style={styles.budgetRow}>
            <Text style={styles.budgetLabel}>Total Trip Cost</Text>
            <Text style={styles.budgetAmount}>{formatCurrency(totalCost)}</Text>
          </View>
        </View>

        {/* Trip Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Trip Summary</Text>
          
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Ionicons name="list" size={32} color="#F4C430" />
              <Text style={styles.summaryNumber}>{statistics.totalActivities}</Text>
              <Text style={styles.summaryLabel}>Activities</Text>
            </View>
            
            <View style={styles.summaryItem}>
              <Ionicons name="car" size={32} color="#F4C430" />
              <Text style={styles.summaryNumber}>{statistics.totalTransportations}</Text>
              <Text style={styles.summaryLabel}>Transportations</Text>
            </View>
            
            <View style={styles.summaryItem}>
              <Ionicons name="people" size={32} color="#F4C430" />
              <Text style={styles.summaryNumber}>{statistics.totalMembers}</Text>
              <Text style={styles.summaryLabel}>Members</Text>
            </View>
            
            <View style={styles.summaryItem}>
              <Ionicons name="cash" size={32} color="#F4C430" />
              <Text style={styles.summaryNumber}>{formatCurrency(statistics.totalUserCost)}</Text>
              <Text style={styles.summaryLabel}>Your Cost</Text>
            </View>
          </View>
        </View>

        {/* Activities Cost Details */}
        {statistics.activityDetails && statistics.activityDetails.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Activities Cost Breakdown</Text>
            {statistics.activityDetails.map((activity, index) => (
              <View key={activity.id || index} style={styles.activityItem}>
                <View style={styles.activityLeft}>
                  <Ionicons 
                    name="checkmark-circle" 
                    size={20} 
                    color="#4CAF50" 
                  />
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityName}>{activity.name}</Text>
                    <Text style={styles.activityDetail}>
                      {activity.numParticipants} {activity.numParticipants === 1 ? 'participant' : 'participants'}
                    </Text>
                  </View>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityCost}>{formatCurrency(activity.totalCost)}</Text>
                  <Text style={styles.activityShare}>
                    Your share: {formatCurrency(activity.userShare)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Transportation Cost Details */}
        {statistics.transportationDetails && statistics.transportationDetails.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Transportation Cost Breakdown</Text>
            {statistics.transportationDetails.map((trans, index) => (
              <View key={trans.id || index} style={styles.activityItem}>
                <View style={styles.activityLeft}>
                  <Ionicons 
                    name="car" 
                    size={20} 
                    color="#2196F3" 
                  />
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityName}>{trans.method}</Text>
                    <Text style={styles.activityDetail}>
                      {trans.numParticipants} {trans.numParticipants === 1 ? 'passenger' : 'passengers'}
                    </Text>
                  </View>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityCost}>{formatCurrency(trans.totalCost)}</Text>
                  <Text style={styles.activityShare}>
                    Your share: {formatCurrency(trans.userShare)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#F4C430',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  imageContainer: {
    marginBottom: 15,
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tripImage: {
    width: '100%',
    height: 200,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cancelledCard: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#ff6b6b',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  tripName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginLeft: 10,
  },
  completedBadge: {
    backgroundColor: '#4CAF50',
  },
  cancelledBadge: {
    backgroundColor: '#ff6b6b',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  budgetLabel: {
    fontSize: 16,
    color: '#666',
  },
  budgetAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  overBudget: {
    color: '#ff6b6b',
  },
  budgetBar: {
    height: 10,
    backgroundColor: '#e0e0e0',
    borderRadius: 5,
    marginVertical: 10,
    overflow: 'hidden',
  },
  budgetBarFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 5,
  },
  overBudgetBar: {
    backgroundColor: '#ff6b6b',
  },
  budgetPercent: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  summaryItem: {
    width: (width - 80) / 2,
    alignItems: 'center',
    marginBottom: 20,
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  activityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  activityInfo: {
    marginLeft: 10,
    flex: 1,
  },
  activityName: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  activityDetail: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  activityRight: {
    alignItems: 'flex-end',
    marginLeft: 10,
  },
  activityCost: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  activityShare: {
    fontSize: 12,
    color: '#F4C430',
    marginTop: 2,
  },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  expenseLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  expenseInfo: {
    marginLeft: 10,
    flex: 1,
  },
  expenseDescription: {
    fontSize: 14,
    color: '#333',
    marginBottom: 2,
  },
  expenseDate: {
    fontSize: 12,
    color: '#999',
  },
  expenseAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#F4C430',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
});
