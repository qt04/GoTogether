import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  FlatList,
  Keyboard
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useAlert } from '../../components/CustomAlertContext';

interface Travelmate {
  id: string;
  email: string;
}

export default function CreateTripInviteScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [email, setEmail] = useState('');
  const [invitedTravelmates, setInvitedTravelmates] = useState<Travelmate[]>([]);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const { showAlert } = useAlert();

  const handleGoBack = () => {
    router.back();
  };

  const handleNext = () => {
    // Navigate to final confirmation screen
    // Invitations will be sent after trip is created in final screen
    router.push({
      pathname: '/createTrip/final',
      params: {
        ...params,
        travelmates: JSON.stringify(invitedTravelmates)
      }
    });
  };

  const handleCancel = () => {
    // Go back to tabs
    router.replace('/(tabs)');
  };

  const handleInvite = () => {
    if (!email.trim()) {
      showAlert({
        title: 'Error',
        message: 'Please enter an email address',
        type: 'error'
      });
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showAlert({
        title: 'Error',
        message: 'Please enter a valid email address',
        type: 'error'
      });
      return;
    }

    // Check if already invited
    if (invitedTravelmates.find(tm => tm.email === email)) {
      showAlert({
        title: 'Error',
        message: 'This person is already invited',
        type: 'error'
      });
      return;
    }

    // Add to invited list
    const newTravelmate: Travelmate = {
      id: Date.now().toString(),
      email: email.trim()
    };

    setInvitedTravelmates([...invitedTravelmates, newTravelmate]);
    setEmail('');
  };

  const handleRemoveTravelmate = (id: string) => {
    setInvitedTravelmates(invitedTravelmates.filter(tm => tm.id !== id));
  };



  const renderInvitedItem = ({ item }: { item: Travelmate }) => (
    <View style={styles.invitedItem}>
      <View style={styles.avatarContainer}>
        <Text style={styles.avatarText}>{item.email.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.invitedInfo}>
        <Text style={styles.invitedEmail}>{item.email}</Text>
      </View>
      <TouchableOpacity
        style={styles.removeButton}
        onPress={() => handleRemoveTravelmate(item.id)}
      >
        <Ionicons name="close" size={20} color="#666" />
      </TouchableOpacity>
    </View>
  );

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setTimeout(() => {
        setKeyboardVisible(false);
      }, 60);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Trip</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.content}>
        {/* Title and Description */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>Invite your travelmate</Text>
          <Text style={styles.description}>
            Plan with your friends, enjoy the journey together!
          </Text>
        </View>

        {/* Input Section */}
        <View style={styles.inputSection}>
          <Text style={styles.label}>Travelmate</Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Enter travelmate's email"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.inviteButton} onPress={handleInvite}>
              <Text style={styles.inviteButtonText}>Invite</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Invited List */}
        {invitedTravelmates.length > 0 && (
          <View style={styles.invitedSection}>
            <Text style={styles.invitedLabel}>Invited</Text>
            <FlatList
              data={invitedTravelmates}
              renderItem={renderInvitedItem}
              keyExtractor={(item) => item.id}
              style={styles.invitedList}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={<Text style={{ color: '#999' }}>No travelmates invited yet.</Text>}
            />
          </View>
        )}

      </View>
      
      {/* Buttons */}
      <View style={[styles.buttonContainer, { paddingBottom: insets.bottom + 100, display: isKeyboardVisible ? 'none' : 'flex' }]}>
        <TouchableOpacity 
          style={styles.nextButton} 
          onPress={handleNext}
        >
          <Text style={styles.nextButtonText}>Next</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.cancelButton} 
          onPress={handleCancel}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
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
    paddingTop: 30,
    paddingBottom: 20,
  },
  titleSection: {
    marginBottom: 40,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  inputSection: {
    marginBottom: 30,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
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
  inviteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  invitedSection: {
    flex: 1,
    marginBottom: 20,
  },
  invitedLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  invitedList: {
    flex: 1,
  },
  invitedItem: {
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
  invitedInfo: {
    flex: 1,
  },
  invitedEmail: {
    fontSize: 16,
    color: '#333',
    marginBottom: 4,
  },
  statusSent: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  statusFailed: {
    fontSize: 12,
    color: '#F44336',
    fontWeight: '500',
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  nextButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  nextButtonDisabled: {
    opacity: 0.6,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFC600',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F4C430',
  },
});