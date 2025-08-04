import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './src/screens/LoginScreen';
import DrawerNavigator from './src/navigation/DrawerNavigator';
import SelectCompanyScreen from './src/screens/SelectCompanyScreen';
import 'react-native-gesture-handler';
import { AuthProvider } from './src/context/AuthContext';
import { UserProvider } from './src/context/UserContext';
import useLocationPermission from './src/hooks/useLocationPermission';
import { useState, useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Stack = createNativeStackNavigator();

const App = () => {
  useLocationPermission(); // 👈 trigger on app start
  const [initialRoute, setInitialRoute] = useState<string | undefined>(undefined);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const employee_id = await AsyncStorage.getItem('employee_id');
      const company_id = await AsyncStorage.getItem('company_id');
      const plant_id = await AsyncStorage.getItem('plant_id');
      if (employee_id && company_id && plant_id) {
        setInitialRoute('Dashboard');
      } else {
        setInitialRoute('Login');
      }
      setCheckingSession(false);
    };
    checkSession();
  }, []);

  if (checkingSession || !initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#5F83C7" />
      </View>
    );
  }

  return (
    <AuthProvider>
      <UserProvider>
        <NavigationContainer>
          <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
            <Stack.Screen name="SelectCompany" component={SelectCompanyScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Dashboard" component={DrawerNavigator} />
          </Stack.Navigator>
        </NavigationContainer>
      </UserProvider>
    </AuthProvider>
  );
};

export default App;
