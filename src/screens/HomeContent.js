import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  ScrollView,
  View,
  FlatList,
  Modal,
  Pressable,
  TouchableOpacity,
  Animated,
  Alert,
  ScrollView as RNScrollView,
  RefreshControl,
} from 'react-native';
import CalendarPicker from 'react-native-calendar-picker';
import moment from 'moment';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const dummyMeetings = {
  '2025-05-23': [
    { id: '1', time: '10:00 AM', title: 'Team Standup' },
    { id: '2', time: '02:00 PM', title: 'Client Meeting' },
  ],
  '2025-05-25': [
    { id: '3', time: '11:00 AM', title: 'Product Review' },
  ],
};
const meetingDates = Object.keys(dummyMeetings);

const dummyHolidays = [
  { id: 'h1', date: '2025-05-28', name: 'Republic Day' },
  { id: 'h2', date: '2025-06-15', name: 'Independence Day' },
  { id: 'h3', date: '2025-07-10', name: 'Diwali' },
];

const dummyBirthdays = [
  { id: 'b1', name: 'Amit Sharma', date: '2025-05-30' },
  { id: 'b2', name: 'Priya Singh', date: '2025-06-02' },
  { id: 'b3', name: 'Rahul Verma', date: '2025-06-10' },
];

const dummyNotifications = [
  { id: 'n1', title: 'New Meeting Scheduled', time: '9:00 AM', detail: 'Meeting with Sales Team at 10:30 AM', urgency: 'High' },
  { id: 'n2', title: 'Project Review', time: '11:00 AM', detail: 'Quarterly review meeting at 12:00 PM', urgency: 'Medium' },
  { id: 'n3', title: 'Client Call', time: '2:00 PM', detail: 'Call with ABC Corp regarding new project', urgency: 'High' },
  { id: 'n4', title: 'Interview Schedule', time: '3:30 PM', detail: 'Tech interview with frontend dev candidate', urgency: 'Low' },
  { id: 'n5', title: 'Internal Training', time: '4:00 PM', detail: 'Training session on new tools', urgency: 'Medium' },
  { id: 'n6', title: 'Feedback Session', time: '5:00 PM', detail: '1-on-1 feedback session with interns', urgency: 'Low' },
  { id: 'n7', title: 'Daily Wrap-Up', time: '6:00 PM', detail: 'Team wrap-up discussion', urgency: 'Low' },
];

// Helper to normalize attendance date
function normalizeAttendanceDate(dateStr) {
  if (moment(dateStr, 'YYYY-MM-DD', true).isValid()) {
    return dateStr;
  }
  if (moment(dateStr, 'DD-MM-YYYY', true).isValid()) {
    return moment(dateStr, 'DD-MM-YYYY').format('YYYY-MM-DD');
  }
  return null;
}

// Helper to parse and format in/out time
function parseTime(timeStr) {
  if (!timeStr) return null;
  if (timeStr.includes('T')) {
    // ISO format
    return moment(timeStr).format('HH:mm');
  }
  // "08:00 AM" etc.
  return moment(timeStr, ['hh:mm A', 'HH:mm']).format('HH:mm');
}

// Helper to calculate total hours
function calculateTotalHours(inTime, outTime) {
  if (!inTime || !outTime) return '--:--';
  const inMoment = moment(inTime, 'HH:mm');
  const outMoment = moment(outTime, 'HH:mm');
  let diff = outMoment.diff(inMoment, 'minutes');
  if (diff < 0) diff += 24 * 60; // handle overnight
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  return `${hours}h ${minutes}m`;
}

const HomeContent = () => {
  const [selectedDate, setSelectedDate] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [currentMeetings, setCurrentMeetings] = useState([]);
  const [selectedLeaveType, setSelectedLeaveType] = useState(null);
  const [attendanceData, setAttendanceData] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [attendanceDetail, setAttendanceDetail] = useState(null);
  const navigation = useNavigation();
  const [leaveTypes, setLeaveTypes] = useState([]); // fetched leave types
  const [leaveAssignments, setLeaveAssignments] = useState([]); // fetched assignments
  const [birthdays, setBirthdays] = useState([]); // for upcoming birthdays
  const [refreshing, setRefreshing] = useState(false);

  // Move fetch functions outside useEffect for reuse
  const fetchAttendance = async () => {
    try {
      const employee_id = await AsyncStorage.getItem('employee_id');
      const company_id = await AsyncStorage.getItem('company_id');
      const plant_id = await AsyncStorage.getItem('plant_id');
      if (!employee_id || !company_id || !plant_id) return;
      const url = `https://api.industrynext.in/api/v1/attendance/?company_id=${company_id}&plant_id=${plant_id}&employee_id=${employee_id}`;
      const response = await fetch(url);
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.attendance)) {
        setAttendanceData(result.data.attendance);
        // Map normalized date to attendance object for quick lookup
        const map = {};
        result.data.attendance.forEach((a) => {
          const normDate = normalizeAttendanceDate(a.date);
          if (normDate) map[normDate] = a;
        });
        setAttendanceMap(map);
        // Set today's attendance detail for time boxes
        const todayStr = moment().format('YYYY-MM-DD');
        if (map[todayStr]) {
          setAttendanceDetail(map[todayStr]);
        } else {
          setAttendanceDetail(null);
        }
      }
    } catch (err) {
      // Optionally handle error
    }
  };

  const fetchLeaveTypes = async () => {
    try {
      const company_id = await AsyncStorage.getItem('company_id');
      const plant_id = await AsyncStorage.getItem('plant_id');
      if (!company_id || !plant_id) return;
      const url = `https://api.industrynext.in/api/v1/leave/?company_id=${company_id}&plant_id=${plant_id}`;
      const response = await fetch(url);
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.leave_heads)) {
        setLeaveTypes(result.data.leave_heads);
      }
    } catch (err) {
      // Optionally handle error
    }
  };

  const fetchLeaveAssignments = async () => {
    try {
      const company_id = await AsyncStorage.getItem('company_id');
      const plant_id = await AsyncStorage.getItem('plant_id');
      const employee_id = await AsyncStorage.getItem('employee_id');
      if (!company_id || !plant_id) return;
      const url = `https://api.industrynext.in/api/v1/leave/assign?company_id=${company_id}&plant_id=${plant_id}`;
      const response = await fetch(url);
      const result = await response.json();
      // result is an array, get the first element's data.assignments
      if (Array.isArray(result) && result[0] && result[0].data && Array.isArray(result[0].data.assignments)) {
        const allAssignments = result[0].data.assignments;
        const filtered = allAssignments.filter(a => String(a.employee_id) === String(employee_id));
        setLeaveAssignments(filtered);
        // Print the counts for each leave type for this employee
        filtered.forEach(a => {
          console.log(`Leave: ${a.leave_head_name}, Remaining: ${a.remaining_leave_count}, Total: ${a.total_leave_count}`);
        });
      } else {
        setLeaveAssignments([]);
      }
    } catch (err) {
      setLeaveAssignments([]);
    }
  };

  const fetchBirthdays = async () => {
    try {
      const response = await fetch('https://api.industrynext.in/api/v1/manpower/');
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.manpower)) {
        const today = moment();
        // Map to { name, date } and filter out missing dates
        const allBirthdays = result.data.manpower
          .filter(emp => emp.employee_name && emp.dateofbirth)
          .map(emp => ({
            name: emp.employee_name,
            date: emp.dateofbirth,
          }));
        // Sort by next upcoming birthday (ignoring year)
        const sorted = allBirthdays
          .map(b => {
            const thisYear = moment(b.date).year(today.year());
            let nextBirthday = moment(b.date).set('year', today.year());
            if (nextBirthday.isBefore(today, 'day')) {
              nextBirthday = nextBirthday.add(1, 'year');
            }
            return { ...b, nextBirthday };
          })
          .sort((a, b) => a.nextBirthday.diff(b.nextBirthday));
        setBirthdays(sorted);
      }
    } catch (err) {
      // Optionally handle error
    }
  };

  // useEffect for initial load
  useEffect(() => {
    fetchAttendance();
    fetchLeaveTypes();
    fetchLeaveAssignments();
    fetchBirthdays();
  }, []);

  // Pull to refresh handler
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchAttendance(),
      fetchLeaveTypes(),
      fetchLeaveAssignments(),
      fetchBirthdays(),
    ]);
    setRefreshing(false);
  };

  const onDateChange = (date) => {
    const formattedDate = moment(date).format('YYYY-MM-DD');
    // Set attendance detail for time boxes display
    if (attendanceMap[formattedDate]) {
      setAttendanceDetail(attendanceMap[formattedDate]);
      setModalVisible(true);
      return;
    }
    // fallback to meetings
    const meetings = dummyMeetings[formattedDate] || [];
    setSelectedDate(formattedDate);
    setCurrentMeetings(meetings);
    setAttendanceDetail(null);
    setModalVisible(true);
  };

  // Attendance custom date styles
  const attendanceDatesStyles = useMemo(() => {
    return attendanceData.map((a) => {
      const status = (a.attendance_status || '').toLowerCase();
      const isPresent = status === 'present';
      return {
        date: moment(a.date, 'YYYY-MM-DD').toDate(),
        style: {
          backgroundColor: isPresent ? '#c8f7c5' : '#ffcdd2',
        },
        textStyle: {
          color: isPresent ? '#006400' : '#b71c1c',
          fontWeight: 'bold',
        },
      };
    });
  }, [attendanceData]);

  // Merge with any other custom dates (e.g., meetings)
  const customDatesStyles = useMemo(() => {
    return [
      ...attendanceDatesStyles,
      ...meetingDates.map((dateStr) => ({
        date: moment(dateStr, 'YYYY-MM-DD').toDate(),
        style: { backgroundColor: '#cce5ff' },
        textStyle: { color: '#003366', fontWeight: 'bold' },
      })),
    ];
  }, [attendanceDatesStyles, meetingDates]);

  // Animated values for each leave type
  const scaleAnim = useRef([
    new Animated.Value(1),
    new Animated.Value(1),
    new Animated.Value(1),
  ]).current;

  const handleLeavePressIn = (idx) => {
    Animated.spring(scaleAnim[idx], {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handleLeavePressOut = (idx, leave) => {
    Animated.spring(scaleAnim[idx], {
      toValue: 1,
      useNativeDriver: true,
    }).start();
    setSelectedLeaveType(leave.leave_head_id);
    // Find assignment for this leave type
    const assignment = leaveAssignments.find(a => a.leave_head_id === leave.leave_head_id);
    const total = assignment ? assignment.total_leave_count : 0;
    const remaining = assignment ? assignment.remaining_leave_count : 0;
    const used = total - remaining;
    Alert.alert(
      leave.leave_type,
      `Used: ${used}\nRemaining: ${remaining}\nTotal: ${total}`,
      [{ text: 'OK' }]
    );
  };

  const todayStr = moment().format('YYYY-MM-DD');
  const todayAttendance = attendanceMap[todayStr];

  // Render
  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Leave Summary Box */}
      <View style={styles.leaveSummaryBox}>
        <Text style={styles.leaveSummaryTitle}>Leave Summary</Text>
        <RNScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.leaveTypesRow}>
          {leaveTypes.map((leave, idx) => {
            const assignment = leaveAssignments.find(a => a.leave_head_id === leave.leave_head_id);
            return (
              <Animated.View
                key={leave.leave_head_id}
                style={[
                  styles.leaveTypeSquare,
                  selectedLeaveType === leave.leave_head_id && styles.leaveTypeBoxSelected,
                  { transform: [{ scale: scaleAnim[idx] || 1 }] },
                ]}
              >
                <Pressable
                  style={styles.leaveTypePressable}
                  android_ripple={{ color: '#b3d1ff' }}
                  onPressIn={() => handleLeavePressIn(idx)}
                  onPressOut={() => handleLeavePressOut(idx, leave)}
                >
                  <Text style={styles.leaveTypeLabel}>{leave.leave_type}</Text>
                  <Text style={styles.leaveTypeCount}>
                    {assignment
                      ? `${assignment.remaining_leave_count} / ${assignment.total_leave_count}`
                      : '0 / 0'}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
          {/* Apply Leave box at the end */}
          <Animated.View
            key="apply"
            style={[
              styles.leaveTypeSquare,
              { transform: [{ scale: 1 }] },
            ]}
          >
            <Pressable
              style={styles.leaveTypePressable}
              android_ripple={{ color: '#b3d1ff' }}
              onPress={() => navigation.navigate('Leave Form')}
            >
              <Text style={styles.leaveTypeLabel}>Apply Leave</Text>
            </Pressable>
          </Animated.View>
        </RNScrollView>
      </View>

      <Text style={styles.header}>Attendance Calendar</Text>
      <CalendarPicker
        onDateChange={onDateChange}
        customDatesStyles={customDatesStyles}
      />

      {/* Time Display Boxes */}
      <View style={styles.timeDisplayContainer}>
        {/* In Time Box */}
        <View style={styles.inTimeBox}>
          <Text style={styles.timeBoxLabel}>In Time</Text>
          <Text style={styles.timeBoxValue}>
            {todayAttendance ? parseTime(todayAttendance.in_time) : '--:--'}
          </Text>
        </View>
        {/* Out Time Box */}
        <View style={styles.outTimeBox}>
          <Text style={styles.timeBoxLabel}>Out Time</Text>
          <Text style={styles.timeBoxValue}>
            {todayAttendance ? parseTime(todayAttendance.out_time) : '--:--'}
          </Text>
        </View>
        {/* Total Hours Box */}
        <View style={styles.totalHoursBox}>
          <Text style={styles.timeBoxLabel}>Total Hours</Text>
          <Text style={styles.timeBoxValue}>
            {todayAttendance
              ? calculateTotalHours(
                  parseTime(todayAttendance.in_time),
                  parseTime(todayAttendance.out_time)
                )
              : '--:--'}
          </Text>
        </View>
      </View>

      {/* Meeting/Attendance Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {attendanceDetail ? (
              <>
                <Text style={styles.modalTitle}>Attendance for {attendanceDetail.date}</Text>
                <Text>
                  <Text style={{ fontWeight: 'bold' }}>Status:</Text>{' '}
                  <Text style={{ color: '#2ecc40', fontWeight: 'bold' }}>
                    {attendanceDetail.attendance_status}
                  </Text>
                </Text>
                <Text>
                  <Text style={{ fontWeight: 'bold' }}>In Time:</Text> {parseTime(attendanceDetail.in_time)}
                </Text>
                <Text>
                  <Text style={{ fontWeight: 'bold' }}>Out Time:</Text> {parseTime(attendanceDetail.out_time)}
                </Text>
                <Text>
                  <Text style={{ fontWeight: 'bold' }}>Total Hours:</Text>{' '}
                  {calculateTotalHours(parseTime(attendanceDetail.in_time), parseTime(attendanceDetail.out_time))}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.modalTitle}>Attendance of {selectedDate}</Text>
                {currentMeetings.length > 0 ? (
                  <FlatList
                    data={currentMeetings}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                      <View style={styles.meetingItem}>
                        <Text style={styles.meetingTime}>{item.time}</Text>
                        <Text style={styles.meetingTitle}>{item.title}</Text>
                      </View>
                    )}
                  />
                ) : (
                  <Text style={styles.noMeetings}>No attendance stats.</Text>
                )}
              </>
            )}
            <Pressable style={styles.closeButton} onPress={() => setModalVisible(false)}>
              <Text style={styles.closeButtonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Upcoming Holidays Section */}
      <Text style={styles.upcomingHolidayTitle}>Upcoming Holidays</Text>
      <View style={styles.holidayList}>
        {dummyHolidays.map((holiday) => (
          <View key={holiday.id} style={styles.holidayItem}>
            <Text style={styles.holidayName}>{holiday.name}</Text>
            <Text style={styles.holidayDate}>{moment(holiday.date).format('MMM DD, YYYY')}</Text>
          </View>
        ))}
      </View>

      {/* Incoming Birthdays Section */}
      <Text style={styles.incomingBirthdayTitle}>Upcoming Birthdays</Text>
      <View style={styles.birthdayList}>
        {birthdays.slice(0, 3).map((birthday, idx) => (
          <View key={idx} style={styles.birthdayItem}>
            <Text style={styles.birthdayName}>{birthday.name}</Text>
            <Text style={styles.birthdayDate}>{moment(birthday.date).format('MMM DD')}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

export default HomeContent;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  leaveSummaryBox: {
    backgroundColor: '#f5f7fa',
    borderRadius: 10,
    margin: 16,
    padding: 10,
    elevation: 2,
  },
  leaveSummaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  leaveTypesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  leaveTypeSquare: {
    width: 90,
    aspectRatio: 0.95,
    backgroundColor: '#e3eafc',
    borderRadius: 10,
    marginRight: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#e3eafc',
    elevation: 1,
    shadowColor: '#007bff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  leaveTypePressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  leaveTypeBoxSelected: {
    borderColor: '#007bff',
    backgroundColor: '#d0e2ff',
    elevation: 4,
    shadowOpacity: 0.18,
  },
  leaveTypeLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#003366',
    textAlign: 'center',
  },
  leaveTypeCount: {
    fontSize: 10,
    color: '#007bff',
    marginTop: 4,
    fontWeight: '600',
    textAlign: 'center',
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    marginTop: 10,
  },
  timeDisplayContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 20,
  },
  inTimeBox: {
    flex: 1,
    backgroundColor: '#f0fff0', // Faded green background
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d6f5d6', // Slightly darker green border
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  outTimeBox: {
    flex: 1,
    backgroundColor: '#fff0f0', // Faded red background
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffd6d6', // Slightly darker red border
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  totalHoursBox: {
    flex: 1,
    backgroundColor: '#f0f5ff', // Faded blue background
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d6e0f5', // Slightly darker blue border
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  timeBoxLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 4,
  },
  timeBoxValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    margin: 20,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  meetingItem: {
    backgroundColor: '#f1f1f1',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  meetingTime: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  meetingTitle: {
    fontSize: 16,
    color: '#333',
  },
  noMeetings: {
    fontStyle: 'italic',
    color: '#999',
    textAlign: 'center',
    marginVertical: 10,
  },
  closeButton: {
    marginTop: 15,
    backgroundColor: '#007bff',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  upcomingHolidayTitle: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  holidayList: {
    marginHorizontal: 16,
    marginBottom: 14,
  },
  holidayItem: {
    backgroundColor: '#f9f9f9',
    borderRadius: 7,
    padding: 8,
    marginBottom: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ececec',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  holidayName: {
    fontSize: 13.5,
    fontWeight: 'bold',
    color: '#333',
  },
  holidayDate: {
    fontSize: 12.5,
    color: '#666',
  },
  incomingBirthdayTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  birthdayList: {
    marginHorizontal: 16,
    marginBottom: 14,
  },
  birthdayItem: {
    backgroundColor: '#fff6e6',
    borderRadius: 7,
    padding: 8,
    marginBottom: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffe5c2',
    shadowColor: '#b26a00',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
    elevation: 1,
  },
  birthdayName: {
    fontSize: 13.5,
    fontWeight: 'bold',
    color: '#b26a00',
  },
  birthdayDate: {
    fontSize: 12.5,
    color: '#b26a00',
  },
});
