import { StyleSheet, Text, View, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import React, { useState, useEffect } from 'react';
import Header from '../components/Header';

const years = ['2025-26', '2024-25', '2023-24'];
const months = ['Jan-25','Feb-25','Mar-25','Apr-25','May-25','Jun-25','Jul-25','Aug-25','Sep-25','Oct-25','Nov-25','Dec-25'];
const monthNames = {
  'Jan-25': 'January',
  'Feb-25': 'February',
  'Mar-25': 'March',
  'Apr-25': 'April',
  'May-25': 'May',
  'Jun-25': 'June',
  'Jul-25': 'July',
  'Aug-25': 'August',
  'Sep-25': 'September',
  'Oct-25': 'October',
  'Nov-25': 'November',
  'Dec-25': 'December',
};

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
    return timeStr.split('T')[1]?.slice(0, 8) || '';
  }
  if (/\d{2}:\d{2}/.test(timeStr)) {
    return timeStr;
  }
  return timeStr;
}

function parseTimeTo24Hour(timeStr) {
  if (!timeStr) return null;
  // Handle ISO (T) format
  if (timeStr.includes('T')) {
    timeStr = timeStr.split('T')[1]?.slice(0, 8) || '';
  }
  // Handle 24-hour
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
    const [h, m, s = '0'] = timeStr.split(':');
    return [parseInt(h, 10), parseInt(m, 10), parseInt(s, 10)];
  }
  // Handle 12-hour AM/PM
  const ampmMatch = timeStr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap][Mm])$/);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = parseInt(ampmMatch[2], 10);
    const s = parseInt(ampmMatch[3] || '0', 10);
    const ampm = ampmMatch[4].toUpperCase();
    if (ampm === 'PM' && h !== 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return [h, m, s];
  }
  return null;
}

function getHoursWorked(inTime, outTime) {
  if (!inTime || !outTime) return '--';
  const inParts = parseTimeTo24Hour(inTime);
  const outParts = parseTimeTo24Hour(outTime);
  if (!inParts || !outParts) return '--';
  const [inH, inM, inS = 0] = inParts;
  const [outH, outM, outS = 0] = outParts;
  let inSeconds = inH * 3600 + inM * 60 + inS;
  let outSeconds = outH * 3600 + outM * 60 + outS;
  let diff = outSeconds - inSeconds;
  if (diff < 0) diff += 24 * 3600;
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

const Attendance = () => {
  // Default to current month
  const now = new Date();
  const defaultMonth = months[now.getMonth()];
  const [selectedYear, setSelectedYear] = useState(years[0]);
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [yearDropdown, setYearDropdown] = useState(false);
  const [monthDropdown, setMonthDropdown] = useState(false);
  const [attendanceData, setAttendanceData] = useState([]);
  const [summary, setSummary] = useState({ total: 0, attendance: 0, weeklyOff: 0, leaves: 0, paidHoliday: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAttendance = () => {
    setLoading(true);
    fetch('https://api.industrynext.in/api/v1/attendance/')
      .then(res => res.json())
      .then(data => {
        if (data && data.data && Array.isArray(data.data.attendance)) {
          // Filter by selectedYear and selectedMonth
          const att = data.data.attendance.filter(item => {
            let date = item.date;
            let m = '';
            let y = '';
            
            if (/\d{4}-\d{2}-\d{2}/.test(date)) {
              const [yy, mm] = date.split('-');
              m = mm;
              y = yy; // Full year for comparison
            } else if (/\d{2}-\d{2}-\d{4}/.test(date)) {
              const [ , mm, yyyy] = date.split('-');
              m = mm;
              y = yyyy; // Full year for comparison
            } else {
              return false;
            }
            
            // Extract year and month from selectedYear and selectedMonth
            const selectedYearFull = selectedYear.split('-')[0]; // Get first part of "2025-26" -> "2025"
            const selectedMonthNum = months.indexOf(selectedMonth) + 1;
            const selectedMonthStr = selectedMonthNum.toString().padStart(2, '0');
            const selectedMonthYear = selectedMonth.split('-')[1]; // Get "25" from "Jul-25"
            
            // Convert selectedMonthYear to full year based on selectedYear
            let expectedYear;
            if (selectedMonthYear === selectedYearFull.slice(-2)) {
              expectedYear = selectedYearFull;
            } else {
              // Handle year transition (e.g., if selectedYear is "2025-26" and month is "Dec-25")
              expectedYear = selectedYearFull;
            }
            
            return m === selectedMonthStr && y === expectedYear;
          });
          // Calculate summary
          const total = att.length;
          const attendance = att.filter(a => a.attendance_status === 'Present' || a.attendance_status === '1').length;
          const weeklyOff = 0; // You may need to calculate this based on your business logic
          const leaves = att.filter(a => a.attendance_status === 'Leave').length;
          const paidHoliday = att.filter(a => a.attendance_status === 'Paid Holiday').length;
          setAttendanceData(att);
          setSummary({ total, attendance, weeklyOff, leaves, paidHoliday });
        } else {
          setAttendanceData([]);
          setSummary({ total: 0, attendance: 0, weeklyOff: 0, leaves: 0, paidHoliday: 0 });
        }
        setLoading(false);
        setRefreshing(false);
      })
      .catch(() => {
        setAttendanceData([]);
        setSummary({ total: 0, attendance: 0, weeklyOff: 0, leaves: 0, paidHoliday: 0 });
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchAttendance();
  }, [selectedMonth, selectedYear]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAttendance();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f6fa' }}>
      <Header />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 30 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Year Dropdown */}
        <Text style={styles.label}>Select Year</Text>
        <TouchableOpacity style={styles.dropdownBox} onPress={() => setYearDropdown(!yearDropdown)}>
          <Text style={styles.dropdownText}>{selectedYear}</Text>
          <Text style={styles.dropdownArrow}>▼</Text>
        </TouchableOpacity>
        {yearDropdown && (
          <View style={styles.dropdownList}>
            {years.map((y) => (
              <TouchableOpacity key={y} onPress={() => { setSelectedYear(y); setYearDropdown(false); }}>
                <Text style={styles.dropdownItem}>{y}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {/* Month Dropdown */}
        <Text style={styles.label}>Select Month</Text>
        <TouchableOpacity style={styles.dropdownBox} onPress={() => setMonthDropdown(!monthDropdown)}>
          <Text style={styles.dropdownText}>{monthNames[selectedMonth]}</Text>
          <Text style={styles.dropdownArrow}>▼</Text>
        </TouchableOpacity>
        {monthDropdown && (
          <View style={styles.dropdownList}>
            {months.map((m) => (
              <TouchableOpacity key={m} onPress={() => { setSelectedMonth(m); setMonthDropdown(false); }}>
                <Text style={styles.dropdownItem}>{monthNames[m]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {/* Attendance Summary Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Attendance Summary</Text>
          <View style={styles.summaryHeaderRow}>
            <Text style={[styles.summaryHeaderCell, { flex: 1 }]}>Total Days</Text>
            <Text style={[styles.summaryHeaderCell, { flex: 1.2 }]}>Attendance Days</Text>
            <Text style={[styles.summaryHeaderCell, { flex: 1 }]}>Weekly Off</Text>
            <Text style={[styles.summaryHeaderCell, { flex: 1 }]}>Leaves</Text>
            <Text style={[styles.summaryHeaderCell, { flex: 1.1 }]}>Paid Holiday</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryCell, { flex: 1 }]}>{summary.total}</Text>
            <Text style={[styles.summaryCell, { flex: 1.2 }]}>{summary.attendance}</Text>
            <Text style={[styles.summaryCell, { flex: 1 }]}>{summary.weeklyOff}</Text>
            <Text style={[styles.summaryCell, { flex: 1 }]}>{summary.leaves}</Text>
            <Text style={[styles.summaryCell, { flex: 1.1 }]}>{summary.paidHoliday}</Text>
          </View>
        </View>
        {/* Attendance Table Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>View Attendance</Text>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.tableHeaderCell, { flex: 1.1 }]}>Date</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1 }]}>In Time</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Out Time</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1.2 }]}>Hours Worked</Text>
            <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Status</Text>
          </View>
          {loading ? (
            <Text style={{ textAlign: 'center', marginTop: 20 }}>Loading...</Text>
          ) : attendanceData.length === 0 ? (
            <Text style={{ textAlign: 'center', marginTop: 20 }}>No data found.</Text>
          ) : (
            attendanceData.map((row, idx) => (
              <View key={idx} style={[styles.tableRow, idx % 2 === 1 && { backgroundColor: '#f7f7f7' }] }>
                <Text style={[styles.tableCell, { flex: 1.1 }]}>{formatDate(row.date)}</Text>
                <Text style={[styles.tableCell, { flex: 1 }]}>{formatTime(row.in_time)}</Text>
                <Text style={[styles.tableCell, { flex: 1 }]}>{formatTime(row.out_time)}</Text>
                <Text style={[styles.tableCell, { flex: 1.2 }]}>{getHoursWorked(formatTime(row.in_time), formatTime(row.out_time))}</Text>
                <View style={[styles.tableCell, { flex: 1, alignItems: 'center', justifyContent: 'center' }]}> 
                  <View style={
                    row.attendance_status === 'Present' || row.attendance_status === '1' ? styles.statusPresent :
                    row.attendance_status === 'Absent' ? styles.statusAbsent :
                    row.attendance_status === 'Leave' ? styles.statusLeave :
                    row.attendance_status === 'Paid Holiday' ? styles.statusHoliday :
                    null
                  }>
                    <Text style={styles.statusText}>
                      {row.attendance_status === '1' ? 'Present' : row.attendance_status}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default Attendance;

const styles = StyleSheet.create({
  label: {
    fontWeight: 'bold',
    fontSize: 12.8, // 20% smaller than 16
    marginTop: 6, // 20% smaller than 18
    marginLeft: 12.8, // 20% smaller than 16
    marginBottom: 4, // 20% smaller than 6
    color: '#222',
  },
  dropdownBox: {
    backgroundColor: '#fff',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginHorizontal: 11.2, // 20% smaller than 14
    marginBottom: 8, // 20% smaller than 10
    paddingHorizontal: 11.2, // 20% smaller than 14
    paddingVertical: 9.6, // 20% smaller than 12
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 12.8,
    color: '#222',
  },
  dropdownArrow: {
    fontSize: 12.8,
    color: '#888',
  },
  dropdownList: {
    backgroundColor: '#fff',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginHorizontal: 11.2,
    marginBottom: 8,
    marginTop: -6.4,
    zIndex: 10,
    elevation: 4,
  },
  dropdownItem: {
    fontSize: 12.8,
    color: '#222',
    paddingVertical: 8,
    paddingHorizontal: 11.2,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginHorizontal: 11.2,
    marginTop: 12.8,
    marginBottom: 6.4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    paddingBottom: 8,
  },
  cardTitle: {
    fontSize: 13.6,
    fontWeight: 'bold',
    marginTop: 11.2,
    marginBottom: 8,
    marginLeft: 11.2,
    color: '#222',
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#f7f7f7',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    paddingVertical: 6.4,
    paddingHorizontal: 8,
  },
  summaryHeaderCell: {
    fontWeight: 'bold',
    fontSize: 12,
    color: '#222',
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
  },
  summaryCell: {
    fontSize: 12,
    color: '#222',
    textAlign: 'center',
    flex: 1,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#f7f7f7',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    paddingVertical: 6.4,
    paddingHorizontal: 8,
  },
  tableHeaderCell: {
    fontWeight: 'bold',
    fontSize: 12,
    color: '#222',
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: '#fff',
  },
  tableCell: {
    fontSize: 12,
    color: '#222',
    textAlign: 'center',
  },
  statusPresent: {
    backgroundColor: '#d4f7d4',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  statusAbsent: {
    backgroundColor: '#ffd6d6',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  statusLeave: {
    backgroundColor: '#fff7cc',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  statusHoliday: {
    backgroundColor: '#d6eaff',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  statusText: {
    fontWeight: 'bold',
    fontSize: 11,
    color: '#222',
    textAlign: 'center',
  },
});