import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../theme/tokens';
import { AppTopbar } from '../components/shell/AppTopbar';
import DashboardScreen from '../screens/manager/DashboardScreen';
import PlanificationScreen from '../screens/manager/PlanificationScreen';
import AuditExecutionScreen from '../screens/manager/auditexecutionScreen';
import PolitiquesScreen from '../screens/manager/PolitiquesScreen';
import MissionsScreen from '../screens/manager/MissionsScreen';
import TrackerScreen from '../screens/manager/TrackerScreen';
import CartographieScreen from '../screens/manager/CartographieScreen';
import RapportsListScreen from '../screens/manager/RapportsListScreen';
import EquipesScreen from '../screens/manager/EquipesScreen';
import PerformanceScreen from '../screens/manager/PerformanceScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();
const BG = '#0f172a';
const PRIMARY = TOKENS.COLORS.PRIMARY;
const MUTED = TOKENS.COLORS.SLATE_500;

function DashboardStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="DashboardMain" component={DashboardScreen} options={{ header: () => <AppTopbar title="Dashboard" /> }} />
      <Stack.Screen name="Cartographie" component={CartographieScreen} options={{ header: () => <AppTopbar title="Cartographie" /> }} />
      <Stack.Screen name="Performance" component={PerformanceScreen} options={{ header: () => <AppTopbar title="Parametres" /> }} />
      <Stack.Screen name="Politiques" component={PolitiquesScreen} options={{ header: () => <AppTopbar title="Politiques" /> }} />
    </Stack.Navigator>
  );
}

function MissionsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MissionsMain" component={MissionsScreen} options={{ header: () => <AppTopbar title="Missions" /> }} />
      <Stack.Screen name="AuditExecution" component={AuditExecutionScreen} options={{ header: () => <AppTopbar title="Execution Audit" /> }} />
    </Stack.Navigator>
  );
}

export default function ManagerDrawerNavigator() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: { backgroundColor: BG, borderTopColor: 'rgba(255,255,255,0.06)', borderTopWidth: 1, height: 60, paddingBottom: 6 },
      tabBarActiveTintColor: PRIMARY,
      tabBarInactiveTintColor: MUTED,
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => {
        const icons: Record<string, string> = {
          TabDashboard: focused ? 'grid' : 'grid-outline',
          TabMissions: focused ? 'clipboard' : 'clipboard-outline',
          TabTracker: focused ? 'flash' : 'flash-outline',
          TabPlanification: focused ? 'calendar' : 'calendar-outline',
          TabRapports: focused ? 'bar-chart' : 'bar-chart-outline',
          TabEquipes: focused ? 'people' : 'people-outline',
        };
        return <Ionicons name={icons[route.name] as any ?? 'grid-outline'} size={size} color={color} />;
      },
    })}>
      <Tab.Screen name="TabDashboard" component={DashboardStack} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="TabMissions" component={MissionsStack} options={{ title: 'Missions' }} />
      <Tab.Screen name="TabTracker" component={TrackerScreen} options={{ title: 'Tracker', header: () => <AppTopbar title="Mon Tracker" /> }} />
      <Tab.Screen name="TabPlanification" component={PlanificationScreen} options={{ title: 'Planning', header: () => <AppTopbar title="Planification" /> }} />
      <Tab.Screen name="TabRapports" component={RapportsListScreen} options={{ title: 'Rapports', header: () => <AppTopbar title="Rapports" /> }} />
      <Tab.Screen name="TabEquipes" component={EquipesScreen} options={{ title: 'Equipes', header: () => <AppTopbar title="Equipes" /> }} />
    </Tab.Navigator>
  );
}
