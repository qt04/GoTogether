import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  SafeAreaView,
  ScrollView,
  Keyboard,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthService } from '../services/authService';
import { validateEmail, validateRequired } from '../utils/validation';
import { useAlert } from '../components/CustomAlertContext';

export default function LoginScreen() {
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const isMountedRef = useRef(true);
  const loginTimeoutRef = useRef<number | null>(null);

  const { showAlert } = useAlert();

  // Cleanup function to prevent state updates on unmounted component
  // useEffect(() => {
  //   isMountedRef.current = true;
    
  //   return () => {
  //     isMountedRef.current = false;
  //     if (loginTimeoutRef.current) {
  //       clearTimeout(loginTimeoutRef.current);
  //       loginTimeoutRef.current = null;
  //     }
  //     setIsLoading(false);
  //     setAlertVisible(false);
  //   };
  // }, []);

  // const showAlert = (title: string, message: string, type: 'info' | 'success' | 'error' | 'warning', buttons?: Array<{text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive'}>) => {
  //   if (!isMountedRef.current) {
  //     return;
  //   }
    
  //   // Dismiss keyboard first to prevent conflicts
  //   Keyboard.dismiss();
    
  //   setAlertConfig({ title, message, type, buttons });
  //   setAlertVisible(true);
  // };

  const handleLogin = async () => {
    // Prevent multiple submissions and unmounted component updates
    if (isLoading || !isMountedRef.current) return;
    
    try {
      // Clear any existing timeout
      if (loginTimeoutRef.current) {
        clearTimeout(loginTimeoutRef.current);
        loginTimeoutRef.current = null;
      }
      
      // Dismiss keyboard to prevent UI jumping
      Keyboard.dismiss();
      
      // Validation
      const emailOrUsernameValidation = validateRequired(emailOrUsername, 'Email or Username');
      if (!emailOrUsernameValidation.isValid) {
        showAlert({
          title: 'Error',
          message: emailOrUsernameValidation.message!,
          type: 'error'
        });
        return;
      }

      // Check if input is email format or username (no strict email validation required)
      // Backend will handle both email and username login

      const passwordValidation = validateRequired(password, 'Password');
      if (!passwordValidation.isValid) {
        showAlert({
          title: 'Error',
          message: passwordValidation.message!,
          type: 'error'
        });
        return;
      }
      
      setIsLoading(true);
      
      // Add timeout to prevent indefinite loading
      loginTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setIsLoading(false);
          showAlert({
            title: 'Timeout',
            message: 'Request timed out. Please try again.',
            type: 'error'
          });
        }
      }, 15000); // 15 second timeout
      
      try {
        // BE expects username field but accepts both email and username
        const response = await AuthService.login({
          username: emailOrUsername, // BE LoginDto uses username field for both email and username
          password: password
        });
        
        // Clear timeout on success
        if (loginTimeoutRef.current) {
          clearTimeout(loginTimeoutRef.current);
          loginTimeoutRef.current = null;
        }
        
        // Check if component is still mounted
        if (!isMountedRef.current) return;
        
        // Check if response is valid
        if (!response || !response.data || !response.data.tokens) {
          throw new Error('Invalid response from server');
        }
        
        // Small delay to prevent UI jumping
        setTimeout(() => {
          if (isMountedRef.current) {
            router.replace('/(tabs)');
          }
        }, 100);
        
      } catch (loginError) {
        // Clear timeout on error
        if (loginTimeoutRef.current) {
          clearTimeout(loginTimeoutRef.current);
          loginTimeoutRef.current = null;
        }
        
        // Check if component is still mounted
        if (!isMountedRef.current) return;
        
        // Better error message handling
        let errorMessage = 'Login failed. Please try again.';
        
        if (loginError instanceof Error) {
          // Handle specific error messages from backend
          if (loginError.message.includes('401') || loginError.message.toLowerCase().includes('unauthorized')) {
            errorMessage = 'Invalid email or password. Please check your credentials.';
          } else if (loginError.message.includes('400')) {
            errorMessage = 'Invalid request. Please check your input.';
          } else if (loginError.message.includes('500')) {
            errorMessage = 'Server error. Please try again later.';
          } else if (loginError.message.includes('network') || loginError.message.includes('fetch')) {
            errorMessage = 'Network error. Please check your internet connection.';
          } else {
            errorMessage = loginError.message || 'Unknown error occurred';
          }
        } else {
          errorMessage = String(loginError) || 'Unknown error occurred';
        }
        
        showAlert({
          title: 'Login Failed',
          message: errorMessage,
          type: 'error'
        });
      }
    } catch (outerError) {
      // This should catch any errors in the validation or setup phase
      //console.error('Outer login error:', outerError);
      if (isMountedRef.current) {
        showAlert({
          title: 'Error',
          message: 'An unexpected error occurred. Please try again.',
          type: 'error'
        });
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }; 

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Sign in</Text>
            <Text style={styles.subtitle}>Hi, Let's plan your next trip now!</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email or Username</Text>
              <TextInput
                style={styles.input}
                value={emailOrUsername}
                onChangeText={setEmailOrUsername}
                placeholder="Enter your email or username"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity 
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons 
                    name={showPassword ? 'eye-off' : 'eye'} 
                    size={20} 
                    color="#999" 
                  />
                </TouchableOpacity>
              </View>
              <TouchableOpacity 
                style={styles.forgotPassword}
                onPress={() => router.push('/forgotPassword')}
              >
                <Text style={styles.forgotPasswordText}>Forgot Password</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity 
              style={[styles.loginButton, isLoading && styles.loginButtonDisabled]} 
              onPress={handleLogin}
              disabled={isLoading}
            >
              <Text style={styles.loginButtonText}>
                {isLoading ? 'Signing in...' : 'Sign in'}
              </Text>
            </TouchableOpacity>

            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => router.push('/register')}>
                <Text style={styles.signupLink}>Sign up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
      
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: '100%',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  form: {
    width: '100%',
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
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    backgroundColor: '#F8F9FA',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  eyeIcon: {
    paddingHorizontal: 16,
  },
  forgotPassword: {
    alignItems: 'flex-end',
    marginTop: 8,
  },
  forgotPasswordText: {
    color: '#666',
    fontSize: 14,
  },
  loginButton: {
    backgroundColor: '#F4C430',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  loginButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  loginButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
  orText: {
    textAlign: 'center',
    color: '#666',
    marginBottom: 20,
    fontSize: 14,
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 30,
  },
  socialButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupText: {
    color: '#666',
    fontSize: 14,
  },
  signupLink: {
    color: '#F4C430',
    fontSize: 14,
    fontWeight: '600',
  },
});