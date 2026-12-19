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
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ActionSheetModal } from '../components/Dialogs';
import { ServerSettingsModal } from '../components/ServerSettingsModal';
import { Card, InfoRow, MenuItem, SmallButton, StackPage } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import { ThemeMode, useTheme } from '../themeContext';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const THEME_OPTIONS: { key: ThemeMode; label: string }[] = [
  { key: 'auto', label: '跟随系统' },
  { key: 'dark', label: '深色' },
  { key: 'light', label: '浅色' },
];

export default function SettingsScreen({ navigation }: Props) {
  const { colors, mode, setMode } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [themeSheet, setThemeSheet] = useState(false);
  const [serverVisible, setServerVisible] = useState(false);
  const currentThemeLabel = THEME_OPTIONS.find((item) => item.key === mode)?.label || '跟随系统';
  const version = Constants.expoConfig?.version || '1.0.0';

  const copyRecovery = async () => {
    if (!auth.recoveryCode) return showToast('注册后才会生成账号恢复码');
    await Clipboard.setStringAsync(auth.recoveryCode);
    showToast('账号恢复码已复制');
  };

  const clearCache = () => {
    Alert.alert('清除本地缓存', '将清除大屏绑定等本机缓存，账号与云端数据不受影响。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        onPress: async () => {
          await AsyncStorage.multiRemove(['screen_classId', 'screen_className', 'screen_code']);
          showToast('本地缓存已清除');
        },
      },
    ]);
  };

  const logout = () => {
    Alert.alert('退出登录', '确定退出当前账号并切换身份吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出登录',
        style: 'destructive',
        onPress: async () => {
          try {
            await auth.logout();
            navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
          } catch (error) {
            showToast(errorMessage(error, '退出失败'));
          }
        },
      },
    ]);
  };

  return (
    <StackPage title="设置" onBack={() => navigation.goBack()}>
      <Card style={{ paddingVertical: 6 }}>
        <InfoRow label="当前身份" value={auth.user?.role === 'student' ? '学生' : '老师'} />
        <InfoRow label="昵称" value={auth.user?.name || '未设置'} />
        <InfoRow label="所在班级" value={auth.user?.className || '未加入班级'} />
        <InfoRow label="账号恢复码" value={auth.recoveryCode || '注册后生成'} valueColor={colors.primaryDeep} />
        <View style={[styles.codeActions, { borderBottomColor: colors.line }]}>
          <SmallButton label="复制账号恢复码" tone="ghost" onPress={copyRecovery} />
        </View>
        <InfoRow label="版本" value={`${version} · ${__DEV__ ? '开发环境' : '发布构建'}`} />
        <InfoRow label="API 服务器" value={auth.apiBase.replace(/^https?:\/\//, '')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <MenuItem icon="📝" label="修改资料" onPress={() => navigation.navigate('EditProfile', { role: auth.user?.role })} />
        <MenuItem icon="🌗" label="主题" extra={currentThemeLabel} onPress={() => setThemeSheet(true)} />
        <MenuItem icon="🌐" label="API 服务器" extra="修改地址" onPress={() => setServerVisible(true)} />
        <MenuItem icon="🧹" label="清除本地缓存" onPress={clearCache} />
        <MenuItem
          icon="ℹ️"
          label="关于班管管"
          onPress={() =>
            Alert.alert(
              '关于班管管',
              `版本 ${version}\n帮助老师管理班级：统计 · 作业 · 成绩 · 点评 · 大屏广播。\n\nApp 版基于 Expo React Native 重构，数据保存在你配置的班管管 API 服务中。`
            )
          }
        />
        <MenuItem icon="🔒" label="隐私政策" onPress={() => navigation.navigate('Privacy', { tab: 'privacy' })} />
        <MenuItem icon="📄" label="用户服务协议" onPress={() => navigation.navigate('Privacy', { tab: 'agreement' })} />
      </Card>

      <Card>
        <Text onPress={logout} style={[styles.logout, { color: colors.danger }]}>退出登录 / 切换身份</Text>
      </Card>
      <ActionSheetModal
        visible={themeSheet}
        title="选择主题"
        items={THEME_OPTIONS.map((item) => `${item.label}${item.key === mode ? ' ✓' : ''}`)}
        onClose={() => setThemeSheet(false)}
        onPick={(index) => {
          const option = THEME_OPTIONS[index];
          if (option) {
            setMode(option.key);
            showToast(`已切换为${option.label}`);
          }
        }}
      />
      <ServerSettingsModal
        visible={serverVisible}
        onClose={() => setServerVisible(false)}
        onChanged={() => navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] })}
      />
    </StackPage>
  );
}

const styles = StyleSheet.create({
  codeActions: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  logout: { textAlign: 'center', fontSize: 15, fontWeight: '800', paddingVertical: 8 },
});

