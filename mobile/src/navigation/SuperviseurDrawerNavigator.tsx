import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../theme/tokens';
import { AppTopbar } from '../components/shell/AppTopbar';
import SupDashboardScreen from '../screens/superviseur/SupDashboardScreen';
import SupRapportsScreen from '../screens/superviseur/SupRapportsScreen';
import SupActionsScreen from '../screens/superviseur/SupActionsScreen';

const Tab = createBottomTabNavigator();
const BG = '#0f172a';
const PRIMARY = TOKENS.COLORS.PRIMARY;
const MUTED = TOKENS.COLORS.SLATE_500;

export default function SuperviseurDrawerNavigator() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: true,
      tabBarStyle: { backgroundColor: BG, borderTopColor: 'rgba(255,255,255,0.06)', borderTopWidth: 1, height: 60, paddingBottom: 6 },
      tabBarActiveTintColor: PRIMARY,
      tabBarInactiveTintColor: MUTED,
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => {
        const icons: Record<string, string> = { TabSupDashboard: focused ? 'layers' : 'layers-outline', TabSupRapports: focused ? 'stats-chart' : 'stats-chart-outline', TabSupActions: focused ? 'checkbox' : 'checkbox-outline' };
        return <Ionicons name={icons[route.name] as any ?? 'layers-outline'} size={size} color={color} />;
      },
    })}>
      <Tab.Screen name="TabSupDashboard" component={SupDashboardScreen} options={{ title: "Vue ensemble", header: () => <AppTopbar title="Superviseur" /> }} />
      <Tab.Screen name="TabSupRapports" component={SupRapportsScreen} options={{ title: 'Rapports', header: () => <AppTopbar title="Rapports KPIs" /> }} />
      <Tab.Screen name="TabSupActions" component={SupActionsScreen} options={{ title: 'Actions', header: () => <AppTopbar title="Plan Actions" /> }} />
    </Tab.Navigator>
  );
}
