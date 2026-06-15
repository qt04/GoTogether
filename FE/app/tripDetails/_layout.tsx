import { Stack } from 'expo-router';
import { Platform, StatusBar, View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import CustomTabBar from '@/components/CustomTabBar';
import { router } from 'expo-router';

export default function TripDetailsLayout() {
  
  useFocusEffect(
    React.useCallback(() => {
      // Ensure consistent status bar behavior on focus
      if (Platform.OS === 'android') {
        StatusBar.setBarStyle('dark-content');
        StatusBar.setBackgroundColor('#ffffff', true);
      }
    }, [])
  );

  return (
    <View style={styles.container}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
      
      {/* Custom Tab Bar - Shared across all tripDetails screens */}
      <View style={styles.tabBarContainer}>
        <CustomTabBar 
          state={{
            routes: [
              { key: 'index', name: 'index' },
              { key: 'trips', name: 'trips' },
              { key: 'center', name: 'center' },
              { key: 'map', name: 'map' },
              { key: 'profile', name: 'profile' }
            ],
            index: -1,
            routeNames: ['index', 'trips', 'center', 'map', 'profile'],
            key: 'tab',
            type: 'tab',
            stale: false as const
          } as any}
          descriptors={{
            'index': { options: { title: 'Home', tabBarIcon: ({ color, focused }: any) => <Ionicons size={24} name={focused ? 'home' : 'home-outline'} color={color} /> } },
            'trips': { options: { title: 'Trips', tabBarIcon: ({ color, focused }: any) => <Ionicons size={24} name={focused ? 'earth' : 'earth-outline'} color={color} /> } },
            'center': { options: { title: '', tabBarIcon: () => null } },
            'map': { options: { title: 'Map', tabBarIcon: ({ color, focused }: any) => <Ionicons size={24} name={focused ? 'bookmark' : 'bookmark-outline'} color={color} /> } },
            'profile': { options: { title: 'Profile', tabBarIcon: ({ color, focused }: any) => <Ionicons size={24} name={focused ? 'person' : 'person-outline'} color={color} /> } }
          } as any}
          navigation={{
            emit: () => ({ defaultPrevented: false }),
            navigate: (routeName: string) => {
              // Use expo-router to navigate to tabs
              switch(routeName) {
                case 'index':
                  router.push('/(tabs)');
                  break;
                case 'trips':
                  router.push('/(tabs)/trips');
                  break;
                case 'map':
                  router.push('/(tabs)/map');
                  break;
                case 'profile':
                  router.push('/(tabs)/profile');
                  break;
                default:
                  router.push('/(tabs)');
              }
            }
          } as any}
          insets={{ top: 0, right: 0, bottom: 0, left: 0 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
  },
});