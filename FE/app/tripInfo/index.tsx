import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  ScrollView,
  Image,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { TripService } from '@/services/tripService';
import { ActivityService } from '@/services/activityService';
import { TransportationService } from '@/services/transportationService';
import { Transportation } from '@/types/transportation.type';
import { useAlert } from '../../components/CustomAlertContext'
import toast from '@/services/toastService';

type TabType = 'overview' | 'itinerary' | 'members';

export default function TripInfoScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const currentUser = useSelector((state: RootState) => state.user.user);
  
  // Parse params
  const tripId = (params.tripId as string || '').trim();
  const initialTripName = params.tripName as string || '';
  const initialLocation = params.location as string || '';
  const initialStartDate = params.startDate ? new Date(params.startDate as string) : new Date();
  const initialEndDate = params.endDate ? new Date(params.endDate as string) : new Date();
  
  // States
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [tripDetails, setTripDetails] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [transportations, setTransportations] = useState<Transportation[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [tripImage, setTripImage] = useState<string | null>(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [hasNewImage, setHasNewImage] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [processingAction, setProcessingAction] = useState<string | null>(null);
  
  // Form states
  const [tripName, setTripName] = useState(initialTripName);
  const [location, setLocation] = useState(initialLocation);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);

  const {showAlert} = useAlert();

  // Load trip details function
  const loadTripDetails = async () => {
    if (!tripId) return;
    
    try {
      const response = await TripService.getTripDetails(tripId);
      if (response.data) {
        setTripDetails(response.data);
        setTripName(response.data.name || initialTripName);
        setLocation(response.data.location || initialLocation);
        setTripImage(response.data.image || null);
        
        if (response.data.start_date) {
          setStartDate(new Date(response.data.start_date));
        }
        if (response.data.end_date) {
          setEndDate(new Date(response.data.end_date));
        }
      }
    } catch (error) {
      //console.error('Failed to load trip details:', error);
    }
  };

  // Load activities and transportations function
  const loadActivities = async () => {
    if (!tripId) return;
    
    setLoadingActivities(true);
    try {
      const [activitiesResponse, transportationsResponse] = await Promise.all([
        ActivityService.getActivitiesByTrip(tripId),
        TransportationService.getTransportationsByTrip(tripId)
      ]);
      
      if (activitiesResponse.data) {
        setActivities(activitiesResponse.data);
      }
      if (transportationsResponse) {
        setTransportations(transportationsResponse);
      }
    } catch (error) {
      //console.error('Failed to load activities/transportations:', error);
    } finally {
      setLoadingActivities(false);
    }
  };

  // Load trip details and activities when component mounts
  useEffect(() => {
    loadTripDetails();
    loadActivities();
  }, [tripId]);

  const handleGoBack = () => {
    router.back();
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    // Reset form to original values
    setTripName(tripDetails?.name || initialTripName);
    setLocation(tripDetails?.location || initialLocation);
    setStartDate(tripDetails?.start_date ? new Date(tripDetails.start_date) : initialStartDate);
    setEndDate(tripDetails?.end_date ? new Date(tripDetails.end_date) : initialEndDate);
    setTripImage(tripDetails?.image || null);
    setHasNewImage(false); // Reset flag when canceling edit
    setIsEditing(false);
  };

  const validateLocation = (text: string) => {
    // Allow letters, numbers, spaces, commas, and basic punctuation
    const allowedPattern = /^[a-zA-Z0-9\s,.-]*$/;
    return allowedPattern.test(text);
  };

  const handleSave = async () => {
    // Validation
    if (!tripName.trim()) {
      showAlert({
        title: 'Error',
        message: 'Please enter trip name',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }
    
    if (!location.trim()) {
      showAlert({
        title: 'Error',
        message: 'Please enter location',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }
    
    if (!validateLocation(location)) {
      showAlert({
        title: 'Invalid Location',
        message: 'Location contains invalid characters. Please use only letters, numbers, spaces, commas, and basic punctuation.',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    if (startDate > endDate) {
      showAlert({
        title: 'Invalid Dates',
        message: 'Start date cannot be after end date',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    setIsSaving(true);

    try {
      const updateData = {
        name: tripName.trim(),
        location: location.trim(),
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString()
      };

      // Prepare image file if changed
      let imageFile = undefined;
      if (hasNewImage && tripImage) {
        const filename = tripImage.split('/').pop() || 'trip-image.jpg';
        imageFile = {
          uri: tripImage,
          name: filename,
          type: 'image/jpeg'
        };
      }

      const response = await TripService.updateTrip(tripId, updateData, imageFile);
      
      if (response.data) {
        setTripDetails(response.data);
        setIsEditing(false);
        setHasNewImage(false); // Reset flag after successful save
        
        showAlert({
          title: 'Success',
          message: 'Trip information updated successfully!',
          type: 'success',
          buttons: [{ text: 'OK' }]
        });
      }
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.response?.data?.message || 'Failed to update trip information',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const onStartDateChange = (event: any, selectedDate?: Date) => {
    setShowStartDatePicker(false);
    if (selectedDate) {
      setStartDate(selectedDate);
      // If start date is after end date, update end date to same day
      if (selectedDate > endDate) {
        setEndDate(selectedDate);
      }
    }
  };

  const onEndDateChange = (event: any, selectedDate?: Date) => {
    setShowEndDatePicker(false);
    if (selectedDate) {
      setEndDate(selectedDate);
    }
  };

  const requestPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert({
        title: 'Permission Required',
        message: 'Sorry, we need camera roll permissions to upload images!',
        type: 'error'
      });
      return false;
    }
    return true;
  };

  const selectImage = async () => {
    if (!isEditing) return;
    
    const hasPermission = await requestPermission();
    if (!hasPermission) return;

    setShowImageModal(true);
  };

  const openCamera = async () => {
    setShowImageModal(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert({
        title: 'Permission Required',
        message: 'Sorry, we need camera permissions to take photos!',
        type: 'error'
      });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setTripImage(result.assets[0].uri);
      setHasNewImage(true);
      toast.success('Image selected!');
    }
  };

  const openImageLibrary = async () => {
    setShowImageModal(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setTripImage(result.assets[0].uri);
      setHasNewImage(true);
      toast.success('Image selected!');
    }
  };

  const getOwnerName = () => {
    if (!tripDetails) return 'Loading...';
    
    // Try different possible structures for owner info
    const creator = tripDetails.creator;
    const createdBy = tripDetails.created_by;
    
    if (creator?.user?.username) return creator.user.username;
    if (creator?.username) return creator.username;
    if (creator?.user?.email) return creator.user.email;
    if (creator?.email) return creator.email;
    if (typeof creator === 'string') return creator;
    if (typeof createdBy === 'string') return createdBy;
    
    return 'Unknown';
  };

  const isOwner = () => {
    if (!currentUser || !tripDetails) return false;
    
    const currentUserId = currentUser.userId?.toString() || currentUser.id?.toString() || '';
    const createdBy = tripDetails.created_by?.toString() || '';
    const creatorId = tripDetails.creator?.userId?.toString() || tripDetails.creator?.id?.toString() || '';
    
    return currentUserId && (currentUserId === createdBy || currentUserId === creatorId);
  };

  const handleInviteMember = async () => {
    if (!inviteEmail.trim()) {
      showAlert({
        title: 'Error',
        message: 'Please enter an email address',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      showAlert({
        title: 'Error',
        message: 'Please enter a valid email address',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Check if already a member
    const existingMember = tripDetails?.members?.find(
      (m: any) => m.user?.email === inviteEmail.trim()
    );
    
    if (existingMember) {
      showAlert({
        title: 'Error',
        message: 'This person is already a member or invited',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    setIsInviting(true);

    try {
      await TripService.inviteMember(tripId, inviteEmail.trim());

      showAlert({
        title: 'Invite Sent',
        message: `Invitation sent to ${inviteEmail}`,
        type: 'success',
        buttons: [{
          text: 'OK',
          onPress: () => {
            setInviteEmail('');
            loadTripDetails();
          }
        }]
      });

    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.response?.data?.message || 'Failed to send invitation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    } finally {
      setIsInviting(false);
    }

  };

  const handleCancelTrip = () => {
    showAlert({
      title: 'Cancel Trip',
      message: 'Are you sure you want to cancel this trip? It will be moved to Past Trips.',
      type: 'warning',
      buttons: [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'default',
          onPress: async () => {
            setProcessingAction('cancel');
            try {
              await TripService.updateTrip(tripId, { status: 'CANCELLED' });

              showAlert({
                title: 'Trip Canceled',
                message: 'Trip has been canceled successfully and moved to Past Trips.',
                type: 'success',
                buttons: [{
                  text: 'OK',
                  onPress: () => {
                    router.back();
                  }
                }]
              });
            } catch (error: any) {
              showAlert({
                title: 'Cancel Failed',
                message: error.response?.data?.message || 'Failed to cancel trip. Please try again.',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            } finally {
              setProcessingAction(null);
            }
          }
        }
      ]
    });
  };

  const handleResumeTrip = () => {
    showAlert({
      title: 'Resume Trip',
      message: 'Do you want to resume this trip? It will be moved back to Upcoming Trips.',
      type: 'info',
      buttons: [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'default',
          onPress: async () => {
            setProcessingAction('resume');
            try {
              await TripService.updateTrip(tripId, { status: 'PLANNING' });

              // Reload trip details to update UI
              const response = await TripService.getTripDetails(tripId);
              if (response.data) {
                setTripDetails(response.data);
              }

              showAlert({
                title: 'Trip Resumed',
                message: 'Trip has been resumed successfully and moved to Upcoming Trips.',
                type: 'success',
                buttons: [{ text: 'OK' }]
              });
            } catch (error: any) {
              showAlert({
                title: 'Resume Failed',
                message: error.response?.data?.message || 'Failed to resume trip. Please try again.',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            } finally {
              setProcessingAction(null);
            }
          }
        }
      ]
    });
  };

  const handleRemoveTrip = () => {
    if (!isOwner()) {
      showAlert({
        title: 'Permission Denied',
        message: 'Only the trip creator can delete this trip.',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    showAlert({
      title: 'Delete Trip',
      message: 'Are you sure you want to delete this trip? This action cannot be undone.',
      type: 'error',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setProcessingAction('remove');
            try {
              await TripService.deleteTrip(tripId);

              showAlert({
                title: 'Trip Deleted',
                message: 'Trip has been deleted successfully.',
                type: 'success',
                buttons: [{
                  text: 'OK',
                  onPress: () => {
                    router.replace('/(tabs)/trips');
                  }
                }]
              });
            } catch (error: any) {
              showAlert({
                title: 'Delete Failed',
                message: error.response?.data?.message || 'Failed to delete trip. Please try again.',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            } finally {
              setProcessingAction(null);
            }
          }
        }
      ]
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Trip's Information</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Trip Banner Image */}
        <TouchableOpacity 
          style={styles.bannerContainer}
          onPress={selectImage}
          disabled={!isEditing}
          activeOpacity={isEditing ? 0.7 : 1}
        >
          <Image
            source={
              tripImage
                ? { uri: tripImage }
                : require('@/assets/images/home/placeholder.png')
            }
            style={styles.bannerImage}
            resizeMode="cover"
          />
          {isEditing && (
            <View style={styles.imageOverlay}>
              <Ionicons name="camera" size={24} color="#fff" />
            </View>
          )}
        </TouchableOpacity>

        {/* Trip Info Cards */}
        <View style={styles.infoCardsContainer}>
          <View style={styles.infoCard}>
            <Text style={styles.infoCardValue}>
              {formatDate(startDate)} -
            </Text>
            <Text style={styles.infoCardValue}>
              {formatDate(endDate)}
            </Text>
          </View>
          <View style={[styles.infoCard, { paddingLeft: 32 }]}>
            <Text style={styles.infoCardLabel}>Budget</Text>
            <Text style={styles.infoCardValue}>
              {tripDetails?.budget
                ? `${tripDetails.budget.toLocaleString()} VND`
                : 'Unknown'}
            </Text>
          </View>
          <View style={styles.statusCard}>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>
                {tripDetails?.status === 'COMPLETED' 
                  ? 'Completed' 
                  : tripDetails?.status === 'CANCELLED' 
                  ? 'Canceled' 
                  : tripDetails?.status === 'ACTIVE'
                  ? 'Active'
                  : 'Planning'}
              </Text>
            </View>
          </View>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
            onPress={() => setActiveTab('overview')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'overview' && styles.tabTextActive,
              ]}
            >
              Overview
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'itinerary' && styles.tabActive]}
            onPress={() => setActiveTab('itinerary')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'itinerary' && styles.tabTextActive,
              ]}
            >
              Itinerary
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'members' && styles.tabActive]}
            onPress={() => setActiveTab('members')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'members' && styles.tabTextActive,
              ]}
            >
              Members
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            {/* Creator Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Creator</Text>
              <View style={styles.creatorContainer}>
                <Image 
                  source={
                    tripDetails?.creator?.user?.avatar_url || tripDetails?.creator?.avatar_url
                      ? { uri: tripDetails?.creator?.user?.avatar_url || tripDetails?.creator?.avatar_url }
                      : require('../../assets/images/user/default_user_avatar.png')
                  }
                  style={styles.creatorAvatar}
                />
                <View style={styles.creatorInfo}>
                  <Text style={styles.creatorName}>{getOwnerName()}</Text>
                  <Text style={styles.creatorEmail}>
                    {tripDetails?.creator?.user?.email || 
                     tripDetails?.creator?.email || 
                     'abc@gmail.com'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Trip Details Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Trip's Detail</Text>
                {isOwner() && (
                  !isEditing ? (
                    <TouchableOpacity style={styles.editButton} onPress={handleEdit}>
                      <Ionicons name="pencil" size={18} color="#F4C430" />
                      <Text style={styles.editButtonText}>Edit</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.editActionsContainer}>
                      <TouchableOpacity 
                        style={styles.cancelButton} 
                        onPress={handleCancel}
                        disabled={isSaving}
                      >
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.saveButton, isSaving && styles.saveButtonDisabled]} 
                        onPress={handleSave}
                        disabled={isSaving}
                      >
                        <Text style={styles.saveButtonText}>
                          {isSaving ? 'Saving...' : 'Save'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )
                )}
              </View>
              <View style={styles.form}>
          {/* Trip Name */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Trip Name</Text>
            {isEditing ? (
              <TextInput
                style={styles.input}
                value={tripName}
                onChangeText={setTripName}
                placeholder="Enter trip name"
                placeholderTextColor="#999"
              />
            ) : (
              <View style={styles.displayValue}>
                <Text style={styles.displayText}>{tripName || 'Not set'}</Text>
              </View>
            )}
          </View>

          {/* Location */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Location</Text>
            {isEditing ? (
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="Enter location"
                placeholderTextColor="#999"
              />
            ) : (
              <View style={styles.displayValue}>
                <Text style={styles.displayText}>{location || 'Not set'}</Text>
              </View>
            )}
          </View>

          {/* Start Date */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Start Date</Text>
              <View style={styles.displayValue}>
                <Text style={styles.displayText}>{formatDate(startDate)}</Text>
              </View>
          </View>

          {/* End Date */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>End Date</Text>
            <View style={styles.displayValue}>
              <Text style={styles.displayText}>{formatDate(endDate)}</Text>
            </View>
          </View>

          {/* Created At */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Created At</Text>
            <View style={styles.displayValue}>
              <Text style={styles.displayText}>
                {tripDetails?.created_at
                  ? new Date(tripDetails.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric',
                    })
                  : formatDate(new Date())}
              </Text>
            </View>
          </View>
              </View>
            </View>

            {/* Action Buttons - Only show for owner */}
            {isOwner() && (
              <View style={styles.actionButtonsContainer}>
                {tripDetails?.status === 'CANCELLED' ? (
                  <TouchableOpacity
                    style={[styles.resumeTripButton, processingAction && styles.actionButtonDisabled]}
                    onPress={handleResumeTrip}
                    disabled={!!processingAction}
                  >
                    <Text style={styles.resumeTripButtonText}>{processingAction === 'resume' ? 'Resuming...' : 'Resume Trip'}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.cancelTripButton, processingAction && styles.actionButtonDisabled]}
                    onPress={handleCancelTrip}
                    disabled={!!processingAction}
                  >
                    <Text style={styles.cancelTripButtonText}>{processingAction === 'cancel' ? 'Canceling...' : 'Cancel Trip'}</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.removeTripButton, processingAction && styles.actionButtonDisabled]}
                  onPress={handleRemoveTrip}
                  disabled={!!processingAction}
                >
                  <Text style={styles.removeTripButtonText}>{processingAction === 'remove' ? 'Removing...' : 'Remove Trip'}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Itinerary Tab */}
        {activeTab === 'itinerary' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Itinerary</Text>
            
            {loadingActivities ? (
              <Text style={styles.loadingText}>Loading itinerary...</Text>
            ) : activities.length === 0 && transportations.length === 0 ? (
              <View style={styles.emptyStateContainer}>
                <Ionicons name="calendar-outline" size={48} color="#CCC" />
                <Text style={styles.emptyStateText}>No activities yet</Text>
                <Text style={styles.emptyStateSubtext}>
                  Add activities to see your itinerary
                </Text>
              </View>
            ) : (
              <View style={styles.activitiesContainer}>
                {(() => {
                  // Combine activities and transportations into a single array
                  type ItineraryItem = (typeof activities[0] | Transportation) & { itemType: 'activity' | 'transportation' };
                  
                  const allItems: ItineraryItem[] = [
                    ...activities.map(a => ({ ...a, itemType: 'activity' as const })),
                    ...transportations.map(t => ({ ...t, itemType: 'transportation' as const }))
                  ];

                  // Create a map of activities by ID for quick lookup
                  const activityMap = new Map(activities.map(a => [a.activityId || a.id, a]));

                  // Group by day
                  const itemsByDay: { [key: string]: ItineraryItem[] } = {};
                  
                  allItems.forEach(item => {
                    let itemDate: Date;
                    
                    if (item.itemType === 'activity') {
                      itemDate = new Date(item.start_time);
                    } else {
                      // For transportation, use fromActivity start_time to group by day
                      // Look up the activity from the map using fromActivityId
                      const fromActivity = item.fromActivityId ? activityMap.get(item.fromActivityId) : null;
                      const toActivity = item.toActivityId ? activityMap.get(item.toActivityId) : null;
                      
                      if (fromActivity?.start_time) {
                        itemDate = new Date(fromActivity.start_time);
                      } else if (toActivity?.start_time) {
                        itemDate = new Date(toActivity.start_time);
                      } else {
                        itemDate = new Date(item.createdAt);
                      }
                    }
                    
                    const tripStart = new Date(startDate);
                    const dayDiff = Math.floor((itemDate.getTime() - tripStart.getTime()) / (1000 * 60 * 60 * 24));
                    const dayNumber = dayDiff + 1;
                    const dayKey = `Day ${dayNumber}`;
                    
                    if (!itemsByDay[dayKey]) {
                      itemsByDay[dayKey] = [];
                    }
                    itemsByDay[dayKey].push(item);
                  });

                  // Get actual dates for each day
                  const getDayDate = (dayNumber: number) => {
                    const date = new Date(startDate);
                    date.setDate(date.getDate() + dayNumber - 1);
                    return date.toLocaleDateString('en-US', {
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric'
                    });
                  };

                  return Object.keys(itemsByDay)
                    .sort((a, b) => {
                      const dayA = parseInt(a.replace('Day ', ''));
                      const dayB = parseInt(b.replace('Day ', ''));
                      return dayA - dayB;
                    })
                    .map(day => {
                      const dayNumber = parseInt(day.replace('Day ', ''));
                      const dayItems = itemsByDay[day].sort((a, b) => {
                        // Custom sort to place transportations between their connected activities
                        const getSortTime = (item: ItineraryItem): number => {
                          if (item.itemType === 'activity') {
                            return new Date(item.start_time).getTime();
                          } else {
                            // Transportation should appear after fromActivity but before toActivity
                            // Look up activities using IDs
                            const fromActivity = item.fromActivityId ? activityMap.get(item.fromActivityId) : null;
                            const toActivity = item.toActivityId ? activityMap.get(item.toActivityId) : null;
                            
                            if (fromActivity?.start_time) {
                              // Place after fromActivity: use its time + 1 second
                              return new Date(fromActivity.start_time).getTime() + 1000;
                            } else if (toActivity?.start_time) {
                              // If no fromActivity, place before toActivity: use its time - 1 second
                              return new Date(toActivity.start_time).getTime() - 1000;
                            } else {
                              return new Date(item.createdAt).getTime();
                            }
                          }
                        };
                        
                        return getSortTime(a) - getSortTime(b);
                      });

                      return (
                        <View key={day} style={styles.daySection}>
                          <View style={styles.dayHeader}>
                            <Text style={styles.dayTitle}>{day} - {getDayDate(dayNumber)}</Text>
                          </View>
                          
                          {dayItems.map((item, index) => {
                            if (item.itemType === 'activity') {
                              // Format time: HH:MM from ISO datetime
                              const activityTime = new Date(item.start_time);
                              const hours = activityTime.getHours();
                              const minutes = activityTime.getMinutes();
                              const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                              
                              return (
                                <View key={`activity-${item.activityId || item.id}`} style={styles.activityCard}>
                                  <View style={styles.activityTimeContainer}>
                                    <Text style={styles.activityTime}>
                                      {timeString}
                                    </Text>
                                  </View>
                                
                                  <View style={styles.activityDetails}>
                                    <Text style={styles.activityName}>{item.name}</Text>
                                    
                                    {item.location && (
                                      <View style={styles.activityLocation}>
                                        <Ionicons name="location-outline" size={14} color="#999" />
                                        <Text style={styles.activityLocationText}>
                                          {item.location}
                                        </Text>
                                      </View>
                                    )}
                                  </View>
                                </View>
                              );
                            } else {
                              // Transportation item
                              // Look up connected activities
                              const fromActivity = item.fromActivityId ? activityMap.get(item.fromActivityId) : null;
                              const toActivity = item.toActivityId ? activityMap.get(item.toActivityId) : null;
                              const fromName = fromActivity?.name || 'Start';
                              const toName = toActivity?.name || 'End';
                              
                              return (
                                <View key={`trans-${item.transId}`} style={styles.transportationCard}>
                                  <View style={styles.transportationIconContainer}>
                                    <Ionicons name="car-outline" size={16} color="#F4C430" />
                                  </View>
                                  
                                  <View style={styles.transportationDetails}>
                                    <Text style={styles.transportationMethod}>
                                      {item.method} transportation
                                    </Text>
                                    <Text style={styles.transportationRoute}>
                                      {fromName} → {toName}
                                    </Text>
                                    {item.distance && (
                                      <Text style={styles.transportationInfo}>
                                        Distance: {item.distance} km
                                      </Text>
                                    )}
                                    {item.cost && (
                                      <Text style={styles.transportationInfo}>
                                        Cost: {item.cost.toLocaleString()} VND
                                      </Text>
                                    )}
                                  </View>
                                </View>
                              );
                            }
                          })}
                        </View>
                      );
                    });
                })()}
              </View>
            )}

            {/* Add Activity Button */}
            <TouchableOpacity 
              style={styles.addActivityButton}
              onPress={() => router.push({
                pathname: '/tripDetails',
                params: {
                  tripId,
                  tripName,
                  startDate: startDate.toISOString(),
                  endDate: endDate.toISOString()
                }
              })}
            >
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={styles.addActivityButtonText}>Add Activity</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Members Tab */}
        {activeTab === 'members' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Current Members</Text>
            
            {!tripDetails ? (
              <Text style={styles.loadingText}>Loading members...</Text>
            ) : tripDetails.members && tripDetails.members.length > 0 ? (
              <View style={styles.membersContainer}>
                {(() => {
                  // Filter accepted members
                  const acceptedMembers = tripDetails.members.filter(
                    (member: any) => member.status === 'ACCEPTED'
                  );

                  if (acceptedMembers.length === 0) {
                    return (
                      <View style={styles.emptyStateContainer}>
                        <Ionicons name="people-outline" size={48} color="#CCC" />
                        <Text style={styles.emptyStateText}>No members yet</Text>
                      </View>
                    );
                  }

                  return acceptedMembers.map((member: any) => {
                    const username = member.user?.username || 'Unknown';
                    const email = member.user?.email || 'abc@gmail.com';
                    const role = member.role === 'CREATOR' ? 'Creator' : 'Member';
                    const isMemberOwner = member.role === 'CREATOR';
                    
                    return (
                      <View key={member.userId} style={styles.memberCard}>
                        <Image 
                          source={
                            member.user?.avatar_url 
                              ? { uri: member.user.avatar_url }
                              : require('../../assets/images/user/default_user_avatar.png')
                          }
                          style={styles.memberAvatar}
                        />
                        
                        <View style={styles.memberInfo}>
                          <Text style={styles.memberName}>{username}</Text>
                          <Text style={styles.memberEmail}>{email}</Text>
                        </View>

                        <View style={styles.memberRoleContainer}>
                          <Text style={[
                            styles.memberRole,
                            isMemberOwner && styles.memberRoleOwner
                          ]}>
                            {role}
                          </Text>
                        </View>

                        {!isMemberOwner && isOwner() && (
                          <TouchableOpacity 
                            style={styles.removeUserButton}
                            onPress={() => {
                              showAlert({
                                title: 'Remove Member',
                                message: `Are you sure you want to remove ${username} from this trip?`,
                                type: 'warning',
                                buttons: [
                                  { text: 'Cancel', style: 'cancel' },
                                  {
                                    text: 'Remove',
                                    style: 'destructive',
                                    onPress: () => {
                                      // TODO: Implement remove member API call
                                    }
                                  }
                                ]
                              });
                            }}
                          >
                            <Ionicons name="close-circle" size={20} color="#FF4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  });
                })()}
              </View>
            ) : (
              <View style={styles.emptyStateContainer}>
                <Ionicons name="people-outline" size={48} color="#CCC" />
                <Text style={styles.emptyStateText}>No members yet</Text>
              </View>
            )}

            {/* Invited Section */}
            {tripDetails && tripDetails.members && (() => {
              const invitedMembers = tripDetails.members.filter(
                (member: any) => member.status === 'PENDING'
              );

              if (invitedMembers.length === 0) return null;

              return (
                <View style={styles.invitedSection}>
                  <Text style={styles.sectionTitle}>Invited</Text>
                  <View style={styles.invitedContainer}>
                    {invitedMembers.map((member: any) => {
                      const email = member.user?.email || member.email || 'Unknown';
                      
                      return (
                        <View key={member.userId || email} style={styles.invitedCard}>
                          <Image 
                            source={
                              member.user?.avatar_url
                                ? { uri: member.user.avatar_url }
                                : require('../../assets/images/user/default_user_avatar.png')
                            }
                            style={styles.invitedAvatar}
                          />
                          <Text style={styles.invitedEmail}>{email}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })()}

            {/* Add New Members Section - Only for owner */}
            {isOwner() && (
              <View style={styles.addMembersSection}>
                <Text style={styles.sectionTitle}>Add New Members</Text>
                <View style={styles.inviteInputContainer}>
                  <TextInput
                    style={styles.inviteInput}
                    value={inviteEmail}
                    onChangeText={setInviteEmail}
                    placeholder="Search by name or email"
                    placeholderTextColor="#999"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <TouchableOpacity 
                    style={[styles.inviteButton, isInviting && styles.inviteButtonDisabled]} 
                    onPress={handleInviteMember}
                    disabled={isInviting}
                  >
                    <Text style={styles.inviteButtonText}>
                      {isInviting ? 'Sending...' : 'Invite'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Date Pickers */}
      {showStartDatePicker && (
        <DateTimePicker
          value={startDate}
          mode="date"
          display="default"
          onChange={onStartDateChange}
          minimumDate={new Date()}
        />
      )}

      {showEndDatePicker && (
        <DateTimePicker
          value={endDate}
          mode="date"
          display="default"
          onChange={onEndDateChange}
          minimumDate={startDate}
        />
      )}

      {/* Image Selection Modal */}
      <Modal
        visible={showImageModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Image</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowImageModal(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalContent}>
              <TouchableOpacity 
                style={styles.modalOption}
                onPress={openCamera}
              >
                <View style={styles.modalIconContainer}>
                  <Ionicons name="camera" size={24} color="#F4C430" />
                </View>
                <View style={styles.modalTextContainer}>
                  <Text style={styles.modalOptionTitle}>Camera</Text>
                  <Text style={styles.modalOptionSubtitle}>Take a new photo</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#666" />
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.modalOption}
                onPress={openImageLibrary}
              >
                <View style={styles.modalIconContainer}>
                  <Ionicons name="images" size={24} color="#F4C430" />
                </View>
                <View style={styles.modalTextContainer}>
                  <Text style={styles.modalOptionTitle}>Photo Library</Text>
                  <Text style={styles.modalOptionSubtitle}>Choose from gallery</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#666" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    shadowOffset: { width: 0, height: 2 },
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
  },
  bannerContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  bannerImage: {
    width: '100%',
    height: 130,
    borderRadius: 16,
    backgroundColor: '#E0E0E0',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoCardsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#F5F5F5',
  },
  infoCard: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
  },
  infoCardLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  infoCardValue: {
    fontSize: 14,
    fontWeight: '400',
    color: '#333',
    textAlign: 'left',
  },
  statusCard: {
    flex: 1,
    backgroundColor: 'transparent',
    padding: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  statusBadge: {
    backgroundColor: '#E8E8E8',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 100,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#F4C430',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#999',
  },
  tabTextActive: {
    color: '#F4C430',
    fontWeight: '600',
  },
  tabContent: {
    padding: 20,
    paddingBottom: 100,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    paddingBottom: 16, 
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFF9E6',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#F4C430',
  },
  editActionsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F4C430',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  creatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  creatorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0E0E0',
    marginRight: 12,
  },
  creatorInfo: {
    flex: 1,
  },
  creatorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  creatorEmail: {
    fontSize: 14,
    color: '#666',
  },
  form: {
    gap: 8,
  },
  inputContainer: {
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  displayValue: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  displayText: {
    fontSize: 16,
    color: '#333',
  },
  dateInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateText: {
    fontSize: 16,
    color: '#333',
  },
  actionButtonsContainer: {
    marginTop: 32,
    gap: 12,
  },
  cancelTripButton: {
    backgroundColor: '#F4C430',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cancelTripButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  resumeTripButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resumeTripButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  removeTripButton: {
    backgroundColor: '#FF4444',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  removeTripButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  placeholderText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginTop: 40,
  },
  loadingText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginTop: 20,
  },
  emptyStateContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#CCC',
    marginTop: 8,
  },
  activitiesContainer: {
    gap: 0,
  },
  daySection: {
    marginBottom: 0,
  },
  dayHeader: {
    backgroundColor: '#F4C430',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 4,
  },
  dayTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  activityCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  activityTimeContainer: {
    alignItems: 'center',
    marginRight: 16,
    minWidth: 60,
  },
  activityTime: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  activityDetails: {
    flex: 1,
  },
  activityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  activityLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activityLocationText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  // Transportation Styles
  transportationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF9E6',
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
    marginHorizontal: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#F4C430',
  },
  transportationIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transportationDetails: {
    flex: 1,
  },
  transportationMethod: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    textTransform: 'capitalize',
  },
  transportationRoute: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  transportationInfo: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  addActivityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4C430',
    borderRadius: 30,
    paddingVertical: 16,
    marginTop: 24,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  addActivityButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Members Tab Styles
  membersContainer: {
    gap: 12,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  memberAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0E0E0',
    marginRight: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  memberEmail: {
    fontSize: 14,
    color: '#666',
  },
  memberRoleContainer: {
    marginRight: 12,
  },
  memberRole: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  memberRoleOwner: {
    backgroundColor: '#FFF9E6',
    color: '#F4C430',
  },
  removeUserButton: {
    padding: 8,
  },
  invitedSection: {
    marginTop: 32,
  },
  invitedContainer: {
    marginTop: 16,
    gap: 12,
  },
  invitedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  invitedAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E0E0E0',
    marginRight: 12,
  },
  invitedEmail: {
    fontSize: 14,
    color: '#666',
  },
  addMembersSection: {
    marginTop: 20,
  },
  searchMemberButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 12,
  },
  searchMemberPlaceholder: {
    fontSize: 14,
    color: '#999',
  },
  inviteInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  inviteInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  inviteButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  inviteButtonDisabled: {
    opacity: 0.5,
  },
  inviteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    margin: 20,
    maxWidth: 340,
    width: '90%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 25,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FAFBFC',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  modalIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#F4C430',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  modalTextContainer: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  modalOptionSubtitle: {
    fontSize: 14,
    color: '#666',
  },
});