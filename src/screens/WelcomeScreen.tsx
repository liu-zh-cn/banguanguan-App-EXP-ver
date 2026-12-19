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
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { ServerSettingsModal } from '../components/ServerSettingsModal';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export default function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const [serverVisible, setServerVisible] = useState(false);

  return (
    <LinearGradient colors={colors.heroWelcome} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>班</Text>
          </View>
          <Text style={styles.brandName}>班管管</Text>
          <Text style={styles.slogan}>让班级管理，简单高效</Text>
        </View>

        {auth.bootError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{auth.bootError}</Text>
            <Pressable onPress={() => auth.retryConnection()} style={styles.retryButton}>
              <Text style={styles.retryText}>重试连接</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.chooseTip}>请选择进入的身份</Text>

        <Pressable
          onPress={() => navigation.navigate('Register', { role: 'teacher' })}
          style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]}
        >
          <View style={[styles.roleIconWrap, { backgroundColor: 'rgba(91,124,255,0.18)' }]}>
            <Text style={styles.roleIcon}>👩‍🏫</Text>
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleTitle, { color: colors.text }]}>老师端</Text>
            <Text style={[styles.roleDesc, { color: colors.textSub }]}>统计数据 · 班级管理 · 布置作业 · 发布成绩</Text>
          </View>
          <Text style={[styles.arrow, { color: colors.text3 }]}>›</Text>
        </Pressable>

        <Pressable
          onPress={() => navigation.navigate('Register', { role: 'student' })}
          style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]}
        >
          <View style={[styles.roleIconWrap, { backgroundColor: 'rgba(36,200,160,0.16)' }]}>
            <Text style={styles.roleIcon}>🎓</Text>
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleTitle, { color: colors.text }]}>学生端</Text>
            <Text style={[styles.roleDesc, { color: colors.textSub }]}>查看作业 · 查看成绩 · 查看点评</Text>
          </View>
          <Text style={[styles.arrow, { color: colors.text3 }]}>›</Text>
        </Pressable>

        <View style={styles.links}>
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={styles.link}>已有账号？登录 ›</Text>
          </Pressable>
          <Text style={styles.dot}>·</Text>
          <Pressable onPress={() => navigation.navigate('Register', undefined)}>
            <Text style={styles.link}>还没有账号？注册 ›</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => navigation.navigate('ScreenBroadcast')} style={styles.screenEntry}>
          <Text style={styles.screenEntryText}>🖥 打开大屏广播端 ›</Text>
        </Pressable>

        <Pressable onPress={() => setServerVisible(true)} style={styles.serverPill}>
          <Text style={styles.serverText} numberOfLines={1}>⚙ 服务器：{auth.apiBase.replace(/^https?:\/\//, '')}</Text>
        </Pressable>

        <Text style={styles.foot}>© 2026 班管管 · App 版</Text>
      </ScrollView>
      <ServerSettingsModal visible={serverVisible} onClose={() => setServerVisible(false)} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 22, flexGrow: 1, alignItems: 'stretch' },
  brand: { alignItems: 'center', marginBottom: 34 },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1B1F29',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  logoText: { color: '#5B7CFF', fontSize: 38, fontWeight: '900' },
  brandName: { color: '#FFFFFF', fontSize: 34, fontWeight: '900', marginTop: 15, letterSpacing: 2 },
  slogan: { color: 'rgba(255,255,255,0.83)', fontSize: 14, marginTop: 7 },
  errorBox: {
    backgroundColor: 'rgba(255,225,226,0.95)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  errorText: { color: '#B72F35', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  retryButton: { alignSelf: 'center', marginTop: 8, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99, backgroundColor: '#FFFFFF' },
  retryText: { color: '#B72F35', fontSize: 12, fontWeight: '700' },
  chooseTip: { color: 'rgba(255,255,255,0.88)', fontSize: 14, marginBottom: 12, textAlign: 'center' },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 17,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.96)',
    marginBottom: 13,
    shadowColor: '#1B1F29',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  roleIconWrap: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  roleIcon: { fontSize: 26 },
  roleInfo: { flex: 1, marginLeft: 14 },
  roleTitle: { fontSize: 18, fontWeight: '800' },
  roleDesc: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  arrow: { fontSize: 32, fontWeight: '300', marginLeft: 6 },
  pressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 18, flexWrap: 'wrap' },
  link: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  dot: { color: 'rgba(255,255,255,0.6)', marginHorizontal: 10 },
  screenEntry: { alignSelf: 'center', marginTop: 16, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.16)' },
  screenEntryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  serverPill: { alignSelf: 'center', marginTop: 22, maxWidth: '90%', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: 'rgba(15,18,32,0.18)' },
  serverText: { color: 'rgba(255,255,255,0.78)', fontSize: 11 },
  foot: { color: 'rgba(255,255,255,0.62)', fontSize: 11, textAlign: 'center', marginTop: 22 },
});

