import Geolocation from '@react-native-community/geolocation';
import axios from 'axios';
import { PermissionsAndroid, Platform, Alert } from 'react-native';

// Call this function to send location to the backend
export const sendLocationToDB = async (userId) => {
  // Request permission before getting location (Android only)
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message: 'This app needs access to your location.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert('Permission Required', 'Location permission is required to use this feature.');
        throw new Error('Location permission denied');
      }
    } catch (err) {
      Alert.alert('Permission Error', 'Failed to request location permission.');
      throw err;
    }
  }
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const now = new Date();
          const hh = String(now.getHours()).padStart(2, '0');
          const mm = String(now.getMinutes()).padStart(2, '0');
          const ss = String(now.getSeconds()).padStart(2, '0');
          const time = `${hh}:${mm}:${ss}`;
          // Print location and time in console
          console.log(`Location sent: lat=${latitude}, lon=${longitude}, time=${time}`);
          // TODO: Replace with your actual API endpoint
          const response = await axios.post('https://your-api-endpoint.com/location', {
            userId,
            latitude,
            longitude,
            time,
          });
          resolve(response.data);
        } catch (error) {
          reject(error);
        }
      },
      (error) => {
        console.log('Geolocation error:', error);
        if (error && error.code === 3) { // 3 = TIMEOUT
          Alert.alert('Location Timeout', 'Unable to fetch your location. Please ensure GPS is enabled and try again.');
        } else if (error && error.code === 1) { // 1 = PERMISSION_DENIED
          Alert.alert('Location Permission Denied', 'Location permission was denied. Please enable it in settings.');
        } else {
          Alert.alert('Location Error', error.message || 'Failed to get location.');
        }
        reject(error);
      },
      {
        enableHighAccuracy: false,
        timeout: 20000, // 20 seconds
        maximumAge: 60000, // 1 minute
        forceRequestLocation: true, // if supported by library
        showLocationDialog: true,   // if supported by library
      }
    );
  });
};
