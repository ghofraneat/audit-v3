import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useAuthStore } from '../store/auth.store';
import { setAuthFailureHandler } from '../api/authSession';
import AuthNavigator from './AuthNavigator';
import ManagerDrawerNavigator from './ManagerDrawerNavigator';
import AuditeurDrawerNavigator from './AuditeurDrawerNavigator';
import AdminDrawerNavigator from './AdminDrawerNavigator';
import SuperviseurDrawerNavigator from './SuperviseurDrawerNavigator';
import BiometricPrompt from '../screens/auth/BiometricPrompt';
import ChangePasswordScreen from '../screens/auth/ChangePasswordScreen';
import { TOKENS } from '../theme/tokens';

const Stack = createStackNavigator();

function RoleApp() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'ADMIN') return <AdminDrawerNavigator />;
  if (role === 'MANAGER') return <ManagerDrawerNavigator />;
  if (role === 'SUPERVISEUR') return <SuperviseurDrawerNavigator />;
  return <AuditeurDrawerNavigator />;
}

export default function RootNavigator() {
  const { isAuthenticated, isHydrating, user, biometricsEnabled } = useAuthStore();
  const [showBiometrics, setShowBiometrics] = useState(false);

  useEffect(() => {
    void useAuthStore.getState().hydrate();
  }, []);

  useEffect(() => {
    setAuthFailureHandler(() => {
      void useAuthStore.getState().logout();
    });
    return () => setAuthFailureHandler(null);
  }, []);

  useEffect(() => {
    if (isAuthenticated && biometricsEnabled && user && !user.must_change_password) {
      setShowBiometrics(true);
    } else {
      setShowBiometrics(false);
    }
  }, [isAuthenticated, biometricsEnabled, user]);

  if (isHydrating) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : user?.must_change_password ? (
          <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        ) : showBiometrics ? (
          <Stack.Screen name="BiometricAuth">
            {() => <BiometricPrompt onSuccess={() => setShowBiometrics(false)} />}
          </Stack.Screen>
        ) : (
          <Stack.Screen name="App" component={RoleApp} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: TOKENS.COLORS.DARK_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
