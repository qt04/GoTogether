import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Image,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { TripService } from '../../services/tripService';
import { useAlert } from '../../components/CustomAlertContext';

interface Travelmate {
  id: string;
  email: string;
}

export default function CreateTripFinalScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  
  // State for loading and alerts
  const [isLoading, setIsLoading] = useState(false);
  const { showAlert } = useAlert();
  
  // Parse params
  const tripName = params.tripName as string;
  const location = params.location as string || 'To be determined';
  const startDate = params.startDate ? new Date(params.startDate as string) : new Date();
  const endDate = params.endDate ? new Date(params.endDate as string) : new Date();
  const tripImage = params.tripImage as string || null;
  const travelmates: Travelmate[] = params.travelmates ? 
    JSON.parse(params.travelmates as string) : [];

  const handleGoBack = () => {
    router.back();
  };

  const handleCreateTrip = async () => {
    if (isLoading) return;
    
    // Validation
    if (!tripName?.trim()) {
      showAlert({
        title: 'Error',
        message: 'Trip name is required',
        type: 'error'
      });
      return;
    }

    // Compare dates by comparing their time values to avoid timezone issues
    const startTime = new Date(startDate).setHours(0, 0, 0, 0);
    const endTime = new Date(endDate).setHours(0, 0, 0, 0);
    
    if (endTime < startTime) {
      showAlert({
        title: 'Error',
        message: 'End date cannot be before start date',
        type: 'error'
      });
      return;
    }

    setIsLoading(true);
    
    try {
      // Step 1: Create trip
      const tripData = {
        name: tripName.trim(),
        description: `Trip to explore amazing places`,
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        location: location,
        budget: undefined,
      };

      // Prepare image file if exists
      let imageFile = undefined;
      if (tripImage) {
        const filename = tripImage.split('/').pop() || 'trip-image.jpg';
        imageFile = {
          uri: tripImage,
          name: filename,
          type: 'image/jpeg'
        };
      }

      const response = await TripService.createTrip(tripData, imageFile);
      const tripId = response.data.tripId;

      let reasons = [{ email: '', reason: '' }];
      // Step 2: Send invitations if there are travelmates
      if (travelmates.length > 0) {
        let successCount = 0;
        let failCount = 0;

        for (const travelmate of travelmates) {
          try {
            await TripService.inviteMember(tripId, travelmate.email);
            successCount++;
          } catch (error: any) {
            reasons.push({ email: travelmate.email, reason: error.message || 'Unknown error' });
            failCount++;
          }
        }
        
        // Show appropriate success message
        if (successCount > 0 && failCount === 0) {
          showAlert({
            title: 'Success!',
            message: `Your trip has been created and ${successCount} invitation(s) sent! 🎉`,
            type: 'success',
            buttons: [{
              text: 'View Trip',
              onPress: () => router.replace('/(tabs)/trips')
            }]
          });
        } else if (successCount > 0 && failCount > 0) {
          showAlert({
            title: 'Partial Success',
            message: `Trip created! ${successCount} invitation(s) sent, ${failCount} failed. 
             Users not invited: ${reasons.filter(r => r.reason !== '').map(r => `${r.email} (${r.reason})`).join(', ')}`,
            type: 'warning',
            buttons: [{
              text: 'View Trip',
              onPress: () => router.replace('/(tabs)/trips')
            }]
          });
        } else {
          showAlert({
            title: 'Trip Created',
            message: `Trip created but invitations failed to send. 
            Users not invited: ${reasons.filter(r => r.reason !== '').map(r => `${r.email} (${r.reason})`).join(', ')}`,
            type: 'warning',
            buttons: [{
              text: 'View Trip',
              onPress: () => router.replace('/(tabs)/trips')
            }]
          });
        }
      } else {
        // No travelmates to invite
        showAlert({
          title: 'Success!',
          message: 'Your trip has been created successfully! Start planning your adventure.',
          type: 'success',
          buttons: [{
            text: 'View Trip',
            onPress: () => router.replace('/(tabs)/trips')
          }]
        });
      }
      
    } catch (error) {
      
      let errorMessage = 'Failed to create trip. Please try again.';
      
      if (error instanceof Error) {
        if (error.message.includes('400')) {
          errorMessage = 'Invalid trip information. Please check your details.';
        } else if (error.message.includes('401')) {
          errorMessage = 'Please login again to create a trip.';
        } else if (error.message.includes('500')) {
          errorMessage = 'Server error. Please try again later.';
        } else if (error.message.includes('network')) {
          errorMessage = 'Network error. Please check your internet connection.';
        }
      }
      
      showAlert({
        title: 'Error',
        message: errorMessage,
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    showAlert({
      title: 'Cancel Trip Creation',
      message: 'Are you sure you want to cancel? All information will be lost.',
      type: 'warning',
      buttons: [
        { text: 'Keep Editing', style: 'cancel' },
        { 
          text: 'Cancel Trip',
          style: 'destructive',
          onPress: () => router.replace('/(tabs)')
        }
      ]
    });
  };  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const calculateDuration = () => {
    const timeDiff = endDate.getTime() - startDate.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    return daysDiff + (daysDiff === 1 ? ' day' : ' days');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff"/>
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Trip</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Trip Image */}
        {tripImage && (
          <View style={styles.imageSection}>
            <Image
              source={{ uri: tripImage }}
              style={styles.tripImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Trip Summary */}
        <View style={styles.summarySection}>
          <Text style={styles.title}>Trip Summary</Text>
          
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Trip Name:</Text>
              <Text style={styles.summaryValue}>{tripName}</Text>
            </View>
            
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Location:</Text>
              <Text style={styles.summaryValue}>{location}</Text>
            </View>
            
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Duration:</Text>
                <Text style={styles.summaryValue}>
                  {formatDate(startDate)} - {formatDate(endDate)}{"\n"}({calculateDuration() === '0 days' ? 'Same day' : calculateDuration()})
                </Text>
            </View>
            
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Travelers:</Text>
              <Text style={styles.summaryValue}>
                You + {travelmates.length} {travelmates.length === 1 ? 'person' : 'people'}
              </Text>
            </View>
          </View>
        </View>

        {/* Invited Travelmates */}
        {travelmates.length > 0 && (
          <View style={styles.travelmatesSection}>
            <Text style={styles.sectionTitle}>Invited Travelmates</Text>
            {travelmates.map((travelmate, _) => (
              <View key={travelmate.id} style={styles.travelmateItem}>
                <View style={styles.avatarContainer}>
                  <Text style={styles.avatarText}>
                    {travelmate.email.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.travelmateInfo}>
                  <Text style={styles.travelmateEmail}>{travelmate.email}</Text>
                  <Text style={styles.travelmateStatus}>Invitation pending</Text>
                </View>
                <Ionicons name="mail-outline" size={20} color="#F4C430" />
              </View>
            ))}
          </View>
        )}

        {/* Next Steps */}
        <View style={styles.nextStepsSection}>
          <Text style={styles.sectionTitle}>What happens next?</Text>
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.stepText}>Your trip will be created</Text>
          </View>
          
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepText}>
              Invitations will be sent to your travelmates
            </Text>
          </View>
          
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepText}>
              Start planning activities and accommodations together
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Buttons */}
      <View style={[styles.buttonContainer, { paddingBottom: insets.bottom + 100 }]}>
        <TouchableOpacity 
          style={[styles.createButton, isLoading && styles.createButtonDisabled]} 
          onPress={handleCreateTrip}
          disabled={isLoading}
        >
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#fff" style={styles.loadingSpinner} />
              <Text style={styles.createButtonText}>Creating Trip...</Text>
            </View>
          ) : (
            <Text style={styles.createButtonText}>Create Trip</Text>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.cancelButton, isLoading && styles.cancelButtonDisabled]} 
          onPress={handleCancel}
          disabled={isLoading}
        >
          <Text style={[styles.cancelButtonText, isLoading && styles.cancelButtonTextDisabled]}>Cancel</Text>
        </TouchableOpacity>
      </View>
      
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  backButton: {
    width: 40,
    height: 40,

    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scrollContent: {
    paddingBottom: 300, // Increased space for buttons and tab bar
  },
  imageSection: {
    paddingTop: 20,
    marginBottom: 20,
  },
  tripImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  summarySection: {
    paddingTop: 10,
    marginBottom: 30,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  summaryCard: {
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
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    flex: 1,
  },
  summaryValue: {
    fontSize: 14,
    color: '#333',
    flex: 2,
    textAlign: 'right',
  },
  travelmatesSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  travelmateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F4C430',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  travelmateInfo: {
    flex: 1,
  },
  travelmateEmail: {
    fontSize: 16,
    color: '#333',
    marginBottom: 2,
  },
  travelmateStatus: {
    fontSize: 12,
    color: '#666',
  },
  nextStepsSection: {
    marginBottom: 100,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F4C430',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  stepText: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: '#F8F9FA',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  createButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  createButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingSpinner: {
    marginRight: 8,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFC600',
  },
  cancelButtonDisabled: {
    borderColor: '#E0E0E0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F4C430',
  },
  cancelButtonTextDisabled: {
    color: '#999',
  },
});