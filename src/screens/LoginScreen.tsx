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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { Role } from '../api/types';
import { errorMessage } from '../utils/format';
import { ServerSettingsModal } from '../components/ServerSettingsModal';
import { AppInput, Card, GradientButton, HeroPage, SegmentControl } from '../components/ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [logging, setLogging] = useState(false);
  const [demoRole, setDemoRole] = useState<Role>('teacher');
  const [demoLoading, setDemoLoading] = useState(false);
  const [serverVisible, setServerVisible] = useState(false);
  const demoEnabled = process.env.EXPO_PUBLIC_ENABLE_DEMO === '1' || (__DEV__ && process.env.EXPO_PUBLIC_ENABLE_DEMO !== '0');

  const enter = (role: Role) => {
    navigation.reset({ index: 0, routes: [{ name: role === 'student' ? 'StudentHomework' : 'TeacherStats' }] });
  };

  const submit = async () => {
    if (logging) return;
    if (!code.trim()) {
      showToast('请输入账号恢复码');
      return;
    }
    setLogging(true);
    try {
      const result = await auth.loginWithCode(code);
      if (!result.ok || !result.user) {
        Alert.alert('登录失败', result.msg || '账号恢复码无效');
        return;
      }
      enter(result.user.role);
    } catch (error) {
      Alert.alert('登录失败', errorMessage(error));
    } finally {
      setLogging(false);
    }
  };

  const demo = async () => {
    if (demoLoading) return;
    setDemoLoading(true);
    try {
      const result = await auth.demoLogin(demoRole);
      if (!result.ok || !result.user) {
        Alert.alert('体验登录失败', result.msg || '请确认后端服务已启动');
        return;
      }
      enter(result.user.role);
    } catch (error) {
      Alert.alert('体验登录失败', errorMessage(error));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <HeroPage title="欢迎回来" subtitle="使用账号恢复码登录，继续管理你的班级" onBack={() => navigation.goBack()}>
      <Card raised>
        <AppInput
          label="账号恢复码"
          placeholder="BG-XXXX-XXXX"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={24}
          helper="注册成功时自动生成；忘记时可在原设备的「设置」页查看。"
        />
        <GradientButton label="登录" onPress={submit} loading={logging} />

        {demoEnabled ? (
          <>
            <View style={styles.divider}>
              <View style={[styles.line, { backgroundColor: colors.line }]} />
              <Text style={[styles.dividerText, { color: colors.text3 }]}>或使用演示账号</Text>
              <View style={[styles.line, { backgroundColor: colors.line }]} />
            </View>
            <SegmentControl
              options={[
                { key: 'teacher', label: '👩‍🏫 老师' },
                { key: 'student', label: '🎓 学生' },
              ]}
              value={demoRole}
              onChange={setDemoRole}
            />
            <GradientButton label="以所选身份体验登录" onPress={demo} loading={demoLoading} />
            <Text style={[styles.demoTip, { color: colors.textSub }]}>
              演示数据保存在本机后端：高三(2)班、5 位学生、2 场考试及作业点评，可自由修改。
            </Text>
          </>
        ) : null}

        <View style={styles.bottomRow}>
          <Pressable onPress={() => navigation.navigate('Register', undefined)}>
            <Text style={[styles.link, { color: colors.primaryDeep }]}>还没有账号？立即注册 ›</Text>
          </Pressable>
          <Pressable onPress={() => setServerVisible(true)}>
            <Text style={[styles.serverLink, { color: colors.textSub }]}>服务器设置</Text>
          </Pressable>
        </View>
      </Card>
      <ServerSettingsModal visible={serverVisible} onClose={() => setServerVisible(false)} />
    </HeroPage>
  );
}

const styles = StyleSheet.create({
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontSize: 12, marginHorizontal: 10 },
  demoTip: { fontSize: 11.5, lineHeight: 18, textAlign: 'center', marginTop: 12 },
  bottomRow: { marginTop: 20, alignItems: 'center', gap: 12 },
  link: { fontSize: 13, fontWeight: '700' },
  serverLink: { fontSize: 12, textDecorationLine: 'underline' },
});

