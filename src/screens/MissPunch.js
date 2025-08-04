import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, Modal, Pressable, Platform, RefreshControl } from 'react-native';
import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

// No mockData, will fetch from API

// No hardcoded shiftOptions; will fetch from API

const MissPunch = () => {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    shift: '',
    date: '',
    inTime: '',
    outTime: '',
    reason: '',
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showInTimePicker, setShowInTimePicker] = useState(false);
  const [showOutTimePicker, setShowOutTimePicker] = useState(false);
  const [expandedRows, setExpandedRows] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [shiftDropdown, setShiftDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [messageType, setMessageType] = useState('success'); // or 'error'
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [popup, setPopup] = useState({ visible: false, message: '', type: 'success' });

  // Fetch shift options from API
  useEffect(() => {
    fetch('https://api.industrynext.in/api/v1/shift/')
      .then(res => res.json())
      .then(data => {
        if (data && data.data && Array.isArray(data.data.shifts)) {
          setShiftOptions(data.data.shifts.map(s => ({ label: s.shift_name, value: s.shift_id })));
        } else {
          setShiftOptions([]);
        }
      });
  }, []);

  // Fetch missed punch data from API
  const fetchMissedPunchData = () => {
    setLoading(true);
    fetch('https://api.industrynext.in/api/v1/missed_punch/')
      .then(res => res.json())
      .then(apiData => {
        if (Array.isArray(apiData)) {
          // Sort data by date_created in descending order (latest first)
          const sortedData = apiData
            .map(item => item.data)
            .sort((a, b) => {
              const dateA = new Date(a.date_created);
              const dateB = new Date(b.date_created);
              return dateB - dateA; // Descending order (latest first)
            });
          setData(sortedData);
        } else {
          setData([]);
        }
        setLoading(false);
        setRefreshing(false);
      })
      .catch(() => {
        setData([]);
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchMissedPunchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMissedPunchData();
  };

  const filteredData = data.filter(
    item =>
      (item.missed_punch_id || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.shift_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.date || '').includes(search)
  );

  const handleFormChange = (key, value) => {
    setForm({ ...form, [key]: value });
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      const d = selectedDate;
      const formatted = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth()+1).toString().padStart(2, '0')}/${d.getFullYear()}`;
      handleFormChange('date', formatted);
    }
  };

  const handleTimeChange = (key, event, selectedTime) => {
    if (Platform.OS === 'android') {
      if (event.type === 'dismissed') {
        if (key === 'inTime') setShowInTimePicker(false);
        if (key === 'outTime') setShowOutTimePicker(false);
        return;
      }
    }
    if (selectedTime) {
      const t = selectedTime;
      const formatted = `${t.getHours().toString().padStart(2, '0')}:${t.getMinutes().toString().padStart(2, '0')}`;
      handleFormChange(key, formatted);
    }
    if (key === 'inTime') setShowInTimePicker(false);
    if (key === 'outTime') setShowOutTimePicker(false);
  };

  const handleSave = async () => {
    if (!form.shift || !form.date || !form.inTime || !form.outTime || !form.reason) return;
    setSaving(true);
    
    // Find the selected shift object
    const selectedShift = shiftOptions.find(opt => opt.value === form.shift);
    
    // Prepare payload according to API specification
    const payload = {
      company_id: 1, // Using the example company_id from API
      plant_id: 1,   // Using the example plant_id from API
      employee_id: 3, // Using the example employee_id from API
      date: form.date.split('/').reverse().join('-'), // Convert DD/MM/YYYY to YYYY-MM-DD
      in_time: form.inTime,
      out_time: form.outTime,
      reason: form.reason,
      status: 'Open',
      shift_id: selectedShift ? selectedShift.value : 1,
    };
    
    try {
      const res = await fetch('https://api.industrynext.in/api/v1/missed_punch/', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload),
      });
      
      if (res.ok) {
        const responseData = await res.json();
        
        setShowForm(false);
        setForm({ shift: '', date: '', inTime: '', outTime: '', reason: '' });
        setMessageType('success');
        setMessage('Missed punch saved successfully!');
        
        // Refresh the data to show the new entry
        fetchMissedPunchData();
        
        setPopup({ visible: true, message: 'Saved successfully!', type: 'success' });
      } else {
        const errorData = await res.json().catch(() => ({}));
        setMessageType('error');
        setMessage(`Failed to save missed punch: ${errorData.message || res.statusText}`);
        setPopup({ visible: true, message: 'Failed to save.', type: 'error' });
      }
    } catch (e) {
      console.error('Error saving missed punch:', e);
      setMessageType('error');
      setMessage('Network error. Please check your connection and try again.');
      setPopup({ visible: true, message: 'Network error occurred.', type: 'error' });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(null), 3000);
      setTimeout(() => setPopup({ visible: false, message: '', type: 'success' }), 2000);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <Header />
      {/* Info Note and Success/Error Message */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>ℹ️ NOTE :- You can apply maximum of 3 missed punch for a month</Text>
      </View>
      {message && (
        <View style={[styles.messageBox, messageType === 'success' ? styles.successBox : styles.errorBox]}>
          <Text style={styles.messageText}>{message}</Text>
        </View>
      )}
      {/* Search bar with Add button */}
      <View style={styles.searchBarContainer}>
        <Text style={styles.searchLabel}>Search:</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search..."
        />
        <TouchableOpacity style={styles.addButton} onPress={() => setShowForm(true)}>
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>
      
      {/* Table header */}
      <View style={styles.tableHeader}>
        <Text style={[styles.headerCell, { flex: 1.2 }]}>Missed Punch Id</Text>
        <Text style={[styles.headerCell, { flex: 1 }]}>Employee Shift</Text>
        <Text style={[styles.headerCell, { flex: 1 }]}>Missed Punch Date</Text>
      </View>
      {/* Table rows */}
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <Text style={{ textAlign: 'center', marginTop: 20 }}>Loading...</Text>
        ) : filteredData.length === 0 ? (
          <Text style={{ textAlign: 'center', marginTop: 20 }}>No data found.</Text>
        ) : filteredData.map((item, idx) => {
          const expanded = expandedRows.includes(item.missed_punch_id);
          return (
            <View key={item.missed_punch_id}>
              <View style={styles.tableRow}>
                <TouchableOpacity
                  style={styles.iconCell}
                  onPress={() => {
                    setExpandedRows(expanded
                      ? expandedRows.filter(id => id !== item.missed_punch_id)
                      : [...expandedRows, item.missed_punch_id]);
                  }}
                >
                  <View style={styles.plusCircle}>
                    <Text style={styles.plusText}>{expanded ? '-' : '+'}</Text>
                  </View>
                </TouchableOpacity>
                <Text style={[styles.rowCell, { flex: 1.2 }]}>{item.missed_punch_id}</Text>
                <Text style={[styles.rowCell, { flex: 1 }]}>{item.shift_name}</Text>
                <Text style={[styles.rowCell, { flex: 1 }]}>{item.date}</Text>
              </View>
              {expanded && (
                <View style={styles.detailBox}>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>Shift:</Text> {item.shift_name}</Text>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>Date:</Text> {item.date}</Text>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>In Time:</Text> {item.in_time}</Text>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>Out Time:</Text> {item.out_time}</Text>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>Reason:</Text> {item.reason}</Text>
                  <Text style={styles.detailText}><Text style={styles.detailLabel}>Status:</Text> <Text style={item.status === 'Approved' ? styles.statusApproved : item.status === 'Rejected' ? styles.statusRejected : styles.statusOpen}>{item.status}</Text></Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Modal Form */}
      <Modal
        visible={showForm}
        animationType="slide"
        transparent
        onRequestClose={() => setShowForm(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Employee Missed Punch Form</Text>
              {/* <TouchableOpacity onPress={() => setShowForm(false)}>
                <Text style={{ fontSize: 26, color: '#444', fontWeight: 'bold' }}>×</Text>
              </TouchableOpacity> */}
            </View>
            {/* Form Fields */}
            <ScrollView>
              {/* Shift */}
              <Text style={styles.formLabel}>Shift :</Text>
              <View style={{ position: 'relative' }}>
                <TouchableOpacity
                  style={styles.inputBox}
                  onPress={() => setShiftDropdown(!shiftDropdown)}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: form.shift ? '#222' : '#888' }}>
                    {form.shift
                      ? (shiftOptions.find(opt => opt.value === form.shift)?.label || form.shift)
                      : 'Select Shift'}
                  </Text>
                  <Text style={styles.downArrow}>▼</Text>
                </TouchableOpacity>
                {shiftDropdown && (
                  <View style={styles.dropdownList}>
                    {shiftOptions.map(opt => (
                      <TouchableOpacity
                        key={opt.value}
                        style={styles.dropdownItem}
                        onPress={() => {
                          handleFormChange('shift', opt.value);
                          setShiftDropdown(false);
                        }}
                      >
                        <Text style={{ color: '#222', fontSize: 13 }}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
              {/* Date */}
              <Text style={styles.formLabel}>Date :</Text>
              <TouchableOpacity style={styles.inputBox} onPress={() => setShowDatePicker(true)}>
                <Text style={{ color: form.date ? '#222' : '#888' }}>{form.date || 'Select Date'}</Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={form.date ? new Date(form.date.split('/').reverse().join('-')) : new Date()}
                  mode="date"
                  display="default"
                  onChange={handleDateChange}
                />
              )}
              {/* In Time */}
              <Text style={styles.formLabel}>In Time :</Text>
              <TouchableOpacity style={styles.inputBox} onPress={() => setShowInTimePicker(true)}>
                <Text style={{ color: form.inTime ? '#222' : '#888' }}>{form.inTime || 'Select In Time'}</Text>
              </TouchableOpacity>
              {showInTimePicker && (
                <DateTimePicker
                  value={form.inTime ? new Date(`1970-01-01T${form.inTime}:00`) : new Date()}
                  mode="time"
                  display="default"
                  onChange={(e, t) => handleTimeChange('inTime', e, t)}
                />
              )}
              {/* Out Time */}
              <Text style={styles.formLabel}>Out Time :</Text>
              <TouchableOpacity style={styles.inputBox} onPress={() => setShowOutTimePicker(true)}>
                <Text style={{ color: form.outTime ? '#222' : '#888' }}>{form.outTime || 'Select Out Time'}</Text>
              </TouchableOpacity>
              {showOutTimePicker && (
                <DateTimePicker
                  value={form.outTime ? new Date(`1970-01-01T${form.outTime}:00`) : new Date()}
                  mode="time"
                  display="default"
                  onChange={(e, t) => handleTimeChange('outTime', e, t)}
                />
              )}
              {/* Reason */}
              <Text style={styles.formLabel}>Reason :</Text>
              <TextInput
                style={[styles.inputBox, { color: '#222' }]}
                placeholder="Enter Reason"
                placeholderTextColor="#888"
                value={form.reason}
                onChangeText={text => handleFormChange('reason', text)}
              />
              {/* Status */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 6, marginBottom: 6 }}>
                <Text style={styles.formLabel}>Status :</Text>
                <Text style={styles.statusOpen}>Open</Text>
              </View>
            </ScrollView>
            {/* Footer Buttons */}
            <View style={styles.modalFooterCentered}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setShowForm(false)}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Success/Error Popup Modal */}
      <Modal
        visible={popup.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setPopup({ ...popup, visible: false })}
      >
        <View style={styles.popupOverlay}>
          <View style={[styles.popupBox, popup.type === 'success' ? styles.successBox : styles.errorBox]}>
            <Text style={styles.popupText}>{popup.message}</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default MissPunch;

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 10,
    marginBottom: 4,
  },
  addButton: {
    backgroundColor: '#ffd600',
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    marginLeft: 8,
  },
  addButtonText: {
    fontWeight: 'bold',
    color: '#222',
    fontSize: 16,
  },
  exportBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  exportBtn: {
    backgroundColor: '#f2f2f2',
    borderRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 18,
    marginRight: 8,
  },
  exportBtnText: {
    fontWeight: 'bold',
    color: '#444',
    fontSize: 15,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 6,
    gap: 8,
  },
  searchLabel: {
    fontWeight: 'bold',
    fontSize: 15,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 15,
    backgroundColor: '#fafafa',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f7f7f7',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    paddingVertical: 8,
    paddingHorizontal: 8,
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
    paddingHorizontal: 8,
    backgroundColor: '#fff',
  },
  iconCell: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2196f3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  plusText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginTop: -1,
  },
  rowCell: {
    fontSize: 15,
    color: '#222',
    textAlign: 'left',
    paddingLeft: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '94%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 0,
    overflow: 'hidden',
    elevation: 8,
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomWidth: 1,
    borderColor: '#eee',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: '#fff',
  },
  modalTitle: {
    fontSize: 17.6, // 20% smaller than 22
    fontWeight: 'bold',
    color: '#222',
  },
  formLabel: {
    fontWeight: 'bold',
    fontSize: 12.8, // 20% smaller than 16
    color: '#222',
    marginTop: 10,
    marginBottom: 2,
    marginLeft: 6,
  },
  inputBox: {
    borderWidth: 1,
    borderColor: '#bcdffb',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 12.8, // 20% smaller than 16
    backgroundColor: '#fff',
    marginHorizontal: 6,
    marginBottom: 2,
  },
  dropdown: {
    width: '100%',
    height: 17.6, // 20% smaller than 22
    justifyContent: 'center',
  },
  statusOpen: {
    color: '#ffb300',
    fontWeight: 'bold',
    fontSize: 14.4, // 20% smaller than 18
    marginLeft: 6,
    marginBottom: 6,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#eee',
    padding: 8,
    backgroundColor: '#f8f8f8',
  },
  saveBtn: {
    backgroundColor: '#ffd600',
    borderRadius: 5,
    paddingVertical: 8,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    flexDirection: 'row',
  },
  saveBtnText: {
    fontWeight: 'bold',
    color: '#222',
    fontSize: 13.6, // 20% smaller than 17
  },
  closeBtn: {
    backgroundColor: '#888c96',
    borderRadius: 5,
    paddingVertical: 8,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  closeBtnText: {
    fontWeight: 'bold',
    color: '#fff',
    fontSize: 13.6, // 20% smaller than 17
  },
  infoBox: {
    backgroundColor: '#5F83C7',
    borderRadius: 8,
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'flex-start',
  },
  infoText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
    letterSpacing: 0.1,
  },
  detailBox: {
    backgroundColor: '#f4f7fb',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e6f0',
  },
  detailText: {
    fontSize: 15,
    color: '#222',
    marginBottom: 2,
  },
  detailLabel: {
    fontWeight: 'bold',
    color: '#444',
  },
  statusApproved: {
    color: '#2ecc40',
    fontWeight: 'bold',
  },
  statusRejected: {
    color: '#e53935',
    fontWeight: 'bold',
  },
  statusOpen: {
    color: '#ffb300',
    fontWeight: 'bold',
    paddingLeft:5,
    top:4
  },
  modalFooterCentered: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#eee',
    padding: 8,
    backgroundColor: '#f8f8f8',
    gap: 12,
  },
  dropdownList: {
    backgroundColor: '#fff',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginHorizontal: 6,
    marginBottom: 8,
    marginTop: -2,
    zIndex: 10,
    elevation: 4,
    position: 'absolute',
    left: 0,
    right: 0,
    top: 38,
  },
  dropdownItem: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  downArrow: {
    position: 'absolute',
    right: 10,
    top: '50%',
    transform: [{ translateY: -7 }],
    color: '#888',
    fontSize: 13,
    zIndex: 1,
  },
  messageBox: {
    marginHorizontal: 14,
    marginBottom: 6,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  successBox: {
    backgroundColor: '#d4f7d4',
  },
  errorBox: {
    backgroundColor: '#ffd6d6',
  },
  messageText: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 14,
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  popupBox: {
    minWidth: 180,
    borderRadius: 10,
    paddingVertical: 22,
    paddingHorizontal: 28,
    alignItems: 'center',
    elevation: 6,
  },
  popupText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#222',
  },
});