import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../theme/tokens';
import { AppTopbar } from '../components/shell/AppTopbar';
import PlanningScreen from '../screens/auditeur/PlanningScreen';
import MesAuditsScreen from '../screens/auditeur/MesAuditsScreen';
import ActionsScreen from '../screens/auditeur/ActionsScreen';
import RapportsAuditeurScreen from '../screens/auditeur/RapportsAuditeurScreen';
import AuditBotScreen from '../screens/auditeur/AuditBotScreen';
import AuditExecutionScreen from '../screens/auditeur/AuditExecutionScreen';
import ActionDetailScreen from '../screens/auditeur/ActionDetailScreen';
import RapportDetailScreen from '../screens/auditeur/RapportDetailScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();
const BG = '#0f172a';
const PRIMARY = TOKENS.COLORS.PRIMARY;
const MUTED = TOKENS.COLORS.SLATE_500;

function PlanningStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="PlanningMain" component={PlanningScreen} options={{ header: () => <AppTopbar title="Mon Planning" /> }} />
      <Stack.Screen name="AuditExecution" component={AuditExecutionScreen} options={{ header: () => <AppTopbar title="Execution Audit" /> }} />
    </Stack.Navigator>
  );
}

function AuditsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MesAuditsMain" component={MesAuditsScreen} options={{ header: () => <AppTopbar title="Mes Audits" /> }} />
      <Stack.Screen name="RapportDetail" component={RapportDetailScreen} options={{ header: () => <AppTopbar title="Rapport" /> }} />
    </Stack.Navigator>
  );
}

function ActionsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ActionsMain" component={ActionsScreen} options={{ header: () => <AppTopbar title="Mes Actions" /> }} />
      <Stack.Screen name="ActionDetail" component={ActionDetailScreen} options={{ header: () => <AppTopbar title="Detail Action" /> }} />
    </Stack.Navigator>
  );
}

export default function AuditeurDrawerNavigator() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: { backgroundColor: BG, borderTopColor: 'rgba(255,255,255,0.06)', borderTopWidth: 1, height: 60, paddingBottom: 6 },
      tabBarActiveTintColor: PRIMARY,
      tabBarInactiveTintColor: MUTED,
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarIcon: ({ color, size, focused }) => {
        const icons: Record<string, string> = { TabPlanning: focused ? 'calendar' : 'calendar-outline', TabAudits: focused ? 'list' : 'list-outline', TabActions: focused ? 'checkbox' : 'checkbox-outline', TabRapports: focused ? 'stats-chart' : 'stats-chart-outline', TabBot: focused ? 'sparkles' : 'sparkles-outline' };
        return <Ionicons name={icons[route.name] as any ?? 'calendar-outline'} size={size} color={color} />;
      },
    })}>
      <Tab.Screen name="TabPlanning" component={PlanningStack} options={{ title: 'Planning' }} />
      <Tab.Screen name="TabAudits" component={AuditsStack} options={{ title: 'Audits' }} />
      <Tab.Screen name="TabActions" component={ActionsStack} options={{ title: 'Actions' }} />
      <Tab.Screen name="TabRapports" component={RapportsAuditeurScreen} options={{ title: 'Rapports', header: () => <AppTopbar title="Rapports" /> }} />
      <Tab.Screen name="TabBot" component={AuditBotScreen} options={{ title: 'AuditBot', header: () => <AppTopbar title="AuditBot IA" /> }} />
    </Tab.Navigator>
  );
}
