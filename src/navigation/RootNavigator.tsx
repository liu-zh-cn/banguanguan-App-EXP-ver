// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../context/AuthContext';
import CreateClassScreen from '../screens/CreateClassScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import LoginScreen from '../screens/LoginScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ScreenBroadcastScreen from '../screens/ScreenBroadcastScreen';
import SettingsScreen from '../screens/SettingsScreen';
import TimetableScreen from '../screens/TimetableScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import StudentHomeworkScreen from '../screens/student/StudentHomeworkScreen';
import StudentMineScreen from '../screens/student/StudentMineScreen';
import StudentReviewScreen from '../screens/student/StudentReviewScreen';
import StudentScoreScreen from '../screens/student/StudentScoreScreen';
import TeacherBroadcastScreen from '../screens/teacher/TeacherBroadcastScreen';
import TeacherClassScreen from '../screens/teacher/TeacherClassScreen';
import TeacherHomeworkAssignScreen from '../screens/teacher/TeacherHomeworkAssignScreen';
import TeacherHomeworkSubmissionsScreen from '../screens/teacher/TeacherHomeworkSubmissionsScreen';
import TeacherMineScreen from '../screens/teacher/TeacherMineScreen';
import TeacherReviewsScreen from '../screens/teacher/TeacherReviewsScreen';
import TeacherScoreInputScreen from '../screens/teacher/TeacherScoreInputScreen';
import TeacherScorePublishScreen from '../screens/teacher/TeacherScorePublishScreen';
import TeacherStatsScreen from '../screens/teacher/TeacherStatsScreen';
import TeacherStudentProfileScreen from '../screens/teacher/TeacherStudentProfileScreen';
import { useTheme } from '../themeContext';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const auth = useAuth();
  const { colors, isDark } = useTheme();

  if (!auth.ready) {
    return (
      <LinearGradient colors={colors.heroWelcome} style={styles.splash}>
        <StatusBar style="light" />
        <View style={styles.logo}>
          <Text style={styles.logoText}>班</Text>
        </View>
        <Text style={styles.splashTitle}>班管管</Text>
        <ActivityIndicator color="#FFFFFF" style={{ marginTop: 22 }} />
      </LinearGradient>
    );
  }

  const initialRouteName: keyof RootStackParamList = auth.user
    ? auth.user.role === 'student'
      ? 'StudentHomework'
      : 'TeacherStats'
    : 'Welcome';
  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.page,
      card: colors.card,
      text: colors.text,
      border: colors.line,
      primary: colors.primary,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.page },
        }}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="Privacy" component={PrivacyScreen} />
        <Stack.Screen name="CreateClass" component={CreateClassScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ScreenBroadcast" component={ScreenBroadcastScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Timetable" component={TimetableScreen} />
        <Stack.Screen name="TeacherStats" component={TeacherStatsScreen} />
        <Stack.Screen name="TeacherClass" component={TeacherClassScreen} />
        <Stack.Screen name="TeacherStudentProfile" component={TeacherStudentProfileScreen} />
        <Stack.Screen name="TeacherHomework" component={TeacherHomeworkAssignScreen} />
        <Stack.Screen name="TeacherHomeworkSubmissions" component={TeacherHomeworkSubmissionsScreen} />
        <Stack.Screen name="TeacherScorePublish" component={TeacherScorePublishScreen} />
        <Stack.Screen name="TeacherScoreInput" component={TeacherScoreInputScreen} />
        <Stack.Screen name="TeacherBroadcast" component={TeacherBroadcastScreen} />
        <Stack.Screen name="TeacherReviews" component={TeacherReviewsScreen} />
        <Stack.Screen name="TeacherMine" component={TeacherMineScreen} />
        <Stack.Screen name="StudentHomework" component={StudentHomeworkScreen} />
        <Stack.Screen name="StudentScore" component={StudentScoreScreen} />
        <Stack.Screen name="StudentReview" component={StudentReviewScreen} />
        <Stack.Screen name="StudentMine" component={StudentMineScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 78, height: 78, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#5B7CFF', fontSize: 38, fontWeight: '900' },
  splashTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 16, letterSpacing: 2 },
});

