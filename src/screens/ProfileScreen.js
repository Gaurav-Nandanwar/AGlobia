import {
  StyleSheet,
  Text,
  View,
  Image,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import React, { useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Default image that's always valid
const PLACEHOLDER_IMAGE = 'https://randomuser.me/api/portraits/men/75.jpg';

// Helper to format date as dd-mm-yyyy
const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

// Returns a valid image source object if URI is safe, else null
const getSafeImageSource = (uri) => {
  // Early exit if null/undefined
  if (uri == null) return null;
  // Coerce to string in case of numbers, etc.
  const uriStr = String(uri);
  // Check if it looks like a valid web url
  if (!uriStr.startsWith('http') && !uriStr.startsWith('https')) return null;
  return { uri: uriStr.trim() };
};

export default function ProfileScreen() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      setError('');
      const employee_id = await AsyncStorage.getItem('employee_id');
      if (!employee_id) {
        setError('No employee ID found. Please log in again.');
        setProfile(null);
        return;
      }
      const response = await fetch(
        `https://api.industrynext.in/api/v1/manpower/?employee_id=${employee_id}`,
      );
      const result = await response.json();
      if (result?.data) {
        setProfile(result.data);
      } else {
        setError('Profile data not found.');
        setProfile(null);
      }
    } catch (err) {
      setError('Failed to load profile.');
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchProfile().finally(() => setLoading(false));
  }, [fetchProfile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
  };

  // Always use a valid image source
  const imageSource =
    getSafeImageSource(profile?.upload_profile_image) ||
    getSafeImageSource(PLACEHOLDER_IMAGE);

  return (
    <View style={styles.container}>
      <View style={styles.customHeader}>
        <Text style={styles.customHeaderTitle}>Profile</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color="#007bff" style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : profile ? (
          <View style={styles.profileCard}>
            {imageSource ? (
              <Image source={imageSource} style={styles.profileImage} />
            ) : (
              <View style={styles.profileImageFallback} />
            )}
            <Text style={styles.name}>{profile.employee_name || '-'}</Text>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Email: </Text>
              <Text style={styles.value}>{profile.email || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Phone: </Text>
              <Text style={styles.value}>{profile.mobile_number || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Department: </Text>
              <Text style={styles.value}>{profile.department_name || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Designation: </Text>
              <Text style={styles.value}>{profile.designation_name || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Address: </Text>
              <Text style={styles.value}>{profile.address || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Blood Group: </Text>
              <Text style={styles.value}>{profile.bloodgroup || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>DOB: </Text>
              <Text style={styles.value}>{formatDate(profile.dateofbirth) || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>DOJ: </Text>
              <Text style={styles.value}>{formatDate(profile.dateofjoining) || '-'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.label}>Role: </Text>
              <Text style={styles.value}>{profile.role || '-'}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#5F83C7',
    elevation: 4,
  },
  customHeaderTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginLeft: 10,
  },
  scrollContent: {
    alignItems: 'center',
    paddingVertical: 32,
    flexGrow: 1,
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    width: 340,
    marginBottom: 30,
  },
  profileImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#007bff',
    backgroundColor: '#eee',
  },
  profileImageFallback: {
    width: 90,
    height: 90,
    borderRadius: 45,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#007bff',
    backgroundColor: '#eee',
  },
  name: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#003366',
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
    width: '100%',
    maxWidth: 300,
  },
  label: {
    fontSize: 15,
    color: '#555',
    fontWeight: '600',
    minWidth: 110,
  },
  value: {
    fontSize: 15,
    color: '#222',
    fontWeight: '400',
    flexShrink: 1,
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    marginTop: 40,
    textAlign: 'center',
  },
});
