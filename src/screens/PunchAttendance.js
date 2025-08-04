import { StyleSheet, Text, View, ScrollView, RefreshControl } from 'react-native';
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';

function formatDate(dateStr) {
  if (!dateStr) return '';
  if (/\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  if (/\d{2}-\d{2}-\d{4}/.test(dateStr)) {
    return dateStr.replace(/-/g, '/');
  }
  return dateStr;
}

function formatTime(timeStr) {
  if (!timeStr) return '';
  if (timeStr.includes('T')) {
    return timeStr.split('T')[1]?.slice(0, 5) || '';
  }
  if (/\d{2}:\d{2}/.test(timeStr)) {
    return timeStr.slice(0, 5);
  }
  return timeStr;
}

const PunchAttendance = () => {
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAttendance = () => {
    setLoading(true);
    fetch('https://api.industrynext.in/api/v1/attendance/')
      .then(res => res.json())
      .then(data => {
        if (data && data.data && Array.isArray(data.data.attendance)) {
          setAttendance(data.data.attendance);
        } else {
          setAttendance([]);
        }
        setLoading(false);
        setRefreshing(false);
      })
      .catch(() => {
        setAttendance([]);
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchAttendance();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAttendance();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f6fa' }}>
      <Header />
      {/* Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Daily Punching Details</Text>
        {/* Table header */}
        <View style={styles.tableHeader}>
          <Text style={[styles.headerCell, { flex: 1.1 }]}>Date</Text>
          <Text style={[styles.headerCell, { flex: 0.9 }]}>Time</Text>
          <Text style={[styles.headerCell, { flex: 1.5 }]}>Remarks</Text>
          <Text style={[styles.headerCell, { flex: 0.8 }]}>In/Out</Text>
        </View>
        {/* Table rows */}
        <ScrollView
          style={{ maxHeight: 400 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {loading ? (
            <Text style={{ textAlign: 'center', marginTop: 20 }}>Loading...</Text>
          ) : attendance.length === 0 ? (
            <Text style={{ textAlign: 'center', marginTop: 20 }}>No data found.</Text>
          ) : (
            attendance.flatMap((item, idx) => {
              const rows = [];
              // In row
              if (item.in_time) {
                rows.push(
                  <View key={idx + '-in'} style={styles.tableRow}>
                    <Text style={[styles.rowCell, { flex: 1.1 }]}>{formatDate(item.date)}</Text>
                    <Text style={[styles.rowCell, { flex: 0.9 }]}>{formatTime(item.in_time)}</Text>
                    <Text style={[styles.rowCell, { flex: 1.5 }]}>{item.remarks || item.plant_name || '--'}</Text>
                    <View style={[styles.rowCell, { flex: 0.8, alignItems: 'center' }]}> 
                      <View style={styles.inBadge}>
                        <Text style={styles.inBadgeText}>In</Text>
                      </View>
                    </View>
                  </View>
                );
              }
              // Out row
              if (item.out_time) {
                rows.push(
                  <View key={idx + '-out'} style={styles.tableRow}>
                    <Text style={[styles.rowCell, { flex: 1.1 }]}>{formatDate(item.date)}</Text>
                    <Text style={[styles.rowCell, { flex: 0.9 }]}>{formatTime(item.out_time)}</Text>
                    <Text style={[styles.rowCell, { flex: 1.5 }]}>{item.remarks || item.plant_name || '--'}</Text>
                    <View style={[styles.rowCell, { flex: 0.8, alignItems: 'center' }]}> 
                      <View style={styles.outBadge}>
                        <Text style={styles.outBadgeText}>Out</Text>
                      </View>
                    </View>
                  </View>
                );
              }
              return rows;
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
};

export default PunchAttendance;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginHorizontal: 12,
    marginTop: 4,
    paddingBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 14,
    marginBottom: 10,
    marginLeft: 14,
    color: '#222',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f7f7f7',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  headerCell: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#222',
    textAlign: 'left',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: '#fff',
  },
  rowCell: {
    fontSize: 15,
    color: '#222',
    textAlign: 'left',
  },
  inBadge: {
    backgroundColor: '#ffd600',
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 36,
  },
  inBadgeText: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 14,
  },
  outBadge: {
    backgroundColor: '#2ecc40',
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 36,
  },
  outBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});