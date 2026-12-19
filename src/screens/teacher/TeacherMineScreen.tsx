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
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, ListExamsResult, ListHomeworkResult, MyClassResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { Avatar, Card, HeroPage, HeroPill, MenuItem, SectionTitle } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherMine'>;

export default function TeacherMineScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { refresh } = auth;
  const { showToast } = useToast();
  const [stats, setStats] = useState<{ student: number | string; homework: number | string; exam: number | string }>({
    student: '—',
    homework: '—',
    exam: '—',
  });
  const [refreshing, setRefreshing] = useState(false);
  const profile = auth.user;

  const load = useCallback(async () => {
    try {
      const [classRes, homeworkRes, examRes] = await Promise.all([
        invoke<MyClassResult>('myClass'),
        invoke<ListHomeworkResult>('listHomework'),
        invoke<ListExamsResult>('listExams'),
      ]);
      setStats({
        student: classRes.ok ? (classRes.students || []).length : '—',
        homework: homeworkRes.ok ? (homeworkRes.list || []).length : '—',
        exam: examRes.ok ? (examRes.list || []).filter((item) => !item.published).length : '—',
      });
    } catch (error) {
      showToast(errorMessage(error, '数据加载失败'));
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      load();
    }, [load, refresh])
  );

  const showInviteCode = async () => {
    try {
      const result = await invoke<MyClassResult>('myClass');
      const code = result.class?.inviteCode;
      if (!code) return showToast('你还没有班级');
      Alert.alert(result.class?.name || '班级邀请码', `邀请码：${code}\n学生注册或加入班级时填写即可加入。`, [
        { text: '关闭', style: 'cancel' },
        {
          text: '复制',
          onPress: async () => {
            await Clipboard.setStringAsync(code);
            showToast('邀请码已复制');
          },
        },
      ]);
    } catch (error) {
      showToast(errorMessage(error, '查询失败'));
    }
  };

  const handleQuit = (action: 'leave' | 'dissolve') => {
    if (!profile?.className) return showToast(action === 'leave' ? '你还没有加入班级' : '你还没有班级');
    const isLeave = action === 'leave';
    Alert.alert(
      isLeave ? '退出班级' : '解散班级',
      isLeave
        ? `确定退出「${profile.className}」吗？之后看不到本班的学生、作业和成绩。班主任需要先转让班主任或解散班级。`
        : `解散「${profile.className}」不可恢复。\n只能解散空班：需要先移除所有学生和老师、删掉全部考试和作业。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: isLeave ? '退出' : '解散',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await invoke<ApiResult>('quitClass', { action });
              if (!result.ok) return showToast(result.msg || '操作失败');
              await auth.refresh();
              await load();
              showToast(result.msg || '已处理');
            } catch (error) {
              showToast(errorMessage(error, '操作失败'));
            }
          },
        },
      ]
    );
  };

  const logout = () => {
    Alert.alert('切换身份 / 退出登录', '确定退出当前账号并切换身份吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出登录',
        style: 'destructive',
        onPress: async () => {
          await auth.logout();
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        },
      },
    ]);
  };

  return (
    <HeroPage
      title={profile?.name || '未设置姓名'}
      subtitle={`${profile?.title || '老师'}${profile?.className ? ` · ${profile.className}` : ''}`}
      right={<HeroPill label="编辑" onPress={() => navigation.navigate('EditProfile', { role: 'teacher' })} />}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        refresh();
        load();
      }}
      bottomNav={<BottomNav role="teacher" active={4} />}
    >
      <Card raised style={styles.profileCard}>
        <Avatar name={profile?.name || '师'} size={58} color={colors.primary} />
        <View style={{ flex: 1, marginLeft: 13 }}>
          <Text style={[styles.profileName, { color: colors.text }]}>{profile?.name || '未设置姓名'}</Text>
          <Text style={[styles.profileMeta, { color: colors.textSub }]}>
            {profile?.subject ? `${profile.subject}老师` : '老师'}{profile?.className ? ` · ${profile.className}` : ''}
          </Text>
          {profile?.signature ? <Text style={[styles.signature, { color: colors.text2 }]} numberOfLines={1}>{profile.signature}</Text> : null}
        </View>
      </Card>

      <Card style={styles.statsCard}>
        <StatItem value={stats.student} label="学生" />
        <StatItem value={stats.homework} label="已布置作业" />
        <StatItem value={stats.exam} label="未发布成绩" />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <SectionTitle title="班级与教学" />
        <MenuItem icon="🏫" label="我的班级" extra="查看学生" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherClass' }] })} />
        <MenuItem icon="🎟️" label="班级邀请码" extra="发给学生" onPress={showInviteCode} />
        <MenuItem icon="📅" label="课程表" extra="编辑本周" onPress={() => navigation.navigate('Timetable')} />
        <MenuItem icon="📝" label="我的作业" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherHomework' }] })} />
        <MenuItem icon="💬" label="我的点评" extra="看学生回复" onPress={() => navigation.navigate('TeacherReviews')} />
        <MenuItem icon="📢" label="大屏广播" onPress={() => navigation.navigate('TeacherBroadcast')} />
        <MenuItem icon="📈" label="发布成绩" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherScorePublish' }] })} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <SectionTitle title="班级操作" />
        <MenuItem icon="🚪" label="退出班级" onPress={() => handleQuit('leave')} />
        <MenuItem icon="🗑️" label="解散班级" extra="仅限空班" onPress={() => handleQuit('dissolve')} />
        <MenuItem icon="⚙️" label="设置" onPress={() => navigation.navigate('Settings')} />
      </Card>

      <Card>
        <Text onPress={logout} style={[styles.switchText, { color: colors.danger }]}>切换身份 / 退出登录</Text>
      </Card>
    </HeroPage>
  );
}

function StatItem({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statNum}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center' },
  profileName: { fontSize: 19, fontWeight: '900' },
  profileMeta: { fontSize: 12.5, marginTop: 5 },
  signature: { fontSize: 12, marginTop: 5 },
  statsCard: { flexDirection: 'row', paddingVertical: 17 },
  statItem: { flex: 1, alignItems: 'center' },
  statNum: { color: '#3D5AFE', fontSize: 22, fontWeight: '900' },
  statLabel: { color: '#8A90A2', fontSize: 11.5, marginTop: 4 },
  switchText: { textAlign: 'center', fontSize: 15, fontWeight: '800', paddingVertical: 8 },
});

