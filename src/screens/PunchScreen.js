import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, FlatList, View, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import axios from 'axios';

const PunchScreen = () => {
  // Function to fetch live tracking history
  const fetchLiveTracking = async (employee_id, company_id, plant_id, date) => {
    try {
      const params = new URLSearchParams({
        company_id: company_id || 0,
        plant_id: plant_id || 0,
        employee_id: employee_id || 0,
        date: date || getTodayDate(),
      }).toString();
      const res = await axios.get(`https://api.industrynext.in/api/v1/live_tracking/get?${params}`);
      if (res.data && res.data.data && Array.isArray(res.data.data.live_tracking)) {
        setLocationHistory(res.data.data.live_tracking);
      }
    } catch (err) {
      // Optionally handle error
    }
  };
  // State for timer, in/out time, and button status
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [inTime, setInTime] = useState('');
  const [outTime, setOutTime] = useState('');
  const [totalHours, setTotalHours] = useState('00:00:00');
  const intervalRef = useRef(null);
  const locationIntervalRef = useRef(null);
  const [location, setLocation] = useState({ latitude: '', longitude: '' });
  const [locationHistory, setLocationHistory] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Helper to get current date in YYYY-MM-DD
  const getTodayDate = () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Helper to get current time in HH:mm:ss
  const getCurrentTime = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };

  // Helper to get location (promise)
  const getLocation = () => {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => {
          resolve({ latitude: '', longitude: '' }); // fallback to empty
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    });
  };

  // Helper to send attendance POST
  const sendAttendance = async (params) => {
    try {
      await axios.post('https://api.industrynext.in/api/v1/attendance/', params);
    } catch (err) {
      // Optionally handle error
    }
  };

  // Function to send live tracking data
  const sendLiveTracking = async (params) => {
    try {
      await axios.post('https://api.industrynext.in/api/v1/live_tracking/create', params);
    } catch (err) {
      // Optionally handle error
    }
  };

  // Function to handle "In Time" button press
  const handleInTime = async () => {
    if (isActive) return; // Already started
    clearInterval(intervalRef.current);
    clearInterval(locationIntervalRef.current);
    setIsActive(true);
    setOutTime('');
    setSeconds(0);
    setLocationHistory([]); // Reset location history on new punch
    const inTimeVal = getCurrentTime();
    setInTime(inTimeVal);

    // Get IDs from AsyncStorage
    const [employee_id, company_id, plant_id] = await Promise.all([
      AsyncStorage.getItem('employee_id'),
      AsyncStorage.getItem('company_id'),
      AsyncStorage.getItem('plant_id'),
    ]);
    const date = getTodayDate();
    const attendance_status = 'present';
    const device_name = 'mobile';
    const in_time = inTimeVal;
    const out_time = '';
    const time = inTimeVal;
    // Get location
    const loc = await getLocation();
    setLocation(loc);
    // Log in time and location
    console.log(`[IN TIME] in_time: ${in_time}, location: lat=${loc.latitude}, lon=${loc.longitude}, time=${time}`);
    // Send initial attendance
    await sendAttendance({
      company_id,
      plant_id,
      employee_id,
      date,
      in_time,
      out_time,
      attendance_status,
      device_name,
      longitude: String(loc.longitude),
      latitude: String(loc.latitude),
      time,
    });
    // Send initial live tracking
    await sendLiveTracking({
      company_id: company_id || 0,
      plant_id: plant_id || 0,
      employee_id: employee_id || 0,
      date,
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      time,
    });
    await fetchLiveTracking(employee_id, company_id, plant_id, date);
    Alert.alert('Success', 'In Time punched successfully!');

    // Start timer
    intervalRef.current = setInterval(() => {
      setSeconds((prevSeconds) => prevSeconds + 1);
    }, 1000);

    // Start location sending every 1 minute
    locationIntervalRef.current = setInterval(async () => {
      const nowTime = getCurrentTime();
      const locNow = await getLocation();
      setLocation(locNow);
      // Send live tracking
      await sendLiveTracking({
        company_id: company_id || 0,
        plant_id: plant_id || 0,
        employee_id: employee_id || 0,
        date: getTodayDate(),
        latitude: String(locNow.latitude),
        longitude: String(locNow.longitude),
        time: nowTime,
      });
      await fetchLiveTracking(employee_id, company_id, plant_id, getTodayDate());
    }, 60 * 1000); // every 1 minute
  };

  // Function to handle "Out Time" button press
  const handleOutTime = async () => {
    if (!isActive) return; // Not started yet
    setIsActive(false);
    clearInterval(intervalRef.current);
    clearInterval(locationIntervalRef.current);
    const outTimeVal = getCurrentTime();
    setOutTime(outTimeVal);

    // Get IDs from AsyncStorage
    const [employee_id, company_id, plant_id] = await Promise.all([
      AsyncStorage.getItem('employee_id'),
      AsyncStorage.getItem('company_id'),
      AsyncStorage.getItem('plant_id'),
    ]);
    const date = getTodayDate();
    const attendance_status = 'present';
    const device_name = 'mobile';
    const in_time = inTime;
    const out_time = outTimeVal;
    const time = outTimeVal;
    // Get location
    const loc = await getLocation();
    setLocation(loc);
    // Log out time and location
    console.log(`[OUT TIME] out_time: ${out_time}, location: lat=${loc.latitude}, lon=${loc.longitude}, time=${time}`);
    // Send out attendance
    await sendAttendance({
      company_id,
      plant_id,
      employee_id,
      date,
      in_time,
      out_time,
      attendance_status,
      device_name,
      longitude: String(loc.longitude),
      latitude: String(loc.latitude),
      time,
    });
    // Optionally send a final live tracking point
    await sendLiveTracking({
      company_id: company_id || 0,
      plant_id: plant_id || 0,
      employee_id: employee_id || 0,
      date,
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      time,
    });
    await fetchLiveTracking(employee_id, company_id, plant_id, date);
    Alert.alert('Success', 'Out Time punched successfully!');
  };

  // Format seconds to HH:MM:SS
  const formatTime = (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  // Update total hours counter
  // Fetch location history on mount
  useEffect(() => {
    (async () => {
      const [employee_id, company_id, plant_id] = await Promise.all([
        AsyncStorage.getItem('employee_id'),
        AsyncStorage.getItem('company_id'),
        AsyncStorage.getItem('plant_id'),
      ]);
      await fetchLiveTracking(employee_id, company_id, plant_id, getTodayDate());
    })();
  }, []);
  useEffect(() => {
    setTotalHours(formatTime(seconds));
  }, [seconds]);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      clearInterval(intervalRef.current);
      clearInterval(locationIntervalRef.current);
    };
  }, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>Punch Screen</Text>
      </View>


      {/* Punch Info Box */}
      <View style={styles.punchInfoBox}>
        {/* In Time & Out Time Display */}
        <View style={styles.timeDisplayRow}>
          <Text style={inTime ? styles.timeTextActive : styles.timePlaceholder}>
            {inTime ? `In: ${inTime}` : 'In: --:--:--'}
          </Text>
          <Text style={outTime ? styles.timeTextActive : styles.timePlaceholder}>
            {outTime ? `Out: ${outTime}` : 'Out: --:--:--'}
          </Text>
        </View>

        {/* Total Hours Counter in blue box */}
        <View style={styles.totalHoursBox}>
          <Text style={styles.totalHoursLabelBox}>Total Hours</Text>
          <Text style={styles.totalHoursBoxText}>{totalHours}</Text>
        </View>

        {/* In Time & Out Time Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={{...styles.button, backgroundColor: '#4CAF50'}}
            onPress={handleInTime}
            disabled={isActive}>
            <Text style={styles.buttonText}>In Time</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{...styles.button, backgroundColor: '#F44336'}}
            onPress={handleOutTime}
            disabled={!isActive}>
            <Text style={styles.buttonText}>Out Time</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Location History */}
      <View style={styles.locationHistoryContainer}>
        <Text style={styles.locationHistoryTitle}>Location History</Text>
        <FlatList
          data={[...locationHistory].reverse().filter(item => item.latitude && item.longitude)}
          keyExtractor={item => item.tracking_id ? item.tracking_id.toString() : Math.random().toString()}
          renderItem={({ item }) => (
            <View style={styles.locationHistoryItem}>
              <View style={styles.locationTimeBox}>
                <Text style={styles.locationTimeText}>{item.time}</Text>
              </View>
              <View style={styles.locationCoordsBox}>
                <Text style={[styles.locationCoordsText, {fontWeight: 'bold'}]}>Date: {item.date || getTodayDate()}</Text>
                <Text style={styles.locationCoordsText}>Lat: {item.latitude}</Text>
                <Text style={styles.locationCoordsText}>Lon: {item.longitude}</Text>
              </View>
            </View>
          )}
          showsVerticalScrollIndicator={true}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            const [employee_id, company_id, plant_id] = await Promise.all([
              AsyncStorage.getItem('employee_id'),
              AsyncStorage.getItem('company_id'),
              AsyncStorage.getItem('plant_id'),
            ]);
            await fetchLiveTracking(employee_id, company_id, plant_id, getTodayDate());
            setRefreshing(false);
          }}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  punchInfoBox: {
    backgroundColor: '#F5F7FB',
    borderRadius: 16,
    marginHorizontal: 8,
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    shadowColor: '#1976D2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
    elevation: 3,
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#5F83C7',
    elevation: 4,
  },
  headerText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginLeft: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
    marginTop: 16,
  },
  button: {
    padding: 15,
    borderRadius: 8,
    width: 120,
    alignItems: 'center',
    // Add shadow for iOS
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    // Add elevation for Android
    elevation: 5,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  timeDisplayRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8, // Decreased gap
    marginTop: 8,
  },
  timeTextActive: {
    fontSize: 18,
    color: '#1976D2',
    fontWeight: 'bold',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  timePlaceholder: {
    fontSize: 16,
    color: '#999',
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  totalHoursBox: {
    alignItems: 'center',
    marginHorizontal: 53,
    backgroundColor: '#1976D2',
    borderRadius: 13,
    paddingVertical: 14,
    paddingHorizontal: 26,
    marginTop: 8, // Decreased gap
    shadowColor: '#1976D2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 5,
  },
  totalHoursLabelBox: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5,
    letterSpacing: 1,
  },
  totalHoursBoxText: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 2,
  },
  locationHistoryContainer: {
    marginTop: 14,
    marginHorizontal: 8,
    backgroundColor: '#F5F7FB',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 4,
    shadowColor: '#1976D2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
    height: 350,
  },
  locationHistoryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1976D2',
    marginBottom: 10,
    letterSpacing: 1,
    alignSelf: 'center',
  },
  locationHistoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    borderRadius: 10,
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 18,
    shadowColor: '#1976D2',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
    elevation: 1,
    width: '98%',
    alignSelf: 'center',
    minHeight: 44,
    maxHeight: 52,
  },
  locationTimeBox: {
    backgroundColor: '#1976D2',
    borderRadius: 7,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginRight: 16,
  },
  locationTimeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
    letterSpacing: 1,
  },
  locationCoordsBox: {
    flex: 1,
  },
  locationCoordsText: {
    color: '#1976D2',
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
});

export default PunchScreen;
