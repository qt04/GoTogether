import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  StatusBar, 
  FlatList, 
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import notificationService, { Notification, NotificationType } from '@/services/notificationService';
import showToast from '@/services/toastService';
import { TripService } from '@/services/tripService';

export default function NotificationScreen() {
  const insets = useSafeAreaInsets();
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [processingInvitations, setProcessingInvitations] = useState<Set<string>>(new Set());

  // Update status bar when page is focused
  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBackgroundColor('#ffffff', true);
      StatusBar.setBarStyle('dark-content');
      
      // Load notifications when screen is focused
      loadNotifications();
      loadUnreadCount();
    }, [])
  );

  const loadNotifications = async () => {
    try {
      const data = await notificationService.getNotifications();
      
      // Filter out trip invitations that have already been processed
      const validNotifications = await Promise.all(
        data.map(async (notif) => {
          if (notif.type === 'TRIP_INVITATION' && notif.metadata?.tripId) {
            try {
              // Check if invitation is still pending
              const invitations = await TripService.getPendingInvitations();
              const hasPendingInvitation = invitations.data?.some(
                (inv: any) => inv.tripId === notif.metadata?.tripId
              );
              
              // If no pending invitation found, mark this notification as processed
              if (!hasPendingInvitation) {
                // Silently mark as read so it won't show again
                await notificationService.markAsRead([notif.notificationId]);
                return null; // Filter out this notification
              }
            } catch (error) {
              // If error checking, keep the notification
              console.error('Error checking invitation status:', error);
            }
          }
          return notif;
        })
      );
      
      // Filter out null values (processed invitations)
      setNotifications(validNotifications.filter(n => n !== null) as Notification[]);
    } catch (error: any) {
      console.error('Failed to load notifications:', error);
      showToast.error(error.message || 'Failed to load notifications');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const loadUnreadCount = async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch (error) {
      console.error('Failed to load unread count:', error);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadNotifications();
    loadUnreadCount();
  };

  const handleGoBack = () => {
    router.back();
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast.success('All notifications marked as read');
    } catch (error: any) {
      console.error('Failed to mark all as read:', error);
      showToast.error(error.message || 'Failed to mark as read');
    }
  };

  const handleNotificationPress = async (notification: Notification) => {
    // Don't navigate if it's a trip invitation (let user use Accept/Decline buttons)
    if (notification.type === 'TRIP_INVITATION') {
      return;
    }

    // Mark as read if unread
    if (!notification.isRead) {
      try {
        await notificationService.markAsRead([notification.notificationId]);
        setNotifications(prev =>
          prev.map(n =>
            n.notificationId === notification.notificationId
              ? { ...n, isRead: true }
              : n
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      } catch (error) {
        console.error('Failed to mark as read:', error);
      }
    }

    // Navigate based on notification type
    switch (notification.type) {
      case 'MEMBER_JOINED':
        // Navigate to trip details
        if (notification.metadata?.tripId) {
          router.push('/(tabs)/trips');
        }
        break;
      default:
        break;
    }
  };

  const handleAcceptInvitation = async (notification: Notification) => {
    const tripId = notification.metadata?.tripId;
    if (!tripId) {
      showToast.error('Invalid trip invitation');
      return;
    }

    // Check if already processing
    if (processingInvitations.has(notification.notificationId)) {
      return;
    }

    // Mark as processing
    setProcessingInvitations(prev => new Set(prev).add(notification.notificationId));

    try {
      await TripService.acceptInvitation(tripId);
      
      // Mark notification as read and remove from list immediately
      await notificationService.markAsRead([notification.notificationId]);
      setNotifications(prev => prev.filter(n => n.notificationId !== notification.notificationId));
      setUnreadCount(prev => Math.max(0, prev - 1));
      
      showToast.success('Invitation accepted! Welcome to the trip.');
      
      // Navigate to trips screen
      router.push('/(tabs)/trips');
    } catch (error: any) {
      console.error('Failed to accept invitation:', error);
      
      const errorMessage = error.response?.data?.message || error.message || '';
      
      // If invitation already processed (not found), remove it from list
      if (errorMessage.includes('No pending invitation') || 
          errorMessage.includes('not found') ||
          errorMessage.includes('already accepted') ||
          errorMessage.includes('already declined')) {
        setNotifications(prev => prev.filter(n => n.notificationId !== notification.notificationId));
        setUnreadCount(prev => Math.max(0, prev - 1));
        showToast.info('This invitation has already been processed');
      } else {
        showToast.error(errorMessage || 'Failed to accept invitation');
        
        // Remove from processing on other errors
        setProcessingInvitations(prev => {
          const newSet = new Set(prev);
          newSet.delete(notification.notificationId);
          return newSet;
        });
      }
    }
  };

  const handleDeclineInvitation = async (notification: Notification) => {
    const tripId = notification.metadata?.tripId;
    if (!tripId) {
      showToast.error('Invalid trip invitation');
      return;
    }

    // Check if already processing
    if (processingInvitations.has(notification.notificationId)) {
      return;
    }

    // Mark as processing
    setProcessingInvitations(prev => new Set(prev).add(notification.notificationId));

    try {
      await TripService.declineInvitation(tripId);
      
      // Mark notification as read and remove from list immediately
      await notificationService.markAsRead([notification.notificationId]);
      setNotifications(prev => prev.filter(n => n.notificationId !== notification.notificationId));
      setUnreadCount(prev => Math.max(0, prev - 1));
      
      showToast.info('Invitation declined');
    } catch (error: any) {
      console.error('Failed to decline invitation:', error);
      
      const errorMessage = error.response?.data?.message || error.message || '';
      
      // If invitation already processed (not found), remove it from list
      if (errorMessage.includes('No pending invitation') || 
          errorMessage.includes('not found') ||
          errorMessage.includes('already accepted') ||
          errorMessage.includes('already declined')) {
        setNotifications(prev => prev.filter(n => n.notificationId !== notification.notificationId));
        setUnreadCount(prev => Math.max(0, prev - 1));
        showToast.info('This invitation has already been processed');
      } else {
        showToast.error(errorMessage || 'Failed to decline invitation');
        
        // Remove from processing on other errors
        setProcessingInvitations(prev => {
          const newSet = new Set(prev);
          newSet.delete(notification.notificationId);
          return newSet;
        });
      }
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'TRIP_INVITATION':
        return 'mail';
      case 'MEMBER_JOINED':
        return 'person-add';
      case 'TRIP_UPDATED':
        return 'create';
      case 'TRIP_DELETED':
        return 'trash';
      default:
        return 'notifications';
    }
  };

  const getNotificationColor = (type: NotificationType) => {
    switch (type) {
      case 'TRIP_INVITATION':
        return '#4CAF50';
      case 'MEMBER_JOINED':
        return '#2196F3';
      case 'TRIP_UPDATED':
        return '#FF9800';
      case 'TRIP_DELETED':
        return '#F44336';
      default:
        return '#9E9E9E';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  };

  const renderNotificationItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      style={[styles.notificationItem, !item.isRead && styles.unreadItem]}
      onPress={() => handleNotificationPress(item)}
      activeOpacity={item.type === 'TRIP_INVITATION' ? 1 : 0.7}
    >
      <View style={[styles.iconContainer, { backgroundColor: `${getNotificationColor(item.type)}20` }]}>
        <Ionicons 
          name={getNotificationIcon(item.type) as any} 
          size={24} 
          color={getNotificationColor(item.type)} 
        />
      </View>
      
      <View style={styles.notificationContent}>
        <Text style={styles.notificationTitle}>{item.title}</Text>
        <Text style={styles.notificationMessage} numberOfLines={2}>
          {item.message}
        </Text>
        <Text style={styles.notificationTime}>{formatDate(item.createdAt)}</Text>
        
        {/* Accept/Decline buttons for trip invitations */}
        {item.type === 'TRIP_INVITATION' && (
          <View style={styles.invitationActions}>
            <TouchableOpacity 
              style={[
                styles.declineButton,
                processingInvitations.has(item.notificationId) && styles.buttonDisabled
              ]}
              onPress={() => handleDeclineInvitation(item)}
              disabled={processingInvitations.has(item.notificationId)}
            >
              <Text style={styles.declineButtonText}>
                {processingInvitations.has(item.notificationId) ? 'Processing...' : 'Decline'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[
                styles.acceptButton,
                processingInvitations.has(item.notificationId) && styles.buttonDisabled
              ]}
              onPress={() => handleAcceptInvitation(item)}
              disabled={processingInvitations.has(item.notificationId)}
            >
              <Text style={styles.acceptButtonText}>
                {processingInvitations.has(item.notificationId) ? 'Processing...' : 'Accept'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      
      {!item.isRead && <View style={styles.unreadDot} />}
    </TouchableOpacity>
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
            <Ionicons name="chevron-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notifications</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F4C430" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        {unreadCount > 0 ? (
          <TouchableOpacity 
            style={styles.markAllButton}
            onPress={handleMarkAllAsRead}
          >
            <Text style={styles.markAllText}>Mark all</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
      
      {/* Notifications List */}
      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="notifications-off-outline" size={80} color="#E0E0E0" />
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptyText}>
            You'll see notifications here when you receive trip invitations or updates
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderNotificationItem}
          keyExtractor={(item) => item.notificationId}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={['#F4C430']}
              tintColor="#F4C430"
            />
          }
          showsVerticalScrollIndicator={false}
        />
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
  markAllButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  markAllText: {
    fontSize: 14,
    color: '#F4C430',
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 20,
  },
  notificationItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  unreadItem: {
    backgroundColor: '#FFF9E6',
    borderLeftWidth: 3,
    borderLeftColor: '#F4C430',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 6,
  },
  notificationTime: {
    fontSize: 12,
    color: '#999',
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F4C430',
    marginLeft: 8,
    marginTop: 4,
  },
  invitationActions: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  declineButton: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  declineButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 20,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
});
