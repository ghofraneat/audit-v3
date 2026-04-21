import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../theme/tokens';
import { AppTopbar } from '../components/shell/AppTopbar';
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminDemandesScreen from '../screens/admin/AdminDemandesScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';

const Tab = createBottomTabNavigator();
const BG = '#0f172a';
const PRIMARY = TOKENS.COLORS.PRIMARY;
const MUTED = TOKENS.COLORS.SLATE_500;

export default function AdminDrawerNavigator() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: true,
      tabBarStyle: { backgroundColor: BG, borderTopColor: 'rgba(255,255,255,0.06)', borderTopWidth: 1, height: 60, paddingBottom: 6 },
      tabBarActiveTintColor: PRIMARY,
      tabBarInactiveTintColor: MUTED,
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => {
        const icons: Record<string, string> = { TabAdminDashboard: focused ? 'layers' : 'layers-outline', TabDemandes: focused ? 'mail-unread' : 'mail-unread-outline', TabUsers: focused ? 'people' : 'people-outline', TabSettings: focused ? 'settings' : 'settings-outline' };
        return <Ionicons name={icons[route.name] as any ?? 'layers-outline'} size={size} color={color} />;
      },
    })}>
      <Tab.Screen name="TabAdminDashboard" component={AdminDashboardScreen} options={{ title: "Vue ensemble", header: () => <AppTopbar title="Administration" /> }} />
      <Tab.Screen name="TabDemandes" component={AdminDemandesScreen} options={{ title: 'Demandes', header: () => <AppTopbar title="Demandes" /> }} />
      <Tab.Screen name="TabUsers" component={AdminUsersScreen} options={{ title: 'Utilisateurs', header: () => <AppTopbar title="Utilisateurs" /> }} />
      <Tab.Screen name="TabSettings" component={AdminSettingsScreen} options={{ title: 'Parametres', header: () => <AppTopbar title="Parametres" /> }} />
    </Tab.Navigator>
  );
}
