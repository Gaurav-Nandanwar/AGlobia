import { StyleSheet, Text, View, TouchableOpacity, FlatList, Modal, TextInput, RefreshControl, Alert, ActivityIndicator, ScrollView } from 'react-native';
import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Remove dummyData, use API data

const boxConfig = [
  { key: 'pending', label: 'Pending', color: '#ffe0b2' }, // faded orange
  { key: 'approved', label: 'Approved', color: '#c8f7c5' }, // faded green
  { key: 'rejected', label: 'Rejected', color: '#ffcdd2' }, // faded red
  { key: 'total', label: 'Total', color: '#bbdefb' }, // faded blue
];

const AuthorityScreen = () => {
  const [selected, setSelected] = useState('pending');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalAction, setModalAction] = useState(''); // 'Approve' or 'Reject'
  const [modalEmployee, setModalEmployee] = useState(null);
  const [remark, setRemark] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [loadingLeaves, setLoadingLeaves] = useState(true);
  const [errorLeaves, setErrorLeaves] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalEmployees, setTotalEmployees] = useState([]);
  const [loadingTotal, setLoadingTotal] = useState(true);
  const [errorTotal, setErrorTotal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [employeeId, setEmployeeId] = useState(null);
  const [assignedEmployees, setAssignedEmployees] = useState([]);
  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState([]);
  const [loadingAssigned, setLoadingAssigned] = useState(true);
  const [errorAssigned, setErrorAssigned] = useState('');

  // Fetch leaves from API
  const fetchLeaves = async () => {
    try {
      setErrorLeaves('');
      setLoadingLeaves(true);
      const response = await fetch('https://api.industrynext.in/api/v1/leave/apply-leave');
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.leaves)) {
        setLeaves(result.data.leaves);
      } else {
        setLeaves([]);
        setErrorLeaves('No leave data found.');
      }
    } catch (err) {
      setLeaves([]);
      setErrorLeaves('Failed to load leave data.');
    } finally {
      setLoadingLeaves(false);
    }
  };

  // Fetch total employees from authority API
  const fetchTotalEmployees = async () => {
    try {
      setErrorTotal('');
      setLoadingTotal(true);
      const response = await fetch('https://api.industrynext.in/api/v1/leave/assign-employees-to-authority');
      const result = await response.json();
      if (result && result.data && Array.isArray(result.data.assignments) && result.data.assignments.length > 0) {
        // Combine all employees from all assignments (if needed)
        const allEmployees = result.data.assignments.flatMap(a => a.employees || []);
        setTotalEmployees(allEmployees);
      } else {
        setTotalEmployees([]);
        setErrorTotal('No employees found.');
      }
    } catch (err) {
      setTotalEmployees([]);
      setErrorTotal('Failed to load employees.');
    } finally {
      setLoadingTotal(false);
    }
  };

  // Fetch employees assigned to the authority of the logged-in employee
  const fetchAssignedEmployees = async (empId) => {
    try {
      setErrorAssigned('');
      setLoadingAssigned(true);
      // Step 1: Get assign_authority_id for the logged-in employee
      const authRes = await fetch('https://api.industrynext.in/api/v1/leave/assign-authority');
      const authData = await authRes.json();
      let assignAuthorityId = null;
      if (authData && authData.data && Array.isArray(authData.data.assignments)) {
        const authorityAssignment = authData.data.assignments.find(a => String(a.employee_id) === String(empId));
        if (authorityAssignment) {
          assignAuthorityId = authorityAssignment.assign_authority_id;
        }
      }
      if (!assignAuthorityId) {
        setAssignedEmployees([]);
        setAssignedEmployeeIds([]);
        setErrorAssigned('No authority assignment found for this user.');
        setLoadingAssigned(false);
        return;
      }
      // Step 2: Get employees assigned to this authority
      const empRes = await fetch('https://api.industrynext.in/api/v1/leave/assign-employees-to-authority');
      const empData = await empRes.json();
      if (empData && empData.data && Array.isArray(empData.data.assignments)) {
        const assignment = empData.data.assignments.find(a => String(a.assign_authority_id) === String(assignAuthorityId));
        setAssignedEmployees(assignment && Array.isArray(assignment.employees) ? assignment.employees : []);
        setAssignedEmployeeIds(assignment && Array.isArray(assignment.employees) ? assignment.employees.map(e => String(e.employee_id)) : []);
      } else {
        setAssignedEmployees([]);
        setAssignedEmployeeIds([]);
        setErrorAssigned('No employees found.');
      }
    } catch (err) {
      setAssignedEmployees([]);
      setAssignedEmployeeIds([]);
      setErrorAssigned('Failed to load employees.');
    } finally {
      setLoadingAssigned(false);
    }
  };

  // Fetch logged-in employee ID on mount
  useEffect(() => {
    const getEmployeeId = async () => {
      const id = await AsyncStorage.getItem('employee_id');
      setEmployeeId(id);
      if (id) fetchAssignedEmployees(id);
    };
    getEmployeeId();
    fetchLeaves();
  }, []);

  // Pull to refresh handler
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchLeaves(),
      fetchTotalEmployees(),
    ]);
    setRefreshing(false);
  };

  const handleAction = (employee, action) => {
    setModalEmployee(employee);
    setModalAction(action);
    setRemark('');
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    if (!modalEmployee) return;
    setSubmitting(true);
    try {
      const url = `https://api.industrynext.in/api/v1/leave/update-leave-status/${modalEmployee.leave_id}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: modalAction === 'Approve' ? 'approved' : 'rejected',
          remark: remark || '',
        }),
      });
      const result = await response.json();
      if (response.ok && result && result.data) {
        Alert.alert('Success', `Leave ${modalAction === 'Approve' ? 'approved' : 'rejected'} successfully!`);
        setModalVisible(false);
        setRemark('');
        await fetchLeaves();
      } else {
        const apiMsg = result && result.message ? result.message : 'Failed to update leave status.';
        Alert.alert('Error', apiMsg);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to update leave status.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderEmployee = ({ item }) => {
    if (selected === 'pending') {
      return (
        <View style={styles.employeeItemRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.employeeName}>{item.employee_name} <Text style={{color:'#888', fontSize:12}}>({item.employee_code})</Text></Text>
            <Text style={{ fontSize: 11, color: '#555' }}>From: {item.from_date} To: {item.to_date}</Text>
            <Text style={{ fontSize: 11, color: '#555' }}>Reason: {item.reason_for_leave}</Text>
          </View>
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.approveBtn]}
              onPress={() => handleAction(item, 'Approve')}
            >
              <Text style={styles.actionBtnText}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.rejectBtn]}
              onPress={() => handleAction(item, 'Reject')}
            >
              <Text style={styles.actionBtnText}>Reject</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    if (selected === 'approved' || selected === 'rejected') {
      return (
        <View style={styles.employeeItem}>
          <Text style={styles.employeeName}>{item.employee_name} <Text style={{color:'#888', fontSize:12}}>({item.employee_code})</Text></Text>
          <Text style={{ fontSize: 11, color: '#555' }}>From: {item.from_date} To: {item.to_date}</Text>
          <Text style={{ fontSize: 11, color: '#555' }}>Reason: {item.reason_for_leave}</Text>
          <Text style={{ fontSize: 11, color: '#555' }}>Remark: {item.remark || '-'}</Text>
        </View>
      );
    }
    return (
      <View style={styles.employeeItem}>
        <Text style={styles.employeeName}>{item.employee_name}</Text>
      </View>
    );
  };

  // Filter leaves by status for each tab (case-insensitive) and only for assigned employees
  const isAssignedEmployee = (leave) => assignedEmployeeIds.includes(String(leave.employee_id));
  const pendingLeaves = leaves.filter(l => l.status && l.status.toLowerCase() === 'pending' && isAssignedEmployee(l));
  const approvedLeaves = leaves.filter(l => l.status && l.status.toLowerCase() === 'approved' && isAssignedEmployee(l));
  const rejectedLeaves = leaves.filter(l => l.status && l.status.toLowerCase() === 'rejected' && isAssignedEmployee(l));

  // Debug logs
  console.log('assignedEmployeeIds', assignedEmployeeIds, 'leaves', leaves);

  // Fixed header, scrollable content
  return (
    <View style={{ flex: 1, backgroundColor: '#f5f7fa' }}>
      <Header title="Authority" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.row}>
          {boxConfig.map((box) => (
            <TouchableOpacity
              key={box.key}
              style={[
                styles.box,
                { backgroundColor: box.color, borderWidth: selected === box.key ? 2 : 0, borderColor: '#333' },
              ]}
              onPress={() => setSelected(box.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.boxLabel, { color: '#333' }]}>{box.label}</Text>
              <Text style={[styles.boxCount, { color: '#333' }]}> {
                box.key === 'pending' ? pendingLeaves.length :
                box.key === 'approved' ? approvedLeaves.length :
                box.key === 'rejected' ? rejectedLeaves.length :
                assignedEmployees.length
              }</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.listContainer}>
          <Text style={styles.listTitle}>Employees:</Text>
          {selected === 'total' ? (
            loadingAssigned ? (
              <Text style={styles.emptyText}>Loading...</Text>
            ) : errorAssigned ? (
              <Text style={styles.emptyText}>{errorAssigned}</Text>
            ) : (
              <FlatList
                data={assignedEmployees}
                keyExtractor={(item) => String(item.employee_id)}
                renderItem={({ item }) => (
                  <View style={styles.employeeItem}>
                    <Text style={styles.employeeName}>{item.employee_name} <Text style={{color:'#888', fontSize:12}}>({item.employee_code})</Text></Text>
                  </View>
                )}
                ListEmptyComponent={<Text style={styles.emptyText}>No employees found.</Text>}
                scrollEnabled={false}
              />
            )
          ) : (
            (loadingLeaves || loadingAssigned) ? (
              <Text style={styles.emptyText}>Loading...</Text>
            ) : errorLeaves ? (
              <Text style={styles.emptyText}>{errorLeaves}</Text>
            ) : errorAssigned ? (
              <Text style={styles.emptyText}>{errorAssigned}</Text>
            ) : (
              <FlatList
                data={
                  selected === 'pending' ? pendingLeaves :
                  selected === 'approved' ? approvedLeaves :
                  selected === 'rejected' ? rejectedLeaves :
                  []
                }
                keyExtractor={(item) => String(item.leave_id)}
                renderItem={renderEmployee}
                ListEmptyComponent={<Text style={styles.emptyText}>No employees found.</Text>}
                scrollEnabled={false}
              />
            )
          )}
        </View>
        <Modal
          visible={modalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>{modalAction} Employee</Text>
              <Text style={styles.modalEmployeeName}>{modalEmployee?.employee_name}</Text>
              <TextInput
                style={styles.input}
                placeholder="remark"
                value={remark}
                onChangeText={setRemark}
                placeholderTextColor="#aaa"
              />
              <TouchableOpacity
                style={[styles.submitBtn, modalAction === 'Approve' ? styles.approveBtn : styles.rejectBtn]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#222" />
                ) : (
                  <Text style={styles.submitBtnText}>{modalAction}</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
};


export default AuthorityScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    margin: 16,
    marginBottom: 8,
  },
  box: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 10,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  boxLabel: {
    fontWeight: 'bold',
    fontSize: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  boxCount: {
    fontWeight: 'bold',
    fontSize: 18,
    textAlign: 'center',
  },
  listContainer: {
    flex: 1,
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    elevation: 1,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#003366',
  },
  employeeItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0'
  }
});