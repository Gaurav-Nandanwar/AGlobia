import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Alert, Modal, Platform, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AGlobiaLogo from '../../assets/AGlobia.png';

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotVisible, setForgotVisible] = useState(false);
  const [selectedOption, setSelectedOption] = useState('email');
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [companyLogo, setCompanyLogo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const navigation = useNavigation();
  const route = navigation.getState().routes[navigation.getState().index];

  useEffect(() => {
    const getCompanyLogo = async () => {
      let logo = null;
      // Try to get from navigation params
      if (route && route.params && route.params.selectedCompany && route.params.selectedCompany.company_logo) {
        logo = route.params.selectedCompany.company_logo;
      } else {
        // Fallback: get from AsyncStorage
        const companyStr = await AsyncStorage.getItem('selectedCompany');
        if (companyStr) {
          try {
            const company = JSON.parse(companyStr);
            logo = company.company_logo;
          } catch {}
        }
      }
      setCompanyLogo(logo);
    };
    getCompanyLogo();
  }, [route]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Validation Error', 'Please enter both email and password');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch('https://api.industrynext.in/api/v1/login/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: email.trim(),
          password: password.trim(),
        }),
      });
      const result = await response.json();
      console.log('Login API response:', result);
      if (result.status === true && result.data) {
        await AsyncStorage.setItem('employee_id', String(result.data.employee_id));
        await AsyncStorage.setItem('company_id', String(result.data.company_id));
        await AsyncStorage.setItem('plant_id', String(result.data.plant_id));
        // Retrieve and log the saved data
        const savedEmployeeId = await AsyncStorage.getItem('employee_id');
        const savedCompanyId = await AsyncStorage.getItem('company_id');
        const savedPlantId = await AsyncStorage.getItem('plant_id');
        console.log('Saved employee_id:', savedEmployeeId);
        console.log('Saved company_id:', savedCompanyId);
        console.log('Saved plant_id:', savedPlantId);
        Alert.alert('Login Successful', `Welcome, ${result.data.employee_name}`);
        navigation.replace('Dashboard');
      } else {
        Alert.alert('Login Failed', result.message || 'Please enter valid email and password.');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Login Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = () => {
    Alert.alert(
      'Reset Link Sent',
      `A reset link has been sent to your ${selectedOption === 'email' ? 'email' : 'phone number'}.`
    );
    setForgotVisible(false);
    setSelectedOption('email');
    setInputValue('');
  };

  return (
    <View style={styles.container}>
      {/* Show AGlobia logo above Login text */}
      <Image source={AGlobiaLogo} style={styles.aglobiaLogo} />
      <Text style={styles.title}>Login</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter mail address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <View style={styles.passwordInputWrapper}>
        <TextInput
          style={[styles.input, { flex: 1, marginBottom: 0 }]}
          placeholder="Enter password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
        />
        <TouchableOpacity
          style={styles.eyeIcon}
          onPress={() => setShowPassword((prev) => !prev)}
        >
          <MaterialIcons name={showPassword ? 'visibility' : 'visibility-off'} size={24} color="#888" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log In</Text>}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setForgotVisible(true)}>
        <Text style={styles.forgotPassword}>Forgot Password</Text>
      </TouchableOpacity>

      {/* Forgot Password Modal */}
      <Modal visible={forgotVisible} animationType="slide" transparent={false}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Forgot Password</Text>
          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={selectedOption}
              onValueChange={(itemValue) => setSelectedOption(itemValue)}
              mode="dropdown"
              style={styles.picker}
            >
              <Picker.Item label="Select one" value="" enabled={false} />
              <Picker.Item label="Email" value="email" />
              <Picker.Item label="Phone Number" value="phone" />
            </Picker>
          </View>

          <TextInput
            style={styles.modalInput}
            placeholder={selectedOption === 'email' ? 'Enter your email' : 'Enter your phone number'}
            keyboardType={selectedOption === 'email' ? 'email-address' : 'numeric'}
            value={inputValue}
            onChangeText={setInputValue}
          />

          <TouchableOpacity style={styles.submitButton} onPress={handleForgotSubmit}>
            <Text style={styles.buttonText}>Submit</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setForgotVisible(false)} style={styles.cancelLink}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
};

export default LoginScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f4f7',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 20,
    resizeMode: 'contain',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 30,
    color: '#333',
  },
  input: {
    width: '100%',
    height: 50,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 15,
    borderColor: '#ccc',
    borderWidth: 1,
  },
  button: {
    backgroundColor: '#0066cc',
    width: '100%',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
  forgotPassword: {
    marginTop: 10,
    color: '#0066cc',
    fontSize: 14,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f2f4f7',
    justifyContent: 'center',
    padding: 30,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
  },
  pickerWrapper: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderColor: '#ccc',
    borderWidth: 1,
    marginBottom: 15,
  },
  picker: {
    width: '100%',
    height: Platform.OS === 'ios' ? 150 :50,
  },
  modalInput: {
    width: '100%',
    height: 50,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
    borderColor: '#ccc',
    borderWidth: 1,
  },
  submitButton: {
    backgroundColor: '#0066cc',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelLink: {
    marginTop: 20,
    alignItems: 'center',
  },
  cancelText: {
    color: '#0066cc',
    fontSize: 16,
  },
  passwordInputWrapper: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderColor: '#ccc',
    borderWidth: 1,
  },
  eyeIcon: {
    paddingHorizontal: 10,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aglobiaLogo: {
    width: 80,
    height: 80,
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: 20,
    marginTop: 10,
  },
});