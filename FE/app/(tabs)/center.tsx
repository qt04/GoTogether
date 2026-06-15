import React from 'react';
import { View, StyleSheet } from 'react-native';

export default function CenterScreen() {
  // This is a placeholder screen for the center tab
  return (
    <View style={styles.container}>
      {/* This screen won't be displayed as the tab is just for the floating button */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
});
