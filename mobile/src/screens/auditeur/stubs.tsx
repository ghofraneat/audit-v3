import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function PlanningScreen() {
  return (
    <View style={styles.container}>
      <Text>Planning Screen</Text>
    </View>
  );
}

export function MesAuditsScreen() {
  return (
    <View style={styles.container}>
      <Text>Mes Audits</Text>
    </View>
  );
}

export function HistoriqueScreen() {
  return (
    <View style={styles.container}>
      <Text>Historique</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});
