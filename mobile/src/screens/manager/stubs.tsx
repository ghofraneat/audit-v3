import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function DashboardScreen() {
  return (
    <View style={styles.container}>
      <Text>Manager Dashboard</Text>
    </View>
  );
}

export function MissionsScreen() {
  return (
    <View style={styles.container}>
      <Text>Missions Screen</Text>
    </View>
  );
}

export function PolitiquesScreen() {
  return (
    <View style={styles.container}>
      <Text>Politiques Screen</Text>
    </View>
  );
}

export function HeatmapScreen() {
  return (
    <View style={styles.container}>
      <Text>Machine Heatmap</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});
