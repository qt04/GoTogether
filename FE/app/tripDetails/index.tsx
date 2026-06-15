import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { useAlert } from '../../components/CustomAlertContext';
import { ActivityService, CreateActivityRequest } from '../../services/activityService';
import { TripService } from '../../services/tripService';
import { TransportationService } from '../../services/transportationService';
import { Transportation } from '../../types/transportation.type';

interface Activity {
  id?: string;
  activityId?: string; // BE returns activityId
  name: string;
  location: string;
  cost: number;
  currency: string;
  startTime: string;
  endTime: string;
  enrolledMembers: string[];
  day: number;
  created_by?: string;
  isLocked?: boolean;
  lockedAt?: string;
  participants?: Array<{ userId: string; joinedAt: string }>;
}

interface TripDay {
  day: number;
  date: string;
  activities: Activity[];
  transports: { [key: string]: any }; // Store transport data between activities
}

export default function TripDetailsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  
  // Get current user from Redux store
  const currentUser = useSelector((state: RootState) => state.user.user);
  
  // Parse trip data from params
  const tripId = (params.tripId as string || '').trim();
  const tripName = params.tripName as string || 'Batch Trip';
  const startDate = params.startDate ? new Date(params.startDate as string) : new Date();
  const endDate = params.endDate ? new Date(params.endDate as string) : new Date();
  
  // State for trip details from API
  const [tripDetails, setTripDetails] = useState<any>(null);
  
  // State for trip dates (can be extended when user adds activities)
  const [currentStartDate, setCurrentStartDate] = useState(startDate);
  const [currentEndDate, setCurrentEndDate] = useState(endDate);

  const {showAlert} = useAlert();
  
  // Calculate trip days based on current dates (can be extended)
  const calculateTripDays = (): TripDay[] => {
    const days: TripDay[] = [];
    const timeDiff = currentEndDate.getTime() - currentStartDate.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
    
    for (let i = 0; i < daysDiff; i++) {
      const currentDate = new Date(currentStartDate);
      currentDate.setDate(currentStartDate.getDate() + i);
      days.push({
        day: i + 1,
        date: currentDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
        activities: [],
        transports: {}
      });
    }
    return days;
  };
  
  // Function to extend trip if needed and update in database
  const extendTripIfNeeded = async (newActivityDate: Date) => {
    if (newActivityDate.getTime() > currentEndDate.getTime()) {
      try {
        // Update trip end date in database
        await TripService.updateTrip(tripId, {
          end_date: newActivityDate.toISOString()
        });
        
        // Update local state
        setCurrentEndDate(newActivityDate);
        
        // Show notification about trip extension
        const formattedDate = newActivityDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short', 
          day: 'numeric'
        });
        
        // showAlert({
        //   title: 'Trip Extended',
        //   message: `Trip end date has been automatically extended to ${formattedDate} to accommodate your new activity.`,
        //   type: 'info',
        //   buttons: [{ text: 'OK' }]
        // });
        
        return true;
      } catch (error: any) {
        console.warn('Failed to extend trip end date (non-blocking):', error.message);
        // Still update local state even if API fails
        setCurrentEndDate(newActivityDate);
        
        // Only show alert if it's not an auth error
        if (!error.message?.includes('Unauthorized')) {
          showAlert({
            title: 'Trip Extended Locally',
            message: 'Trip end date has been extended locally, but failed to save to server. Please check your connection.',
            type: 'warning',
            buttons: [{ text: 'OK' }]
          });
        }
        
        return true;
      }
    }
    return false;
  };

  const [tripDays, setTripDays] = useState<TripDay[]>(calculateTripDays());
  
  // Recalculate trip days when dates change
  useEffect(() => {
    const newTripDays = calculateTripDays();
    setTripDays(prevDays => {
      // Preserve existing activities when extending
      if (prevDays.length === 0) {
        return newTripDays; // First time initialization
      }
      
      const updatedDays = newTripDays.map(newDay => {
        const existingDay = prevDays.find(day => day.day === newDay.day);
        return existingDay ? { ...newDay, activities: existingDay.activities, transports: existingDay.transports } : newDay;
      });
      return updatedDays;
    });
  }, [currentStartDate, currentEndDate]);
  const [selectedDay, setSelectedDay] = useState(1);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [timeType, setTimeType] = useState<'start' | 'end'>('start');
  const [showMembersDropdown, setShowMembersDropdown] = useState(false);
  const [showTransportModal, setShowTransportModal] = useState(false);
  const [showTransportMembersDropdown, setShowTransportMembersDropdown] = useState(false);
  const [currentTransportKey, setCurrentTransportKey] = useState<string>('');
  const [editingActivity, setEditingActivity] = useState<{dayIndex: number, activityIndex: number} | null>(null);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingActivity, setIsSavingActivity] = useState(false);
  const [isCreatingTransportation, setIsCreatingTransportation] = useState(false);
  
  // NEW: State for transportations
  const [transportations, setTransportations] = useState<Transportation[]>([]);
  const [isLoadingTransportations, setIsLoadingTransportations] = useState(false);
  const [isFinishingTrip, setIsFinishingTrip] = useState(false);

  // State for trip members from API
  const [tripMembers, setTripMembers] = useState<string[]>([]);
  const [tripMembersMap, setTripMembersMap] = useState<Map<string, string>>(new Map()); // username -> userId

  // User list for enrolled members - fallback if API fails
  const fallbackUserList = [
    'Username1',
    'Username2', 
    'Username3',
    'John Doe',
    'Jane Smith',
    'Username4',
    'Username5',
    'Username6',
    'John Doe2',
    'Jane Smith3'
  ];

  // Use trip members if available, otherwise fallback
  const userList = tripMembers.length > 0 ? tripMembers : fallbackUserList;

  // Activity form state
  const [activityForm, setActivityForm] = useState({
    name: '',
    location: '',
    cost: '',
    currency: 'VND',
    startTime: '',
    endTime: '',
    enrolledMembers: [] as string[] // Empty by default, user must select
  });

  // Transport form state
  const [transportForm, setTransportForm] = useState<{
    transId?: string;
    method: string;
    distance: string;
    cost: string;
    fromActivityId?: string;
    toActivityId?: string;
    enrolledMembers: string[];
  }>({
    method: '',
    distance: '',
    cost: '',
    enrolledMembers: []
  });

  // Load trip details and activities when component mounts
  useEffect(() => {
    const loadTripData = async () => {
      if (!tripId) {
        setIsLoading(false);
        return;
      }
      
      setIsLoading(true);
      
      try {
        // Load trip details to get members and creator info
        const tripResponse = await TripService.getTripDetails(tripId);
        if (tripResponse.data) {
          // Store trip details for later use
          setTripDetails(tripResponse.data);
          
          if (tripResponse.data.members) {
            // Extract member names from members array
            // Each member is a TripMember object with user property
            const memberNames = tripResponse.data.members.map((member: any) => {
              // Access user.username from the nested structure
              return member.user?.username || member.user?.email || 'Unknown User';
            });
            setTripMembers(memberNames);
            
            // Create map of username -> userId for enrollment
            const membersMap = new Map<string, string>();
            tripResponse.data.members.forEach((member: any) => {
              const username = member.user?.username || member.user?.email || 'Unknown User';
              const userId = member.user?.userId || member.userId;
              if (username && userId) {
                membersMap.set(username, userId);
              }
            });
            setTripMembersMap(membersMap);
          }
        }
      } catch (error: any) {
        // If trip details fail, keep using fallback userList
      }
      
      try {
        // Load activities
        const response = await ActivityService.getActivitiesByTrip(tripId);
        
        if (response.data && response.data.length > 0) {
          // First pass: determine the actual trip start and end dates from activities
          let actualStartDate = new Date(currentStartDate);
          let actualEndDate = new Date(currentEndDate);
          

          
          response.data.forEach(activity => {
            // Backend returns UTC string, need to convert to local date
            const activityDateTime = new Date(activity.start_time);
            const localDateStr = `${activityDateTime.getFullYear()}-${String(activityDateTime.getMonth() + 1).padStart(2, '0')}-${String(activityDateTime.getDate()).padStart(2, '0')}`;
            const activityDateOnly = new Date(localDateStr + 'T00:00:00.000Z');
            
            if (activityDateOnly.getTime() > actualEndDate.getTime()) {
              actualEndDate = activityDateOnly;
            }
            // Also check if any activity is before start date (edge case)
            if (activityDateOnly.getTime() < actualStartDate.getTime()) {
              actualStartDate = activityDateOnly;
            }
          });
          

          
          // Update the current dates to reflect actual trip span
          setCurrentStartDate(actualStartDate);
          setCurrentEndDate(actualEndDate);
          
          // Second pass: group activities by day using correct dates
          const activitiesByDay: { [key: number]: Activity[] } = {};
          
          response.data.forEach(activity => {
            // Calculate which day this activity belongs to based on start_time
            // Backend returns UTC string, need to convert to local date
            const activityDateTime = new Date(activity.start_time);
            const activityDateStr = `${activityDateTime.getFullYear()}-${String(activityDateTime.getMonth() + 1).padStart(2, '0')}-${String(activityDateTime.getDate()).padStart(2, '0')}`;
            const tripStartDateStr = actualStartDate.toISOString().split('T')[0]; // YYYY-MM-DD
            
            
            // Calculate day number (1-based)
            const activityDateObj = new Date(activityDateStr + 'T00:00:00.000Z');
            const tripStartDateObj = new Date(tripStartDateStr + 'T00:00:00.000Z');
            const timeDiff = activityDateObj.getTime() - tripStartDateObj.getTime();
            const dayNumber = Math.floor(timeDiff / (1000 * 3600 * 24)) + 1;
            

            
            // Use calculated day number
            const day = Math.max(1, dayNumber);
            
            // Extract time from datetime strings
            // Parse as local time to handle timezone correctly
            // If backend returns "2025-11-05T23:15:00.000Z", we need to convert to local time
            const startDate = new Date(activity.start_time);
            const endDate = new Date(activity.end_time);
            const startTimeStr = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
            const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
            
            // Map participants to member names
            // Participants already have nested user object with username!
            const enrolledMemberNames = activity.participants
              ? activity.participants
                  .map((participant: any) => {
                    // participant.user already has the user info!
                    return participant.user?.username || participant.user?.email || null;
                  })
                  .filter((name: string | null): name is string => name !== null)
              : [];
            
            const localActivity: Activity = {
              id: (activity as any).activityId || activity.id, // Try activityId first, fallback to id
              name: activity.name,
              location: activity.location || '',
              cost: activity.cost || 0,
              currency: activity.currency || 'VND',
              // Use the time exactly as stored in DB
              startTime: startTimeStr,
              endTime: endTimeStr,
              enrolledMembers: enrolledMemberNames,
              day: day,
              // Keep participants, isLocked, created_by from API response
              participants: activity.participants,
              isLocked: activity.isLocked,
              created_by: activity.created_by
            };
            
            if (!activitiesByDay[day]) {
              activitiesByDay[day] = [];
            }
            activitiesByDay[day].push(localActivity);
          });
          
          // Force recalculate tripDays with correct dates and activities
          const calculateDaysFromDates = (startDate: Date, endDate: Date): TripDay[] => {
            const days: TripDay[] = [];
            const timeDiff = endDate.getTime() - startDate.getTime();
            const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
            
            for (let i = 0; i < daysDiff; i++) {
              const currentDate = new Date(startDate);
              currentDate.setDate(startDate.getDate() + i);
              days.push({
                day: i + 1,
                date: currentDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
                activities: [],
                transports: {}
              });
            }
            return days;
          };
          
          const recalculatedDays = calculateDaysFromDates(actualStartDate, actualEndDate);
          
          // Helper function to sort activities by start time
          const sortActivitiesByTime = (activities: Activity[]): Activity[] => {
            return [...activities].sort((a, b) => {
              const timeToMinutes = (time: string): number => {
                const [hours, minutes] = time.split(':').map(Number);
                return hours * 60 + minutes;
              };
              return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
            });
          };
          
          setTripDays(recalculatedDays.map(day => ({
            ...day,
            activities: sortActivitiesByTime(activitiesByDay[day.day] || [])
          })));
          
          // console.log('Trip days recalculated:', {
          //   actualStartDate: actualStartDate.toISOString().split('T')[0],
          //   actualEndDate: actualEndDate.toISOString().split('T')[0],
          //   totalDays: recalculatedDays.length,
          //   activitiesByDay: Object.keys(activitiesByDay)
          // });
        }
      } catch (error: any) {
        // Don't show alert for loading errors, just log them
      }
      
      // NEW: Load transportations for this trip
      try {
        setIsLoadingTransportations(true);
        const transportResponse = await TransportationService.getTransportationsByTrip(tripId);
        if (transportResponse) {
          setTransportations(transportResponse);

        }
      } catch (error: any) {
        console.error('Failed to load transportations:', error);
        // Silently fail, don't show alert
      } finally {
        setIsLoadingTransportations(false);
      }
      
      setIsLoading(false);
    };
    
    loadTripData();
  }, [tripId]);

  // NEW: Transportation handler functions
  const handleCreateTransportation = async (data: {
    method: string;              // Required: car, bus, train, flight, etc.
    distance?: number;           // Optional: distance in km
    cost?: number;              // Optional: cost
    fromActivityId?: string;    // Optional: starting activity
    toActivityId?: string;      // Optional: destination activity
    enrolledUserIds?: string[];  // Optional: Array of user IDs to enroll
  }) => {
    if (isCreatingTransportation) return; // Prevent multiple clicks
    
    setIsCreatingTransportation(true);
    try {
      const newTransport = await TransportationService.createTransportation({
        tripId,
        ...data
      });
      
      setTransportations(prev => [...prev, newTransport]);
      
      showAlert({
        title: 'Success',
        message: 'Transportation added successfully',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
      
      return newTransport;
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to create transportation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      throw error;
    } finally {
      setIsCreatingTransportation(false);
    }
  };

  const handleUpdateTransportation = async (id: string, data: {
    method?: string;
    distance?: number;
    cost?: number;
    fromActivityId?: string;
    toActivityId?: string;
  }) => {
    try {
      const updated = await TransportationService.updateTransportation(id, data);
      
      setTransportations(prev => 
        prev.map(t => t.transId === id ? updated : t)  // Fixed: transId instead of transportationId
      );
      
      showAlert({
        title: 'Success',
        message: 'Transportation updated successfully',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to update transportation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleDeleteTransportation = async (id: string) => {
    showAlert({
      title: 'Delete Transportation',
      message: 'Are you sure you want to delete this transportation?',
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await TransportationService.deleteTransportation(id);
              setTransportations(prev => prev.filter(t => t.transId !== id));  // Fixed: transId
              
              showAlert({
                title: 'Success',
                message: 'Transportation deleted successfully',
                type: 'success',
                buttons: [{ text: 'OK' }]
              });
            } catch (error: any) {
              showAlert({
                title: 'Error',
                message: error.message || 'Failed to delete transportation',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            }
          }
        }
      ]
    });
  };

  const handleJoinTransportation = async (id: string) => {
    try {
      await TransportationService.joinTransportation(id);
      // Reload transportations to get updated participants list
      const transportResponse = await TransportationService.getTransportationsByTrip(tripId);
      setTransportations(transportResponse);
      
      showAlert({
        title: 'Success',
        message: 'You joined the transportation',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to join transportation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleLeaveTransportation = async (id: string) => {
    try {
      await TransportationService.leaveTransportation(id);
      // Reload transportations to get updated participants list
      const transportResponse = await TransportationService.getTransportationsByTrip(tripId);
      setTransportations(transportResponse);
      
      showAlert({
        title: 'Success',
        message: 'You left the transportation',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to leave transportation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleLockTransportation = async (id: string) => {
    try {
      const updated = await TransportationService.lockTransportation(id);
      setTransportations(prev => 
        prev.map(t => t.transId === id ? updated : t)  // Fixed: transId
      );
      
      showAlert({
        title: 'Success',
        message: 'Transportation locked successfully',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to lock transportation',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  // Helper: Get transportations for a specific day (by fromActivity or toActivity)
  const getTransportationsForDay = (dayNumber: number) => {
    const currentDay = tripDays.find(d => d.day === dayNumber);
    if (!currentDay) return [];
    
    const activityIds = currentDay.activities.map(a => a.id);
    return transportations.filter(t => 
      (t.fromActivityId && activityIds.includes(t.fromActivityId)) ||
      (t.toActivityId && activityIds.includes(t.toActivityId))
    );
  };

  // Helper: Check if user is transportation creator
  const isTransportationCreator = (transport: Transportation) => {
    return transport.createdBy === currentUser?.userId;  // Fixed: createdBy
  };

  // Helper: Check if user is in transportation participants
  const isInTransportation = (transport: Transportation) => {
    return transport.participants?.some(p => p.userId === currentUser?.userId);
  };

  // Activity join/leave/lock handlers
  const handleJoinActivity = async (activityId: string) => {
    try {
      await ActivityService.joinActivity(activityId);
      
      // Reload activities to get updated participants
      const response = await ActivityService.getActivitiesByTrip(tripId);
      const activitiesData = response.data || [];
      
      // Track the updated enrolled members for this activity
      let updatedEnrolledMembers: string[] = ['All Members'];
      
      // Update tripDays with new activities
      setTripDays(prevDays => 
        prevDays.map(day => ({
          ...day,
          activities: day.activities.map(activity => {
            const updated = activitiesData.find(a => 
              (a.activityId || a.id) === (activity.activityId || activity.id)
            );
            if (updated) {
              // Map participants to member names
              // Participants already have nested user object with username!
              const enrolledMemberNames = updated.participants
                ? updated.participants
                    .map((participant: any) => {
                      // participant.user already has the user info!
                      return participant.user?.username || participant.user?.email || null;
                    })
                    .filter((name: string | null): name is string => name !== null)
                : [];
              
              // If this is the activity we just joined, update the form too
              if ((updated.activityId || updated.id) === activityId) {
                updatedEnrolledMembers = enrolledMemberNames;
                // console.log('After JOIN - Mapped member names:', enrolledMemberNames);
                // console.log('After JOIN - Updated enrolled members:', updatedEnrolledMembers);
                // console.log('After JOIN - Participants from API:', updated.participants);
              }
              
              return { 
                ...activity, 
                ...updated, 
                enrolledMembers: enrolledMemberNames,
                participants: updated.participants,
                isLocked: updated.isLocked,
                created_by: updated.created_by
              };
            }
            return activity;
          })
        }))
      );
      
      // Update the form with new enrolled members
      setActivityForm(prev => ({
        ...prev,
        enrolledMembers: updatedEnrolledMembers
      }));

      showAlert({
        title: 'Success',
        message: 'You joined the activity',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      // Don't show alert for auth errors - let apiClient handle redirect
      if (error.message?.includes('Unauthorized')) {
        return;
      }
      
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to join activity',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleLeaveActivity = async (activityId: string) => {
    try {
      await ActivityService.leaveActivity(activityId);
      
      // Reload activities
      const response = await ActivityService.getActivitiesByTrip(tripId);
      const activitiesData = response.data || [];
      
      // Track the updated enrolled members for this activity
      let updatedEnrolledMembers: string[] = ['All Members'];
      
      setTripDays(prevDays => 
        prevDays.map(day => ({
          ...day,
          activities: day.activities.map(activity => {
            const updated = activitiesData.find(a => 
              (a.activityId || a.id) === (activity.activityId || activity.id)
            );
            if (updated) {
              // Map participants to member names
              // Participants already have nested user object with username!
              const enrolledMemberNames = updated.participants
                ? updated.participants
                    .map((participant: any) => {
                      // participant.user already has the user info!
                      return participant.user?.username || participant.user?.email || null;
                    })
                    .filter((name: string | null): name is string => name !== null)
                : [];
              
              // If this is the activity we just left, update the form too
              if ((updated.activityId || updated.id) === activityId) {
                updatedEnrolledMembers = enrolledMemberNames;
                // console.log('After LEAVE - Mapped member names:', enrolledMemberNames);
                // console.log('After LEAVE - Updated enrolled members:', updatedEnrolledMembers);
                // console.log('After LEAVE - Participants from API:', updated.participants);
              }
              
              return { 
                ...activity, 
                ...updated, 
                enrolledMembers: enrolledMemberNames,
                participants: updated.participants,
                isLocked: updated.isLocked,
                created_by: updated.created_by
              };
            }
            return activity;
          })
        }))
      );
      
      // Update the form with new enrolled members
      setActivityForm(prev => ({
        ...prev,
        enrolledMembers: updatedEnrolledMembers
      }));

      showAlert({
        title: 'Success',
        message: 'You left the activity',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to leave activity',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleLockActivity = async (activityId: string) => {
    try {
      const response = await ActivityService.lockActivity(activityId);
      const updatedActivity = response.data;
      
      // Map participants to member names
      const enrolledMemberNames = updatedActivity.participants
        ? updatedActivity.participants
            .map((participant: any) => {
              return participant.user?.username || participant.user?.email || null;
            })
            .filter((name: string | null): name is string => name !== null)
        : [];
      
      // Update local state
      setTripDays(prevDays => 
        prevDays.map(day => ({
          ...day,
          activities: day.activities.map(activity => {
            if ((activity.activityId || activity.id) === activityId) {
              return { 
                ...activity, 
                ...updatedActivity, 
                enrolledMembers: enrolledMemberNames
              };
            }
            return activity;
          })
        }))
      );

      showAlert({
        title: 'Success',
        message: 'Activity locked successfully',
        type: 'success',
        buttons: [{ text: 'OK' }]
      });
    } catch (error: any) {
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to lock activity',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    }
  };

  const handleGoBack = () => {
    // Use replace instead of back to avoid navigation stack issues
    router.replace('/(tabs)/trips');
  };

  const handleFinishTrip = () => {
    showAlert({
      title: 'Finish Trip',
      message: 'Are you sure you want to finish this trip?',
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Finish', 
          style: 'default', 
          onPress: async () => {
            if (isFinishingTrip) return;
            setIsFinishingTrip(true);
            try {
              // Call end trip API
              await TripService.endTrip(tripId);
              
              // Navigate directly to statistics page
              router.replace({
                pathname: '/tripStatistics',
                params: {
                  tripId: tripId,
                }
              });
            } catch (error: any) {
              showAlert({
                title: 'Error',
                message: error.message || 'Failed to finish trip',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            } finally {
              setIsFinishingTrip(false);
            }
          }
        }
      ]
    });
  };

  const handleAddDay = () => {
    const newDayNumber = tripDays.length + 1;
    const newDate = new Date(startDate);
    newDate.setDate(startDate.getDate() + tripDays.length);

    const newDay: TripDay = {
      day: newDayNumber,
      date: newDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
      activities: [],
      transports: {}
    };
    
    setTripDays(prevDays => [...prevDays, newDay]);
    setSelectedDay(newDayNumber);
  };

  const handleAddActivity = () => {
    setShowActivityModal(true);
    };

  const handleCloseActivityModal = () => {
    setShowActivityModal(false);
    setEditingActivity(null);
    // Reset form to empty values
    setActivityForm({
      name: '',
      location: '',
      cost: '',
      currency: 'VND',
      startTime: '',
      endTime: '',
      enrolledMembers: [] as string[] // Empty by default, user must select
    });
  };

  const handleTripInfo = () => {
    setShowOptionsMenu(false);
    router.push({
      pathname: '/tripInfo',
      params: {
        tripId,
        tripName,
        location: tripDetails?.location || '',
        startDate: currentStartDate.toISOString(),
        endDate: currentEndDate.toISOString()
      }
    });
  };

  const handleSaveAndExit = () => {
    setShowOptionsMenu(false);
    showAlert({
      title: 'Save and Exit',
      message: 'Trip saved successfully!',
      type: 'success',
      buttons: [{ 
        text: 'OK', 
        onPress: () => {
          router.replace('/(tabs)/trips');
        }
      }]
    });
  };

  const handleDeleteTrip = () => {
    setShowOptionsMenu(false);
    
    // Check if user has permission to delete (only creator can delete)
    if (!currentUser || !tripDetails) {
      showAlert({
        title: 'Error',
        message: 'Unable to verify permissions. Please try again.',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Safe check for user ID - handle different possible field names
    const currentUserId = currentUser.userId?.toString() || currentUser.id?.toString() || '';
    const createdBy = tripDetails.created_by?.toString() || '';
    const creatorId = tripDetails.creator?.userId?.toString() || tripDetails.creator?.id?.toString() || '';

    // Check if current user is the creator with safe comparison
    const isCreator = currentUserId && (
      currentUserId === createdBy || 
      currentUserId === creatorId
    );

    if (!isCreator) {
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
            try {
              // Call delete API
              await TripService.deleteTrip(tripId);
              
              // Show success message after deletion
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
              // Handle delete error
              const errorMessage = error.response?.data?.message || 
                                 error.message || 
                                 'Failed to delete trip. Please try again.';
              
              showAlert({
                title: 'Delete Failed',
                message: errorMessage,
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            }
          }
        }
      ]
    });
  };

  const handleDeleteActivity = async () => {
    if (!editingActivity) return;
    
    const selectedDayData = tripDays.find(day => day.day === selectedDay);
    const activityToDelete = selectedDayData?.activities[editingActivity.activityIndex];
    const activityId = activityToDelete?.activityId || activityToDelete?.id;
    
    if (!activityToDelete || !activityId) {
      showAlert({
        title: 'Error',
        message: 'Activity not found or missing ID',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    showAlert({
      title: 'Delete Activity',
      message: `Are you sure you want to delete "${activityToDelete.name}"?`,
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsSavingActivity(true);
            
            try {
              // Call delete API
              await ActivityService.deleteActivity(activityId);
              
              // Remove activity from local state and get updated days
              const updatedDays = tripDays.map(day =>
                day.day === selectedDay
                  ? {
                      ...day,
                      activities: day.activities.filter((_, index) => index !== editingActivity.activityIndex)
                    }
                  : day
              );
              
              setTripDays(updatedDays);
              
              // Check if we need to shrink trip end date
              // Find the last day that still has activities after deletion
              let lastDayWithActivities = 1;
              for (let i = updatedDays.length - 1; i >= 0; i--) {
                if (updatedDays[i].activities.length > 0) {
                  lastDayWithActivities = updatedDays[i].day;
                  break;
                }
              }
              
              // If the last day with activities is before current end date, shrink the trip
              const lastActivityDay = new Date(currentStartDate);
              lastActivityDay.setDate(currentStartDate.getDate() + (lastDayWithActivities - 1));
              
              if (lastActivityDay.getTime() < currentEndDate.getTime() && lastDayWithActivities < tripDays.length) {
                try {
                  // Update trip end date in database
                  await TripService.updateTrip(tripId, {
                    end_date: lastActivityDay.toISOString()
                  });
                  
                  // Update local state
                  setCurrentEndDate(lastActivityDay);
                  
                  const formattedDate = lastActivityDay.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                  });
                  
                  showAlert({
                    title: 'Activity Deleted',
                    message: `Activity deleted successfully! Trip end date has been automatically adjusted to ${formattedDate} to match your last activity.`,
                    type: 'success',
                    buttons: [{ text: 'OK' }]
                  });
                } catch (updateError) {
                  console.error('Failed to update trip end date:', updateError);
                  // Still update local state even if API fails
                  setCurrentEndDate(lastActivityDay);
                  
                  showAlert({
                    title: 'Activity Deleted',
                    message: 'Activity deleted successfully! Trip end date has been adjusted locally, but failed to save to server.',
                    type: 'warning',
                    buttons: [{ text: 'OK' }]
                  });
                }
              } else {
                showAlert({
                  title: 'Success',
                  message: 'Activity deleted successfully!',
                  type: 'success',
                  buttons: [{ text: 'OK' }]
                });
              }
              
              handleCloseActivityModal();
            } catch (error: any) {
              showAlert({
                title: 'Error',
                message: error.message || 'Failed to delete activity',
                type: 'error',
                buttons: [{ text: 'OK' }]
              });
            } finally {
              setIsSavingActivity(false);
            }
          }
        }
      ]
    });
  };

  // Helper function to check if two time ranges overlap
  const checkTimeOverlap = (start1: string, end1: string, start2: string, end2: string): boolean => {
    // Convert time strings (HH:MM) to minutes for easier comparison
    const timeToMinutes = (time: string): number => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };
    
    const start1Minutes = timeToMinutes(start1);
    const end1Minutes = timeToMinutes(end1);
    const start2Minutes = timeToMinutes(start2);
    const end2Minutes = timeToMinutes(end2);
    
    // Check if ranges overlap
    // Two ranges overlap if: start1 < end2 AND start2 < end1
    return start1Minutes < end2Minutes && start2Minutes < end1Minutes;
  };

  const handleSaveActivity = async () => {
    if (isSavingActivity) return; // Prevent multiple clicks
    
    if (!activityForm.name.trim()) {
      showAlert({
        title: 'Error',
        message: 'Please enter activity name',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Validate location - allow Vietnamese characters, letters, numbers, spaces, commas, and basic punctuation
    if (activityForm.location.trim()) {
      // Regex allows: Vietnamese characters, English letters, numbers, spaces, commas, periods, hyphens
      const validLocationPattern = /^[a-zA-ZÀ-ỹ0-9\s,.-]+$/;
      if (!validLocationPattern.test(activityForm.location)) {
        showAlert({
          title: 'Invalid Location',
          message: 'Location can only contain letters, numbers, spaces, commas, periods, and hyphens. Special characters are not allowed.',
          type: 'error',
          buttons: [{ text: 'OK' }]
        });
        return;
      }
    }

    // Validate tripId
    if (!tripId || tripId === '' || tripId === 'undefined' || tripId === 'null') {
      showAlert({
        title: 'Error',
        message: 'Trip ID is missing. Please go back and select a trip.',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });

      return;
    }

    // Validate time format
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(activityForm.startTime) || !timeRegex.test(activityForm.endTime)) {
      showAlert({
        title: 'Error',
        message: 'Please enter valid time format (HH:MM)',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Validate start time is before end time
    const timeToMinutes = (time: string): number => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };
    
    if (timeToMinutes(activityForm.startTime) >= timeToMinutes(activityForm.endTime)) {
      showAlert({
        title: 'Error',
        message: 'Start time must be before end time',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    // Check overlap with existing activities on the same day
    const existingActivities = tripDays.find(d => d.day === selectedDay)?.activities || [];
    const hasOverlap = existingActivities.some((activity, index) => {
      // Skip if editing this activity
      if (editingActivity && index === editingActivity.activityIndex) return false;
      
      return checkTimeOverlap(
        activityForm.startTime, 
        activityForm.endTime,
        activity.startTime,
        activity.endTime
      );
    });

    if (hasOverlap) {
      showAlert({
        title: 'Time Overlap',
        message: 'This activity overlaps with another activity on the same day. Please choose a different time.',
        type: 'warning',
        buttons: [{ text: 'OK' }]
      });
      return;
    }

    setIsSavingActivity(true);

    try {
      // Create proper datetime strings from time based on selected day
      // Use UTC date string to avoid timezone issues
      const startDateStr = currentStartDate.toISOString().split('T')[0]; // YYYY-MM-DD
      const targetDate = new Date(startDateStr + 'T00:00:00.000Z');
      
      // Add days to get the selected day (selectedDay is 1-based)
      targetDate.setUTCDate(targetDate.getUTCDate() + (selectedDay - 1));
      
      // Get the date string for the selected day
      const selectedDayDateStr = targetDate.toISOString().split('T')[0]; // YYYY-MM-DD
      
      // Simply combine date + time as user entered it
      // No timezone conversion - what user types is what gets stored
      const startDateTimeStr = `${selectedDayDateStr}T${activityForm.startTime}:00`;
      const endDateTimeStr = `${selectedDayDateStr}T${activityForm.endTime}:00`;
      

      
      // Check if selectedDay exceeds current trip duration
      // If so, extend trip BEFORE creating activity
      const currentTripDays = Math.ceil((currentEndDate.getTime() - currentStartDate.getTime()) / (1000 * 3600 * 24)) + 1;
      if (selectedDay > currentTripDays) {
        // Calculate the required end date for the selected day
        const requiredEndDate = new Date(currentStartDate);
        requiredEndDate.setDate(requiredEndDate.getDate() + (selectedDay - 1));
        await extendTripIfNeeded(requiredEndDate);
      }
      
      // Also check if we need to extend trip based on activity's actual end date
      const endDateTime = new Date(endDateTimeStr);
      await extendTripIfNeeded(endDateTime);

      // Map selected member names to user IDs for enrollment
      const enrolledUserIds = activityForm.enrolledMembers
        .map(memberName => tripMembersMap.get(memberName))
        .filter((userId): userId is string => userId !== undefined);
      
      const activityData = {
        tripId: tripId, // Changed from trip_id to match backend DTO
        name: activityForm.name,
        description: '', // Add description field to form if needed
        location: activityForm.location,
        start_time: startDateTimeStr, // Send as-is, no timezone conversion
        end_time: endDateTimeStr, // Send as-is, no timezone conversion
        cost: parseFloat(activityForm.cost) || 0,
        currency: activityForm.currency,
        enrolledUserIds: enrolledUserIds.length > 0 ? enrolledUserIds : undefined // Send undefined to auto-enroll all
      };



      // Final safety check before API call
      if (!activityData.tripId || activityData.tripId.trim() === '') {
        throw new Error('Trip ID is empty or invalid');
      }

      if (editingActivity) {
        // Edit existing activity using API
        const selectedDayData = tripDays.find(day => day.day === selectedDay);
        const activityToEdit = selectedDayData?.activities[editingActivity.activityIndex];
        
        if (!activityToEdit) {
          throw new Error('Activity to edit not found');
        }

        if (!activityToEdit.id) {
          throw new Error('Activity ID is missing or undefined');
        }

        // Prepare update data with same format as create
        const updateData = {
          tripId: tripId,
          name: activityForm.name,
          description: '', // Add description field to form if needed
          location: activityForm.location,
          start_time: startDateTimeStr, // Use string directly, no timezone conversion
          end_time: endDateTimeStr, // Use string directly, no timezone conversion
          cost: parseFloat(activityForm.cost) || 0,
          currency: activityForm.currency
        };
        
        // Check if we need to extend trip for edited activity too
        const endDateTime = new Date(endDateTimeStr);
        await extendTripIfNeeded(endDateTime);
        
        // Call update API
        const response = await ActivityService.updateActivity(activityToEdit.id, updateData);

        if (response.data) {
          // Extract time from datetime strings
          // Parse as local time to handle timezone correctly
          const startDate = new Date(response.data.start_time);
          const endDate = new Date(response.data.end_time);
          const startTimeStr = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
          const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
          
          // Map participants to member names
          const enrolledMemberNames = response.data.participants
            ? response.data.participants
                .map((participant: any) => {
                  return participant.user?.username || participant.user?.email || null;
                })
                .filter((name: string | null): name is string => name !== null)
            : [];
          
          const updatedActivity: Activity = {
            id: (response.data as any).activityId || response.data.id,
            name: response.data.name,
            location: response.data.location || '',
            cost: response.data.cost || 0,
            currency: response.data.currency || activityForm.currency,
            // Use the time exactly as stored in DB
            startTime: startTimeStr,
            endTime: endTimeStr,
            enrolledMembers: enrolledMemberNames,
            day: selectedDay,
            // Keep participants, isLocked, created_by from API response
            participants: response.data.participants,
            isLocked: response.data.isLocked,
            created_by: response.data.created_by
          };

          // Update local state with the updated activity from server response
          setTripDays(prevDays => 
            prevDays.map(day => {
              if (day.day === selectedDay) {
                // Update the activity
                const updatedActivities = day.activities.map((activity, index) => 
                  index === editingActivity.activityIndex ? updatedActivity : activity
                );
                
                // Sort activities by start time (HH:MM format)
                updatedActivities.sort((a, b) => {
                  const timeToMinutes = (time: string): number => {
                    const [hours, minutes] = time.split(':').map(Number);
                    return hours * 60 + minutes;
                  };
                  return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
                });
                
                return { ...day, activities: updatedActivities };
              }
              return day;
            })
          );

          showAlert({
            title: 'Success',
            message: 'Activity updated successfully!',
            type: 'success',
            buttons: [{ text: 'OK' }]
          });
        }
        
        setEditingActivity(null);
      } else {
        // Add new activity using API
        const response = await ActivityService.createActivity(activityData);

        // Update local state with the new activity from server response
        if (response.data) {
          // Extract time from datetime strings
          // Parse as local time to handle timezone correctly
          const startDate = new Date(response.data.start_time);
          const endDate = new Date(response.data.end_time);
          const startTimeStr = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
          const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
          
          // Map participants to member names (BE auto-enrolls all members)
          const enrolledMemberNames = response.data.participants
            ? response.data.participants
                .map((participant: any) => {
                  return participant.user?.username || participant.user?.email || null;
                })
                .filter((name: string | null): name is string => name !== null)
            : [];
          
          const newActivity: Activity = {
            id: (response.data as any).activityId || response.data.id,
            name: response.data.name,
            location: response.data.location || '',
            cost: response.data.cost || 0,
            currency: activityForm.currency,
            // Use the time exactly as stored in DB
            startTime: startTimeStr,
            endTime: endTimeStr,
            enrolledMembers: enrolledMemberNames,
            day: selectedDay,
            // Keep participants, isLocked, created_by from API response
            participants: response.data.participants,
            isLocked: response.data.isLocked,
            created_by: response.data.created_by
          };

          setTripDays(prevDays => 
            prevDays.map(day => {
              if (day.day === selectedDay) {
                // Add new activity and sort by start time
                const updatedActivities = [...day.activities, newActivity];
                
                // Sort activities by start time (HH:MM format)
                updatedActivities.sort((a, b) => {
                  const timeToMinutes = (time: string): number => {
                    const [hours, minutes] = time.split(':').map(Number);
                    return hours * 60 + minutes;
                  };
                  return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
                });
                
                return { ...day, activities: updatedActivities };
              }
              return day;
            })
          );

          showAlert({
            title: 'Success',
            message: 'Activity created successfully!',
            type: 'success',
            buttons: [{ text: 'OK' }]
          });
        }
      }

      // Reset form
      setActivityForm({
        name: '',
        location: '',
        cost: '',
        currency: 'VND',
        startTime: '',
        endTime: '',
        enrolledMembers: [] // Empty by default, user must select
      });

      handleCloseActivityModal();
      
    } catch (error: any) {
      // Don't show alert for auth errors - let apiClient handle redirect
      if (error.message?.includes('Unauthorized')) {
        console.log('Auth error - redirecting to login');
        return;
      }
      
      showAlert({
        title: 'Error',
        message: error.message || 'Failed to create activity',
        type: 'error',
        buttons: [{ text: 'OK' }]
      });
    } finally {
      setIsSavingActivity(false);
    }
  };

  const handleOpenTransportModal = () => {
    setShowTransportModal(true);
  };

  const handleSaveTransport = () => {
    // Here you can save transport data or handle it as needed
    setShowTransportModal(false);
  };

  // const handleTransportMemberSelect = (member: string) => {
  //   setTransportForm(prev => {
  //     const currentMembers = prev.members;
      
  //     if (currentMembers.includes(member)) {
  //       // Remove member if already selected
  //       return { ...prev, members: currentMembers.filter(m => m !== member) };
  //     } else {
  //       // Add member to selection
  //       return { ...prev, members: [...currentMembers, member] };
  //     }
  //   });
  // };

  // TODO: Implement members/join feature later
  // const getTransportDisplayText = () => {
  //   return 'All Members';
  // };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    if (selectedTime) {
      const timeString = selectedTime.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit'
      });
      
      if (timeType === 'start') {
        setActivityForm(prev => ({ ...prev, startTime: timeString }));
      } else {
        setActivityForm(prev => ({ ...prev, endTime: timeString }));
      }
    }
    setShowTimeModal(false);
  };

  const openTimePicker = (type: 'start' | 'end') => {
    setTimeType(type);
    setShowTimeModal(true);
  };

  const handleMemberSelect = (member: string) => {
    setActivityForm(prev => {
      let newMembers: string[];
      
      if (prev.enrolledMembers.includes(member)) {
        // Remove member if already selected
        newMembers = prev.enrolledMembers.filter(m => m !== member);
      } else {
        // Add member to selection
        newMembers = [...prev.enrolledMembers, member];
      }
      
      return { ...prev, enrolledMembers: newMembers };
    });
  };

  const getDisplayText = () => {
    // If editing an existing activity, get enrolled members from current activity state (live data)
    if (editingActivity) {
      const currentActivity = tripDays[editingActivity.dayIndex]?.activities[editingActivity.activityIndex];
      const enrolledMembers = currentActivity?.enrolledMembers || [];
      
      if (enrolledMembers.length === 0) {
        return 'No members';
      }
      if (enrolledMembers.length === 1) {
        return enrolledMembers[0];
      }
      return `${enrolledMembers.length} members`;
    }
    
    // For new activity, use form data
    if (activityForm.enrolledMembers.length === 0) {
      return 'Select Members';
    }
    if (activityForm.enrolledMembers.length === 1) {
      return activityForm.enrolledMembers[0];
    }
    return `${activityForm.enrolledMembers.length} members selected`;
  };

  const getCurrentDayData = () => {
    const foundDay = tripDays.find(day => day.day === selectedDay);
    if (foundDay) return foundDay;
    
    // Fallback if day not found - return a default day structure
    return {
      day: selectedDay,
      date: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
      activities: [],
      transports: {}
    };
  };

  const renderActivity = (activity: Activity) => (
    <View key={activity.id} style={styles.activityCard}>
      <View style={styles.activityLeft}>
        <View style={styles.activityCircle}>
          <Ionicons name="ellipse" size={12} color="#999" />
        </View>
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityName}>{activity.name}</Text>
        <View style={styles.activityMeta}>
          <Ionicons name="time-outline" size={14} color="#666" />
          <Text style={styles.activityMetaText}>{activity.startTime} - {activity.endTime}</Text>
        </View>
        <View style={styles.activityMeta}>
          <Ionicons name="people-outline" size={14} color="#666" />
          <Text style={styles.activityMetaText}>
            {activity.enrolledMembers && activity.enrolledMembers.length > 0
              ? activity.enrolledMembers.join(', ')
              : 'No members'
            }
          </Text>
        </View>
        <View style={styles.activityMeta}>
          <Ionicons name="location-outline" size={14} color="#666" />
          <Text style={styles.activityMetaText}>{activity.location}</Text>
        </View>
        <View style={styles.transportHint}>
          <Text style={styles.transportHintText}>Tap Here To Choose Your Transport Method</Text>
        </View>
      </View>
    </View>
  );

  const renderAddActivityButton = () => (
    <TouchableOpacity style={styles.addActivityButton} onPress={handleAddActivity}>
      <Ionicons name="add" size={50} color="#999" style={{ fontWeight: 'bold' }} />
      <Text style={styles.addActivityText}>Add New Activity</Text>
    </TouchableOpacity>
  );

  const currentDay = getCurrentDayData();

  // Don't render content if loading
  if (isLoading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
            <Ionicons name="chevron-back" size={24} color="#333" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Trip Details Plan</Text>
            <Text style={styles.headerSubtitle}>{tripName}</Text>
          </View>
          <TouchableOpacity 
            style={styles.menuButton}
            onPress={() => setShowOptionsMenu(true)}
          >
            <Ionicons name="ellipsis-vertical" size={24} color="#333" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F4C430" />
          <Text style={styles.loadingText}>Loading trip details...</Text>
          <Text style={styles.loadingSubtext}>Please wait while we fetch your trip information</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Trip Details Plan</Text>
          <Text style={styles.headerSubtitle}>{tripName}</Text>
        </View>
        <TouchableOpacity 
          style={styles.menuButton}
          onPress={() => setShowOptionsMenu(true)}
        >
          <Ionicons name="ellipsis-vertical" size={24} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Day Selector */}
      <View style={styles.daySelector}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daySelectorContent}>
          {tripDays.map((day) => (
            <TouchableOpacity
              key={day.day}
              style={[
                styles.dayButton,
                selectedDay === day.day && styles.dayButtonActive
              ]}
              onPress={() => setSelectedDay(day.day)}
            >
              <View style={styles.dayButtonContent}>
                <Text style={[
                  styles.dayButtonText,
                  selectedDay === day.day && styles.dayButtonTextActive
                ]}>
                  Day {day.day < 10 ? `0${day.day}` : day.day}
                </Text>
                <Text style={[
                  styles.dayButtonDate,
                  selectedDay === day.day && styles.dayButtonDateActive
                ]}>
                  {day.date}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          
          {/* Add Day Button */}
          <TouchableOpacity style={styles.addDayButton} onPress={handleAddDay}>
            <View style={styles.addDayCircle}>
              <Ionicons name="add" size={25} color="#F4C430" style={styles.dayButtonIcon} />
            </View>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView 
        style={styles.content} 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentPadding}>
          <View style={styles.emptyState}>
            {/* Render all activities */}
            {currentDay.activities.map((activity, index) => (
              <React.Fragment key={activity.id}>
                <View style={styles.emptyRow}>
                  <View style={styles.circleContainer}>
                    {/* Dotted line above circle (for activities 2, 3, 4...) */}
                    {index > 0 && (
                      <View style={styles.dottedLineAbove} />
                    )}
                    <View style={styles.emptyCircle}>
                      <Text style={styles.emptyText}>{index + 1}</Text>
                    </View>
                    {/* Continuous dotted line from this circle to next */}
                    {index < currentDay.activities.length && (
                      <View key={`dotted-line-${index}`} style={styles.continuousDottedLine} />
                    )}
                  </View>
                  <View style={styles.emptyButtonContainer}>
                    <TouchableOpacity 
                      style={styles.activityDisplayButton}
                      onPress={() => {
                        // Set editing mode and populate form with existing data
                        setEditingActivity({ dayIndex: selectedDay - 1, activityIndex: index });
                        setActivityForm({
                          name: activity.name,
                          location: activity.location,
                          cost: activity.cost.toString(),
                          currency: activity.currency,
                          startTime: activity.startTime,
                          endTime: activity.endTime,
                          enrolledMembers: activity.enrolledMembers
                        });
                        setShowActivityModal(true);
                      }}
                    >
                      <Text style={styles.activityDisplayName}>{activity.name}</Text>
                      <View style={styles.activityDisplayRow}>
                        <Ionicons name="time-outline" size={14} color="#666" />
                        <Text style={styles.activityDisplayMeta}>
                          {activity.startTime} - {activity.endTime}
                        </Text>
                      </View>
                      <View style={styles.activityDisplayRow}>
                        <Ionicons name="people-outline" size={14} color="#666" />
                        <Text style={styles.activityDisplayMeta}>
                          {activity.enrolledMembers && activity.enrolledMembers.length > 0
                            ? activity.enrolledMembers.join(', ')
                            : 'No members'
                          }
                        </Text>
                      </View>
                      <View style={styles.activityDisplayRow}>
                        <Ionicons name="location-outline" size={14} color="#666" />
                        <Text style={styles.activityDisplayMeta}>{activity.location}</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
                
                {/* Transport method between activities */}
                {index < currentDay.activities.length - 1 && (
                  <View key={`transport-${index}-${index + 1}`} style={styles.emptyRow}>
                    <View style={styles.circleContainer}>
                      <View style={styles.emptySpace} />
                      {/* Continue dotted line through transport button */}
                      <View style={styles.continuousDottedLine} />
                    </View>
                    <View style={styles.emptyButtonContainer}>
                      {(() => {
                        const fromActivity = currentDay.activities[index];
                        const toActivity = currentDay.activities[index + 1];
                        const transport = transportations.find(t => 
                          t.fromActivityId === fromActivity.id && 
                          t.toActivityId === toActivity.id
                        );
                        
                        return transport ? (
                          <TouchableOpacity 
                            style={styles.savedTransportButton} 
                            onPress={() => {
                              // Edit existing transportation - map participants to member names
                              const enrolledMemberNames = transport.participants
                                ? transport.participants
                                    .map((p: any) => p.user?.username || p.user?.email)
                                    .filter((name: string | undefined) => name)
                                : [];
                              
                              setTransportForm({
                                transId: transport.transId,
                                method: transport.method,
                                distance: transport.distance?.toString() || '',
                                cost: transport.cost?.toString() || '',
                                fromActivityId: transport.fromActivityId || '',
                                toActivityId: transport.toActivityId || '',
                                enrolledMembers: enrolledMemberNames
                              });
                              setShowTransportModal(true);
                            }}
                          >
                            <View style={{ gap: 4 }}>
                              {/* Transport Method */}
                              <Text style={[styles.savedTransportText, { fontWeight: '600', fontSize: 16 }]}>
                                {transport.method}
                              </Text>
                              
                              {/* Distance */}
                              {transport.distance && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <Ionicons name="navigate-outline" size={14} color="#666" />
                                  <Text style={[styles.savedTransportText, { fontSize: 14, color: '#666' }]}>
                                    {transport.distance} km
                                  </Text>
                                </View>
                              )}
                              
                              {/* Cost */}
                              {transport.cost && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <Ionicons name="cash-outline" size={14} color="#666" />
                                  <Text style={[styles.savedTransportText, { fontSize: 14, color: '#666' }]}>
                                    {transport.cost} VND
                                  </Text>
                                </View>
                              )}
                              
                              {/* Participants */}
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Ionicons name="people-outline" size={14} color="#666" />
                                <Text style={[styles.savedTransportText, { fontSize: 14, color: '#666' }]}>
                                  {transport.participants && transport.participants.length > 0
                                    ? transport.participants
                                        .map((p: any) => p.user?.username || p.user?.email)
                                        .filter((name: string | undefined) => name)
                                        .join(', ')
                                    : 'No participants'
                                  }
                                </Text>
                              </View>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity 
                            style={styles.transportButton} 
                            onPress={() => {
                              // Create new transportation
                              setTransportForm({
                                transId: undefined,
                                method: '',
                                distance: '',
                                cost: '',
                                fromActivityId: fromActivity.id,
                                toActivityId: toActivity.id,
                                enrolledMembers: []
                              });
                              setShowTransportModal(true);
                            }}
                          >
                            <Text style={styles.transportButtonText}>Tap Here To Choose Your Transport Method</Text>
                          </TouchableOpacity>
                        );
                      })()}
                    </View>
                  </View>
                )}
              </React.Fragment>
            ))}
            
            {/* Add new activity row */}
            <View style={[
              styles.emptyRow,
              // Add padding bottom if not the final day
              selectedDay < tripDays.length && { paddingBottom: 100 }
            ]}>
              <View style={styles.circleContainer}>
                <View style={styles.emptyCircle}>
                  <Text style={styles.emptyText}>{currentDay.activities.length + 1}</Text>
                </View>
              </View>
              <View style={styles.emptyButtonContainer}>
                {renderAddActivityButton()}
              </View>
            </View>
          </View>
          
          {/* Finish Trip Button - Only show on last day */}
          {selectedDay === tripDays.length && (
            <View key="finish-trip-section" style={styles.emptyState}>
              <View style={styles.emptyRow}>
                <View style={[styles.emptyCircle, { opacity: 0 }]}>
                  <Text style={styles.emptyText}>1</Text>
                </View>

                {/* Finish Trip Button */}
                <View style={styles.emptyButtonContainer}>
                    <TouchableOpacity style={[styles.finishButton, { marginBottom: 90 }, isFinishingTrip && styles.saveButtonDisabled]} onPress={handleFinishTrip} disabled={isFinishingTrip}>
                      <Text style={styles.finishButtonText}>{isFinishingTrip ? 'Finishing...' : 'Finish Trip'}</Text>
                    </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        
            {/* <View style={styles.buttonContainer}>
                <TouchableOpacity style={styles.finishButton} onPress={handleFinishTrip}>
                <Text style={styles.finishButtonText}>Finish Trip</Text>
                </TouchableOpacity>
            </View> */}

        </View>

      
      </ScrollView>


      {/* Activity Modal */}
      <Modal
        visible={showActivityModal}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseActivityModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft} />
              <Text style={styles.modalTitle}>
                {editingActivity ? 'Edit Activity' : 'Trip Activity'}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={handleCloseActivityModal}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              {/* Activity Name */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Activity Name</Text>
                <TextInput
                  style={styles.input}
                  value={activityForm.name}
                  onChangeText={(text) => setActivityForm(prev => ({ ...prev, name: text }))}
                  placeholder="Enter activity name"
                  placeholderTextColor="#999"
                />
              </View>

              {/* Enrolled Members with Join/Leave */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Enrolled Members</Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <TouchableOpacity 
                      style={styles.dropdown}
                      onPress={() => setShowMembersDropdown(!showMembersDropdown)}
                    >
                      <Text style={styles.dropdownText}>{getDisplayText()}</Text>
                      <Ionicons 
                        name={showMembersDropdown ? "chevron-up" : "chevron-down"} 
                        size={20} 
                        color="#666" 
                      />
                    </TouchableOpacity>
                  </View>
                  
                  {/* Join/Leave Button - Only show when editing existing activity */}
                  {editingActivity && (() => {
                    const currentActivity = tripDays[editingActivity.dayIndex]?.activities[editingActivity.activityIndex];
                    const activityId = currentActivity?.activityId || currentActivity?.id;
                    const isLocked = currentActivity?.isLocked;
                    const currentUserId = currentUser?.userId?.toString() || currentUser?.id?.toString() || '';
                    const isParticipant = currentActivity?.participants?.some((p: any) => p.userId?.toString() === currentUserId);
                    const isCreator = currentActivity?.created_by?.toString() === currentUserId;
                    
                    if (isLocked) {
                      return (
                        <View style={[styles.joinButton, { backgroundColor: '#999' }]}>
                          <Ionicons name="lock-closed" size={16} color="#fff" />
                          <Text style={styles.joinButtonText}>Locked</Text>
                        </View>
                      );
                    }
                    
                    if (isParticipant) {
                      return (
                        <TouchableOpacity 
                          style={[styles.joinButton, { backgroundColor: '#FF6B6B' }]}
                          onPress={() => {
                            if (activityId) {
                              handleLeaveActivity(activityId);
                              // Don't close modal - let user see the update
                            }
                          }}
                        >
                          <Text style={styles.joinButtonText}>Leave</Text>
                        </TouchableOpacity>
                      );
                    }
                    
                    return (
                      <TouchableOpacity 
                        style={styles.joinButton}
                        onPress={() => {
                          if (activityId) {
                            handleJoinActivity(activityId);
                            // Don't close modal - let user see the update
                          }
                        }}
                      >
                        <Text style={styles.joinButtonText}>Join</Text>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
              </View>

              {/* Location */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Location</Text>
                <TextInput
                  style={styles.input}
                  value={activityForm.location}
                  onChangeText={(text) => setActivityForm(prev => ({ ...prev, location: text }))}
                  placeholder="Enter location"
                  placeholderTextColor="#999"
                />
              </View>

              {/* Estimated Cost */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Estimated Cost</Text>
                <View style={styles.costInputContainer}>
                  <TextInput
                    style={styles.costInput}
                    value={activityForm.cost}
                    onChangeText={(text) => setActivityForm(prev => ({ ...prev, cost: text }))}
                    placeholder="Enter cost"
                    placeholderTextColor="#999"
                    keyboardType="numeric"
                  />
                  <TouchableOpacity style={styles.currencyButton}>
                    <Text style={styles.currencyText}>{activityForm.currency}</Text>
                    <Ionicons name="chevron-down" size={16} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Time */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Time</Text>
                <View style={styles.timeContainer}>
                  <TouchableOpacity 
                    style={styles.timeInput}
                    onPress={() => openTimePicker('start')}
                  >
                    <Text style={[
                      styles.modalTimeText,
                      !activityForm.startTime && { color: '#999' }
                    ]}>
                      {activityForm.startTime || 'Start time'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.timeSeparator}>to</Text>
                  <TouchableOpacity 
                    style={styles.timeInput}
                    onPress={() => openTimePicker('end')}
                  >
                    <Text style={[
                      styles.modalTimeText,
                      !activityForm.endTime && { color: '#999' }
                    ]}>
                      {activityForm.endTime || 'End time'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalButtonsContainer}>
                {/* Show Delete button only when editing */}
                {editingActivity && (
                  <TouchableOpacity
                    style={[styles.deleteActivityButton, isSavingActivity && styles.deleteActivityButtonDisabled]}
                    onPress={handleDeleteActivity}
                    disabled={isSavingActivity}
                  >
                    <Text style={styles.deleteActivityButtonText}>Delete</Text>
                  </TouchableOpacity>
                )}
                
                <TouchableOpacity 
                  style={[
                    styles.saveButton, 
                    isSavingActivity && styles.saveButtonDisabled,
                    editingActivity && styles.saveButtonWithDelete
                  ]} 
                  onPress={handleSaveActivity}
                  disabled={isSavingActivity}
                >
                  {isSavingActivity ? (
                    <View style={styles.saveButtonLoadingContainer}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={[styles.saveButtonText, { marginLeft: 8 }]}>Saving...</Text>
                    </View>
                  ) : (
                    <Text style={styles.saveButtonText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Lock Button - Only for creator and not locked yet */}
              {editingActivity && (() => {
                const currentActivity = tripDays[editingActivity.dayIndex]?.activities[editingActivity.activityIndex];
                const activityId = currentActivity?.activityId || currentActivity?.id;
                const isCreator = currentActivity?.created_by === currentUser?.userId;
                const isLocked = currentActivity?.isLocked;
                
                if (isCreator && !isLocked && activityId) {
                  return (
                    <TouchableOpacity 
                      style={[styles.lockButton]}
                      onPress={() => {
                        handleLockActivity(activityId);
                        setShowActivityModal(false);
                      }}
                    >
                      <Ionicons name="lock-closed" size={20} color="#fff" />
                      <Text style={styles.lockButtonText}>Lock Activity</Text>
                    </TouchableOpacity>
                  );
                }
                return null;
              })()}
            </ScrollView>
            
            {/* Enrolled Members Dropdown - Editable when creating, read-only when editing */}
            {showMembersDropdown && (() => {
              // Get current enrolled members from activity state (live data)
              let enrolledMembers: string[] = [];
              const isEditing = !!editingActivity;
              
              if (editingActivity) {
                const currentActivity = tripDays[editingActivity.dayIndex]?.activities[editingActivity.activityIndex];
                enrolledMembers = currentActivity?.enrolledMembers || [];
              } else {
                enrolledMembers = activityForm.enrolledMembers;
              }
              
              return (
                <TouchableOpacity 
                  style={styles.transportDropdownContainer}
                  activeOpacity={1}
                  onPress={() => setShowMembersDropdown(false)}
                >
                  <ScrollView 
                    style={styles.transportDropdownOverlay}
                    showsVerticalScrollIndicator={false}
                    nestedScrollEnabled={true}
                  >
                    {/* Show all trip members with checkmark for enrolled ones */}
                    {tripMembers.map((member, index) => {
                      const isEnrolled = enrolledMembers.includes(member);
                      
                      return (
                        <TouchableOpacity
                          key={member}
                          style={[
                            styles.dropdownItem,
                            {
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingHorizontal: 16,
                              paddingVertical: 12,
                              borderBottomWidth: index === tripMembers.length - 1 ? 0 : 1,
                              borderBottomColor: '#F0F0F0',
                              backgroundColor: isEnrolled ? '#F8F9FA' : '#fff',
                            }
                          ]}
                          onPress={() => {
                            // Only allow selection when creating new activity
                            if (!isEditing) {
                              handleMemberSelect(member);
                            }
                          }}
                          disabled={isEditing}
                        >
                          <Text style={[
                            styles.dropdownItemText,
                            { 
                              fontSize: 16, 
                              color: isEnrolled ? '#F4C430' : '#666',
                              fontWeight: isEnrolled ? '600' : 'normal'
                            }
                          ]}>
                            {member}
                          </Text>
                          {isEnrolled && (
                            <Ionicons name="checkmark" size={20} color="#F4C430" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </TouchableOpacity>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Time Picker Modal */}
      {showTimeModal && (
        <DateTimePicker
          value={new Date()}
          mode="time"
          is24Hour={true}
          display="default"
          onChange={handleTimeChange}
        />
      )}

      {/* Transport Modal */}
      <Modal
        visible={showTransportModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowTransportModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft} />
              <Text style={styles.modalTitle}>Enter Your Transport</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowTransportModal(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              {/* Transport Method Name */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Transport Method</Text>
                <TextInput
                  style={styles.input}
                  value={transportForm.method}
                  onChangeText={(text) => setTransportForm(prev => ({ ...prev, method: text }))}
                  placeholder="E.g., Car, Bus, Train, Flight"
                  placeholderTextColor="#999"
                />
              </View>

              {/* Distance */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Distance</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={transportForm.distance}
                    onChangeText={(text) => setTransportForm(prev => ({ ...prev, distance: text }))}
                    placeholder="Enter distance"
                    placeholderTextColor="#999"
                    keyboardType="numeric"
                  />
                  <Text style={{ marginLeft: 8, fontSize: 16, color: '#666' }}>km</Text>
                </View>
              </View>

              {/* Cost */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Cost</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={transportForm.cost}
                    onChangeText={(text) => setTransportForm(prev => ({ ...prev, cost: text }))}
                    placeholder="Enter cost"
                    placeholderTextColor="#999"
                    keyboardType="numeric"
                  />
                  <Text style={{ marginLeft: 8, fontSize: 16, color: '#666' }}>VND</Text>
                </View>
              </View>

              {/* Enrolled Members with Join/Leave */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Participants</Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <TouchableOpacity 
                      style={styles.dropdown}
                      onPress={() => setShowMembersDropdown(!showMembersDropdown)}
                    >
                      <Text style={styles.dropdownText}>
                        {transportForm.enrolledMembers.length === 0
                          ? 'Select Participants'
                          : transportForm.enrolledMembers.length === 1
                          ? transportForm.enrolledMembers[0]
                          : `${transportForm.enrolledMembers.length} participants selected`
                        }
                      </Text>
                      <Ionicons 
                        name={showMembersDropdown ? "chevron-up" : "chevron-down"} 
                        size={20} 
                        color="#666" 
                      />
                    </TouchableOpacity>
                  </View>
                  
                  {/* Join/Leave Button - Only show when editing existing transportation */}
                  {transportForm.transId && (() => {
                    const currentTransport = transportations.find(t => t.transId === transportForm.transId);
                    const isLocked = currentTransport?.isLocked;
                    const currentUserId = currentUser?.userId?.toString() || currentUser?.id?.toString() || '';
                    const isParticipant = currentTransport?.participants?.some((p: any) => p.userId?.toString() === currentUserId);
                    const isCreator = currentTransport?.createdBy?.toString() === currentUserId;
                    
                    if (isLocked) {
                      return (
                        <View style={[styles.joinButton, { backgroundColor: '#999' }]}>
                          <Ionicons name="lock-closed" size={16} color="#fff" />
                          <Text style={styles.joinButtonText}>Locked</Text>
                        </View>
                      );
                    }
                    
                    if (isParticipant) {
                      return (
                        <TouchableOpacity 
                          style={[styles.joinButton, { backgroundColor: '#FF6B6B' }]}
                          onPress={async () => {
                            if (transportForm.transId) {
                              await handleLeaveTransportation(transportForm.transId);
                            }
                          }}
                        >
                          <Text style={styles.joinButtonText}>Leave</Text>
                        </TouchableOpacity>
                      );
                    }
                    
                    return (
                      <TouchableOpacity 
                        style={styles.joinButton}
                        onPress={async () => {
                          if (transportForm.transId) {
                            await handleJoinTransportation(transportForm.transId);
                          }
                        }}
                      >
                        <Text style={styles.joinButtonText}>Join</Text>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
              </View>

              <TouchableOpacity 
                style={[styles.saveButton, isCreatingTransportation && styles.saveButtonDisabled]} 
                onPress={async () => {
                  // Validate transport method is required
                  if (!transportForm.method || !transportForm.method.trim()) {
                    showAlert({
                      title: 'Error',
                      message: 'Transport method is required',
                      type: 'error',
                      buttons: [{ text: 'OK' }]
                    });
                    return;
                  }
                  if (isCreatingTransportation) return;
                  setIsCreatingTransportation(true);
                  try {
                    // Map selected member names to user IDs for enrollment
                    const enrolledUserIds = transportForm.enrolledMembers
                      .map(memberName => tripMembersMap.get(memberName))
                      .filter((userId): userId is string => userId !== undefined);
                    
                    const data = {
                      method: transportForm.method,
                      distance: transportForm.distance ? parseFloat(transportForm.distance) : undefined,
                      cost: transportForm.cost ? parseFloat(transportForm.cost) : undefined,
                      fromActivityId: transportForm.fromActivityId,
                      toActivityId: transportForm.toActivityId,
                      enrolledUserIds: enrolledUserIds.length > 0 ? enrolledUserIds : undefined // Send undefined to auto-enroll all
                    };

                    if (transportForm.transId) {
                      // Update existing
                      await handleUpdateTransportation(transportForm.transId, data);
                    } else {
                      // Create new
                      await handleCreateTransportation(data);
                    }
                    setShowTransportModal(false);
                  } catch (error) {
                    console.error('Failed to save transportation:', error);
                  } finally {
                    setIsCreatingTransportation(false);
                  }
                }}
                disabled={isCreatingTransportation}
              >
                <Text style={styles.saveButtonText}>{isCreatingTransportation ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>

              {/* Delete Button - only show when editing */}
              {transportForm.transId && (
                <TouchableOpacity 
                  style={[styles.saveButton, { backgroundColor: '#FF6B6B', marginTop: 10 }, isCreatingTransportation && styles.saveButtonDisabled]} 
                  onPress={async () => {
                    if (isCreatingTransportation) return;
                    setIsCreatingTransportation(true);
                    try {
                      await handleDeleteTransportation(transportForm.transId!);
                      setShowTransportModal(false);
                    } catch (error) {
                      console.error('Failed to delete transportation:', error);
                    } finally {
                      setIsCreatingTransportation(false);
                    }
                  }}
                  disabled={isCreatingTransportation}
                >
                  <Text style={styles.saveButtonText}>{isCreatingTransportation ? 'Deleting...' : 'Delete'}</Text>
                </TouchableOpacity>
              )}

              {/* Lock Button - Only for creator and not locked yet */}
              {transportForm.transId && (() => {
                const currentTransport = transportations.find(t => t.transId === transportForm.transId);
                const isCreator = currentTransport?.createdBy === currentUser?.userId;
                const isLocked = currentTransport?.isLocked;
                
                if (isCreator && !isLocked && transportForm.transId) {
                  return (
                    <TouchableOpacity 
                      style={[styles.lockButton]}
                      onPress={() => {
                        handleLockTransportation(transportForm.transId!);
                        setShowTransportModal(false);
                      }}
                    >
                      <Ionicons name="lock-closed" size={20} color="#fff" />
                      <Text style={styles.lockButtonText}>Lock Transportation</Text>
                    </TouchableOpacity>
                  );
                }
                return null;
              })()}
            </ScrollView>
            
            {/* Members Dropdown - Editable when creating, read-only when editing */}
            {showMembersDropdown && (() => {
              const isEditing = !!transportForm.transId;
              const enrolledMembers = transportForm.enrolledMembers;
              
              return (
                <TouchableOpacity 
                  style={styles.transportDropdownContainer}
                  activeOpacity={1}
                  onPress={() => setShowMembersDropdown(false)}
                >
                  <ScrollView 
                    style={styles.transportDropdownOverlay}
                    showsVerticalScrollIndicator={false}
                    nestedScrollEnabled={true}
                  >
                    {tripMembers.map((member, index) => {
                      const isEnrolled = enrolledMembers.includes(member);
                      
                      return (
                        <TouchableOpacity
                          key={member}
                          style={[
                            styles.dropdownItem,
                            {
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingHorizontal: 16,
                              paddingVertical: 12,
                              borderBottomWidth: index === tripMembers.length - 1 ? 0 : 1,
                              borderBottomColor: '#F0F0F0',
                              backgroundColor: isEnrolled ? '#F8F9FA' : '#fff',
                            }
                          ]}
                          onPress={() => {
                            // Only allow selection when creating new transportation
                            if (!isEditing) {
                              setTransportForm(prev => {
                                const newMembers = prev.enrolledMembers.includes(member)
                                  ? prev.enrolledMembers.filter(m => m !== member)
                                  : [...prev.enrolledMembers, member];
                                return { ...prev, enrolledMembers: newMembers };
                              });
                            }
                          }}
                          disabled={isEditing}
                        >
                          <Text style={[
                            styles.dropdownItemText,
                            { 
                              fontSize: 16, 
                              color: isEnrolled ? '#F4C430' : '#666',
                              fontWeight: isEnrolled ? '600' : 'normal'
                            }
                          ]}>
                            {member}
                          </Text>
                          {isEnrolled && (
                            <Ionicons name="checkmark" size={20} color="#F4C430" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </TouchableOpacity>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Options Menu Modal */}
      <Modal
        visible={showOptionsMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowOptionsMenu(false)}
      >
        <TouchableOpacity 
          style={styles.optionsOverlay}
          activeOpacity={1}
          onPress={() => setShowOptionsMenu(false)}
        >
          <View style={styles.optionsMenu}>
            <TouchableOpacity style={styles.optionItem} onPress={handleTripInfo}>
              <Ionicons name="information-circle-outline" size={20} color="#333" />
              <Text style={styles.optionText}>Trip's Information</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.optionItem} onPress={handleSaveAndExit}>
              <Ionicons name="save-outline" size={20} color="#333" />
              <Text style={styles.optionText}>Save And Exit</Text>
            </TouchableOpacity>
            
            <View style={styles.optionDivider} />
            
            <TouchableOpacity style={[styles.optionItem, styles.deleteOption]} onPress={handleDeleteTrip}>
              <Ionicons name="trash-outline" size={20} color="#FF4444" />
              <Text style={[styles.optionText, styles.deleteText]}>Delete Trip</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  menuButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  daySelector: {
    backgroundColor: '#fff',
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  daySelectorContent: {
    paddingHorizontal: 20,
  },
  dayButton: {
    marginRight: 20,
    alignItems: 'center',
    paddingBottom: 12,
    paddingHorizontal: 16,
    minWidth: 100,
    position: 'relative',
  },
  dayButtonActive: {
    borderBottomWidth: 3,
    borderBottomColor: '#F4C430',
  },
  dayButtonContent: {
    alignItems: 'center',
  },
  dayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 4,
  },
  dayButtonTextActive: {
    color: '#333',
  },
  dayButtonDate: {
    fontSize: 12,
    color: '#999',
  },
  dayButtonDateActive: {
    color: '#333',
  },
  addDayButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  addDayCircle: {
    width: 30,
    height: 30,
    borderRadius: 100,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#F4C430',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    //backgroundColor: '#c51515ff',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 60, // Height of CustomTabBar
  },
  contentPadding: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyState: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  emptyCircle: {
    width: 25,
    height: 25,
    borderRadius: 100,
    backgroundColor: '#A8A8A8',
    borderWidth: 1,
    borderColor: '#D0D0D0',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  circleContainer: {
    width: 25,
    marginRight: 20,
    alignItems: 'center',
    position: 'relative',
  },
  dottedLineAbove: {
    position: 'absolute',
    bottom: '0%',
    left: 11.5,
    width: 2,
    height: '100%',
    borderLeftWidth: 2,
    borderLeftColor: '#CCCCCC',
    borderStyle: 'dashed',
    zIndex: 0,
  },
  continuousDottedLine: {
    position: 'absolute',
//    top: 25, 
    left: 11.5,
    width: 2,
    height: '100%',
    borderLeftWidth: 2,
    borderLeftColor: '#CCCCCC',
    borderStyle: 'dashed',
  },
  emptyText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '500',
  },
  emptyButtonContainer: {
    flex: 1,
  },
  activitiesList: {
    width: '100%',
  },
  activityCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  activityLeft: {
    marginRight: 12,
    paddingTop: 2,
  },
  activityCircle: {
    width: 8,
    height: 8,
  },
  activityContent: {
    flex: 1,
  },
  activityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  activityMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  activityMetaText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 6,
  },
  transportHint: {
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    marginTop: 8,
  },
  transportHintText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  activitySeparator: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 12,
  },
  addActivityButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    flex: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 35,
    elevation: 8,
  },
  activityDisplayButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingVertical: 16,
    paddingHorizontal: 16,
    flex: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 35,
    elevation: 8,
  },
  activityDisplayName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  activityDisplayMeta: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    marginLeft: 16,
  },
  activityDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    marginLeft: 20,
  },
  dottedLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 10,
    height: 20,
  },
  dottedLineContainer: {
    width: 25,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  dottedLine: {
    width: 2,
    height: 20,
    borderLeftWidth: 0,
    borderLeftColor: '#CCCCCC',
    borderStyle: 'dashed',
  },
  emptySpace: {
    width: 25,
    height: 25,
  },
  transportButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#A8A8A8',
    borderStyle: 'dashed',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  transportButtonText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  addActivityText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '400',
    marginLeft: 8,
  },
  buttonContainer: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    backgroundColor: 'rgba(248, 249, 250, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(224, 224, 224, 0.5)',
  },
  finishButton: {
    backgroundColor: '#F4C430',
    borderRadius: 30,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 35,
    elevation: 8,
  },
  finishButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Modal Styles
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
    maxWidth: 400,
    width: '90%',
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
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
  },
  modalHeaderLeft: {
    width: 32, // Same width as close button to center the title
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'center',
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
    padding: 20,
  },
  inputContainer: {
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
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
  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  dropdownContainer: {
    position: 'relative',
    zIndex: 1000,
  },
  dropdownText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  dropdownOverlay: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    marginTop: 4,
    maxHeight: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1001,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  dropdownItemSelected: {
    backgroundColor: '#F8F9FA',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#333',
  },
  dropdownItemTextSelected: {
    color: '#F4C430',
    fontWeight: '600',
  },
  costInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  costInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
    marginRight: 12,
  },
  currencyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    minWidth: 80,
    justifyContent: 'center',
  },
  currencyText: {
    fontSize: 16,
    color: '#333',
    marginRight: 4,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  modalTimeText: {
    fontSize: 16,
    color: '#333',
  },
  timeSeparator: {
    fontSize: 16,
    color: '#666',
    marginHorizontal: 16,
  },
  modalButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#F4C430',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonWithDelete: {
    flex: 1,
  },
  saveButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 90,
    justifyContent: 'center',
  },
  joinButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  lockButton: {
    backgroundColor: '#FFA500',
    borderRadius: 30,
    paddingVertical: 16,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  lockButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  deleteActivityButton: {
    flex: 1,
    backgroundColor: '#FF4444',
    borderRadius: 30,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteActivityButtonDisabled: {
    opacity: 0.6,
  },
  deleteActivityButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  dayButtonIcon: {
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  // Transport Modal Styles
  transportCard: {
    backgroundColor: '#F4C430',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  transportCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transportLeft: {
    marginRight: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  transportInfo: {
    flex: 1,
  },
  transportHeader: {
    marginBottom: 8,
  },
  transportTypeInput: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    backgroundColor: 'transparent',
    padding: 0,
  },
  transportDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceInput: {
    fontSize: 16,
    color: '#333',
    backgroundColor: 'transparent',
    padding: 0,
    minWidth: 20,
    textAlign: 'left',
  },
  unitText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 0,
  },
  membersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  membersSelector: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  membersText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 0,
    fontWeight: '600',
  },
  transportDropdownContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 9999,
  },
  transportDropdownOverlay: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    maxHeight: 350,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 15,
    zIndex: 10000,
    overflow: 'hidden',
  },
  costContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transportCostInput: {
    fontSize: 16,
    color: '#333',
    backgroundColor: 'transparent',
    padding: 0,
    minWidth: 50,
    textAlign: 'left',
  },
  currencyTextTransport: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  savedTransportButton: {
    backgroundColor: '#F4C430',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  savedTransportText: {
    fontSize: 8,
    color: '#333',
    textAlign: 'center',
  },
  // Options Menu Styles
  optionsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 60, // Position below header
    paddingRight: 40,
  },
  optionsMenu: {
    backgroundColor: '#fff',
    borderRadius: 12,
    minWidth: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 15,
    overflow: 'hidden',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
    fontWeight: '500',
  },
  optionDivider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 16,
  },
  deleteOption: {
    backgroundColor: '#fff',
  },
  deleteText: {
    color: '#FF4444',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});