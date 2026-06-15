import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  Image,
  TextInput,
  ActivityIndicator
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { setUser } from '../../store/user';
import { useAuth } from '../../hooks/useAuth';
import { AuthService } from '../../services/authService';
import { useAlert } from '../../components/CustomAlertContext';
import ImagePickerModal from '../../components/ImagePickerModal';
import PhoneInput from '../../components/PhoneInput';
import { validateEmail } from '../../utils/validation';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const currentUser = useSelector((state: RootState) => state.user.user);
  
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const { showAlert } = useAlert();
  
  // Update status bar when page is focused
  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBackgroundColor('#ffffff', true);
      StatusBar.setBarStyle('dark-content');
    }, [])
  );
  
  // Edit Profile Form States
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailError, setEmailError] = useState(false);
  
  // Change Password Form States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Avatar state
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [showImagePicker, setShowImagePicker] = useState(false);

  // Auth Hook
  const { logout } = useAuth();

  // Load user data when component mounts or user changes
  useEffect(() => {
    if (currentUser) {
      setUsername(currentUser.username || '');
      setEmail(currentUser.email || '');
      setPhoneNumber(currentUser.phone || '');
      setSelectedAvatar(null); // Reset selected avatar when user changes
    }
  }, [currentUser]);

  // Request camera and media library permissions
  const requestPermissions = async () => {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (cameraStatus !== 'granted' || mediaStatus !== 'granted') {
      showAlert({
        title: 'Permissions Required',
        message: 'Camera and photo library permissions are required to change your avatar.',
        type: 'error'
      });
      return false;
    }
    return true;
  };

  // Handle avatar selection
  const handleAvatarPress = async () => {
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    setShowImagePicker(true);
  };

  // Take picture with camera
  const takePicture = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'], // Updated from deprecated MediaTypeOptions
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        handleAvatarSelected(result.assets[0].uri);
      }
    } catch (error) {
      showAlert({
        title: 'Error',
        message: 'Failed to take picture. Please try again.',
        type: 'error'
      });
    }
  };

  // Pick image from library
  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], // Updated from deprecated MediaTypeOptions
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        handleAvatarSelected(result.assets[0].uri);
      }
    } catch (error) {
      showAlert({
        title: 'Error',
        message: 'Failed to select image. Please try again.',
        type: 'error'
      });
    }
  };

  // Handle avatar selection (just save URI, will upload on Save)
  const handleAvatarSelected = (imageUri: string) => {
    setSelectedAvatar(imageUri);
  };


  const handleLogout = () => {
    showAlert({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out?',
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
              router.replace('/login');
            } catch (error) {
              //console.error('Logout error:', error);
              showAlert({
                title: 'Error',
                message: 'Failed to sign out. Please try again.',
                type: 'error'
              });
            }
          },
        },
      ]
    });
  };

  const handleEditProfile = () => {
    setEmailError(false); // Reset error state when opening edit modal
    setSelectedAvatar(null); // Reset avatar selection
    setShowEditProfile(true);
  };

  // Handle email change with validation
  const handleEmailChange = (text: string) => {
    setEmail(text);
    // Clear error if email becomes valid
    if (emailError && validateEmail(text.trim())) {
      setEmailError(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!currentUser) {
      showAlert({
        title: 'Error',
        message: 'User data not found',
        type: 'error'
      });
      return;
    }

    if (!username.trim() || !email.trim()) {
      showAlert({
        title: 'Error',
        message: 'Username and email are required',
        type: 'error'
      });
      return;
    }

    // Validate email format
    if (!validateEmail(email.trim())) {
      setEmailError(true);
      showAlert({
        title: 'Invalid Email',
        message: 'Please enter a valid email address (e.g., user@example.com)',
        type: 'error'
      });
      return;
    }

    // Validate phone number if provided
    if (phoneNumber.trim()) {
      // Remove all spaces for validation
      const cleanedPhone = phoneNumber.replace(/\s/g, '');
      
      // Phone number must be in international format with country code
      const phoneRegex = /^\+[1-9]\d{8,14}$/;
      if (!phoneRegex.test(cleanedPhone)) {
        showAlert({
          title: 'Invalid Phone Number',
          message: 'Please enter a valid phone number (e.g., +84912345678)',
          type: 'error'
        });
        return;
      }
      
      // Check if Vietnam number (+84) doesn't have 0 after country code
      if (cleanedPhone.startsWith('+84') && cleanedPhone.charAt(3) === '0') {
        showAlert({
          title: 'Invalid Phone Number',
          message: 'Phone number should not start with 0 after country code (e.g., +84912345678, not +840912345678)',
          type: 'error'
        });
        return;
      }
    }

    setIsSavingProfile(true);

    try {
      const updateData: any = {
        username: username.trim(),
        email: email.trim(),
        phone: phoneNumber.trim() || undefined
      };

      // Add avatar if selected
      if (selectedAvatar) {
        const filename = selectedAvatar.split('/').pop();
        const match = /\.([\w]+)$/.exec(filename || '');
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        updateData.avatar = {
          uri: selectedAvatar,
          name: filename || 'avatar.jpg',
          type,
        };
      }

      const response = await AuthService.updateProfile(updateData);
      
      if (response.data) {
        // Update Redux store with new user data
        dispatch(setUser(response.data));
        
        // Clear selected avatar after successful upload
        setSelectedAvatar(null);
        
        // Close modal first before showing alert to prevent navigation issues
        setShowEditProfile(false);
        
        // Show success alert after a small delay
        setTimeout(() => {
          showAlert({
            title: 'Success',
            message: 'Profile updated successfully!',
            type: 'success'
          });
        }, 100);
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 
                          error.message || 
                          'Failed to update profile. Please try again.';
      showAlert({
        title: 'Error',
        message: errorMessage,
        type: 'error'
      });
      
      // If unauthorized, redirect to login
      if (errorMessage.includes('Unauthorized')) {
        setShowEditProfile(false);
        setTimeout(() => {
          router.replace('/login');
        }, 500);
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = () => {
    setShowChangePassword(true);
  };

  const handleSavePassword = async () => {
    if (!currentPassword.trim()) {
      showAlert({
        title: 'Error',
        message: 'Current password is required',
        type: 'error'
      });
      return;
    }

    if (!newPassword.trim()) {
      showAlert({
        title: 'Error',
        message: 'New password is required',
        type: 'error'
      });
      return;
    }

    if (newPassword.length < 6) {
      showAlert({
        title: 'Error',
        message: 'New password must be at least 6 characters',
        type: 'error'
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert({
        title: 'Error',
        message: 'New passwords do not match',
        type: 'error'
      });
      return;
    }

    setIsChangingPassword(true);

    try {
      await AuthService.changePassword({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim()
      });

      showAlert({
        title: 'Success',
        message: 'Password changed successfully!',
        type: 'success'
      });
      setShowChangePassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 
                          error.message || 
                          'Failed to change password. Please try again.';
      showAlert({
        title: 'Error',
        message: errorMessage,
        type: 'error'
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const menuItems = [
    {
      title: 'Notifications',
      icon: 'notifications-outline',
      onPress: () => router.push('/notification'),
    },
    {
      title: 'Change Password',
      icon: 'lock-closed-outline',
      onPress: handleChangePassword,
    },
  ];

  return (
    <>
      <View style={styles.container}>
        <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
        
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* User Info Section */}
          <View style={styles.userSection}>
            <TouchableOpacity style={styles.userCard} onPress={handleEditProfile}>
              <View style={styles.avatar}>
                <View style={styles.avatarImage}>
                  <Image
                    source={
                      currentUser?.avatar_url
                        ? { uri: currentUser.avatar_url }
                        : require('../../assets/images/user/default_user_avatar.png')
                    }
                    style={styles.avatarImage}
                  />
                </View>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{currentUser?.username || 'Username'}</Text>
                <Text style={styles.userEmail}>{currentUser?.email || 'No email'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#333" />
            </TouchableOpacity>
          </View>

          {/* Menu Items */}
          <View style={styles.menuSection}>
            {menuItems.map((item, index) => (
              <TouchableOpacity key={index} style={styles.menuItem} onPress={item.onPress}>
                <View style={styles.menuLeft}>
                  <View style={styles.menuIconContainer}>
                    <Ionicons name={item.icon as any} size={20} color="#666" />
                  </View>
                  <Text style={styles.menuText}>{item.title}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#999" />
              </TouchableOpacity>
            ))}
          </View>

          {/* Sign Out Button */}
          <View style={styles.signOutSection}>
            <TouchableOpacity style={styles.signOutButton} onPress={handleLogout}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

      </View>

      {/* Edit Profile Modal */}
      <Modal visible={showEditProfile} animationType="fade">
        <SafeAreaView style={styles.container}>
          <StatusBar backgroundColor="#ffffff" barStyle="dark-content" />
          
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setShowEditProfile(false)} style={styles.backButton}>
              <Ionicons name="chevron-back" size={24} color="#333" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Profile</Text>
            <View style={styles.placeholder} />
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.avatarSection}>
              <View style={styles.avatarContainer}>
                <View style={styles.avatar}>
                  <Image
                    source={
                      selectedAvatar
                        ? { uri: selectedAvatar }
                        : currentUser?.avatar_url
                        ? { uri: currentUser.avatar_url }
                        : require('../../assets/images/user/default_user_avatar.png')
                    }
                    style={styles.avatarImageInEdit}
                  />
                </View>
                <TouchableOpacity 
                  style={styles.editAvatarButton} 
                  onPress={handleAvatarPress}
                >
                  <Ionicons 
                    name="camera" 
                    size={16} 
                    color="#F4C430" 
                  />
                </TouchableOpacity>
              </View>
              {selectedAvatar && (
                <Text style={styles.avatarChangedText}>New avatar selected</Text>
              )}
            </View>

            <View style={styles.formSection}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Username"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={[styles.input, emailError && styles.inputError]}
                  value={email}
                  onChangeText={handleEmailChange}
                  placeholder="Email"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {emailError && (
                  <Text style={styles.errorText}>Please enter a valid email address</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Phone Number</Text>
                <PhoneInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="912345678"
                />
              </View>

              <View style={styles.buttonGroup}>
                <TouchableOpacity 
                  style={[styles.saveButton, isSavingProfile && styles.saveButtonDisabled]} 
                  onPress={handleSaveProfile}
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? (
                    <View style={styles.saveButtonLoadingContainer}>
                      <ActivityIndicator size="small" color="#333" />
                      <Text style={[styles.saveButtonText, { marginLeft: 8 }]}>Saving...</Text>
                    </View>
                  ) : (
                    <Text style={styles.saveButtonText}>Save</Text>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.cancelButton} onPress={() => setShowEditProfile(false)}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>

            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showChangePassword} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModalContainer}>
            <View style={styles.passwordModalHeader}>
              <View style={styles.placeholder} />
              <Text style={styles.passwordModalTitle}>Change Password</Text>
              <TouchableOpacity 
                onPress={() => setShowChangePassword(false)} 
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.passwordForm}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Current Password</Text>
                <TextInput
                  style={styles.input}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Current Password"
                  secureTextEntry
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>New Password</Text>
                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="New Password"
                  secureTextEntry
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Confirm Password</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirm Password"
                  secureTextEntry
                />
              </View>

              <TouchableOpacity 
                style={[styles.saveButton, isChangingPassword && styles.saveButtonDisabled]} 
                onPress={handleSavePassword}
                disabled={isChangingPassword}
              >
                {isChangingPassword ? (
                  <View style={styles.saveButtonLoadingContainer}>
                    <ActivityIndicator size="small" color="#333" />
                    <Text style={[styles.saveButtonText, { marginLeft: 8 }]}>Changing...</Text>
                  </View>
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      {/* Image Picker Modal */}
      <ImagePickerModal
        visible={showImagePicker}
        onClose={() => setShowImagePicker(false)}
        onTakePhoto={takePicture}
        onChooseFromLibrary={pickImage}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#fff',
    paddingTop: 20,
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
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingBottom: 80, // Space for tab bar
  },
  userSection: {
    backgroundColor: '#F4C430',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    marginRight: 10,
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 100,
    //marginRight: 20,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
  },
  menuSection: {
    paddingTop: 20,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuIconContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuText: {
    fontSize: 16,
    color: '#333',
  },
  signOutSection: {
    paddingHorizontal: 20,
    paddingVertical: 30,
  },
  signOutButton: {
    backgroundColor: '#F4C430',
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 100,
    right: 30,
  },
  fab: {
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
    shadowRadius: 6,
    elevation: 8,
  },
  // Edit Profile Modal Styles
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarChangedText: {
    marginTop: 8,
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '500',
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    left: 80,
    width: 40,
    height: 40,
    borderRadius: 100,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#F4C430',
  },
  formSection: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#F8F9FA',
  },
  inputError: {
    borderColor: '#FF3B30',
    borderWidth: 2,
    backgroundColor: '#FFF5F5',
  },
  errorText: {
    fontSize: 12,
    color: '#FF3B30',
    marginTop: 4,
    marginLeft: 4,
  },
  saveButton: {
    backgroundColor: '#F4C430',
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  saveButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  saveButtonLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#F4C430',
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F4C430',
  },
  // Change Password Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  passwordModalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  passwordModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  passwordModalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  passwordModalContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  passwordForm: {
    padding: 20,
  },
  buttonGroup: {
    marginTop: 32,
  },
  avatarImageInEdit: {
    width: 100,
    height: 100,
    borderRadius: 100,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
});