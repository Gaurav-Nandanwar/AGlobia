import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const SelectCompanyScreen = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [companies, setCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const navigation = useNavigation();

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await axios.get('https://api.industrynext.in/api/v1/companies/');
      if (res.data && res.data.data && Array.isArray(res.data.data.companies)) {
        setCompanies(res.data.data.companies);
      } else {
        setCompanies([]);
      }
    } catch (err) {
      setCompanies([]);
    }
  };

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredCompanies(companies);
    } else {
      const filtered = companies.filter(company =>
        company.company_name?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredCompanies(filtered);
    }
  }, [searchQuery, companies]);

  const handleCompanySelect = async (company) => {
    try {
      await AsyncStorage.setItem('selectedCompanyId', String(company.company_id));
      await AsyncStorage.setItem('selectedCompany', JSON.stringify(company));
    } catch (e) {}
    navigation.navigate('Login', { selectedCompany: company });
  };

  const renderCompanyItem = ({ item }) => (
    <TouchableOpacity
      style={styles.schoolItem}
      onPress={() => handleCompanySelect(item)}
    >
      {item.company_logo ? (
        <Image source={{ uri: item.company_logo }} style={styles.schoolLogo} />
      ) : (
        <MaterialIcons name="business" size={20} color="#5F83C7" />
      )}
      <Text style={styles.schoolName}>{item.company_name}</Text>
      <MaterialIcons name="chevron-right" size={20} color="#5F83C7" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#5F83C7" barStyle="light-content" />
      
      <View style={styles.content}>
        <Image
          source={require('../../assets/organization.png')}
          style={styles.logo}
          resizeMode="stretch"
        />
        <Text style={styles.title}>Select Company</Text>

        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search for your company..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#666"
          />
        </View>
        {searchQuery.trim() !== '' && (
          <FlatList
            data={filteredCompanies}
            renderItem={renderCompanyItem}
            keyExtractor={item => String(item.company_id)}
            style={styles.list}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 120,
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom:10,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    width: '90%',
    paddingHorizontal: 16,
    borderRadius: 10,
    elevation: 2,
    marginBottom: 20,
    height: 40,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 14,
    color: '#333',
  },
  list: {
    width: '90%',
  },
  listContent: {
    paddingBottom: 20,
  },
  schoolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 2,
    height: 40,
  },
  schoolLogo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 6,
    backgroundColor: '#eaeaea',
  },
  schoolName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    marginLeft: 10,
  },
});

export default SelectCompanyScreen; 