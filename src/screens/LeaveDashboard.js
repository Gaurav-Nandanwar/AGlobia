import { StyleSheet, Text, View, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import React, { useEffect, useState, useCallback } from 'react';
import Header from '../components/Header';
import AsyncStorage from '@react-native-async-storage/async-storage';

const statusColors = {
  approved: '#2ecc40',
  pending: '#ff9800',
  rejected: '#e53935',
};

const LeaveDashboard = () => {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchLeaves = useCallback(async () => {
    try {
      setError('');
      const employee_id = await AsyncStorage.getItem('employee_id');
      const company_id = await AsyncStorage.getItem('company_id');
      const plant_id = await AsyncStorage.getItem('plant_id');
      if (!employee_id || !company_id || !plant_id) {
        setError('Missing required IDs. Please log in again.');
        setLeaves([]);
        return;
      }
      const url = `https://api.industrynext.in/api/v1/leave/apply-leave?company_id=${company_id}&plant_id=${plant_id}&employee_id=${employee_id}`;
      const response = await fetch(url);
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.leaves)) {
        // Sort by leave_id descending (newest first)
        const sortedLeaves = result.data.leaves.slice().sort((a, b) => b.leave_id - a.leave_id);
        setLeaves(sortedLeaves);
      } else {
        setError('No leave data found.');
        setLeaves([]);
      }
    } catch (err) {
      setError('Failed to load leave data.');
      setLeaves([]);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchLeaves().finally(() => setLoading(false));
  }, [fetchLeaves]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchLeaves();
    setRefreshing(false);
  };

  const renderLeave = ({ item }) => {
    // Calculate days (inclusive)
    const from = new Date(item.from_date);
    const to = new Date(item.to_date);
    const days = Math.max(1, Math.ceil((to - from) / (1000 * 60 * 60 * 24)) + 1);
    return (
      <View style={styles.leaveCard}>
        <Text style={styles.subject}>{item.reason_for_leave}</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Date: </Text>
          <Text style={styles.value}>{item.from_date} to {item.to_date}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Days: </Text>
          <Text style={styles.value}>{days}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Status: </Text>
          <Text style={[styles.status, { color: statusColors[item.status?.toLowerCase()] || '#222' }]}>{item.status}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Plant: </Text>
          <Text style={styles.value}>{item.plant_name}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Header title="Leave Dashboard" />
      {loading ? (
        <ActivityIndicator size="large" color="#007bff" style={{ marginTop: 40 }} />
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <FlatList
          data={leaves}
          keyExtractor={(item) => String(item.leave_id)}
          renderItem={renderLeave}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.emptyText}>No leaves found.</Text>}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
    </View>
  );
};

export default LeaveDashboard;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  listContent: {
    padding: 10,
    paddingTop: 16,
  },
  leaveCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 6,
    alignItems: 'center',
  },
  label: {
    fontSize: 10,
    color: '#555',
    fontWeight: '600',
    minWidth: 60,
  },
  value: {
    fontSize: 10,
    color: '#222',
    fontWeight: '400',
  },
  status: {
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 2,
  },
  subject: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#003366',
    marginBottom: 4,
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    marginTop: 40,
    textAlign: 'center',
  },
  emptyText: {
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 16,
  },
});