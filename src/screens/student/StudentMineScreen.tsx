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
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, ListHomeworkResult, ListReviewsResult, MyClassResult, MyScoresResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { TextPromptModal } from '../../components/Dialogs';
import { Avatar, Card, HeroPage, HeroPill, MenuItem, SectionTitle } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentMine'>;

export default function StudentMineScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { refresh, logout } = auth;
  const { showToast } = useToast();
  const [stats, setStats] = useState<{ rank: string; todo: number | string; review: number | string }>({
    rank: '—',
    todo: '—',
    review: '—',
  });
  const [pendingQuit, setPendingQuit] = useState<{ classId: string; className: string; ts: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [joinVisible, setJoinVisible] = useState(false);
  const profile = auth.user;

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      invoke<MyClassResult>('myClass'),
      invoke<ListHomeworkResult>('listHomework'),
      invoke<MyScoresResult>('myScores', { examId: '' }),
      invoke<ListReviewsResult>('listReviews'),
    ]);
    const [classRes, homeworkRes, scoresRes, reviewsRes] = results;
    if (classRes.status === 'fulfilled' && classRes.value.ok) {
      setPendingQuit(classRes.value.pendingQuit || null);
    }
    setStats((previous) => {
      let { rank, todo, review } = previous;
      if (homeworkRes.status === 'fulfilled' && homeworkRes.value.ok) {
        todo = (homeworkRes.value.list || []).filter((item) => (item.myStatus || '待完成') === '待完成').length;
      }
      if (scoresRes.status === 'fulfilled' && scoresRes.value.ok && scoresRes.value.hasExam) {
        rank = scoresRes.value.rank ? `第 ${scoresRes.value.rank} 名` : '—';
      } else if (scoresRes.status === 'fulfilled') {
        rank = '—';
      }
      if (reviewsRes.status === 'fulfilled' && reviewsRes.value.ok) {
        review = (reviewsRes.value.list || []).length;
      }
      return { rank, todo, review };
    });
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      load();
    }, [load, refresh])
  );

  const handleQuit = () => {
    if (pendingQuit) {
      Alert.alert(
        '退班申请审核中',
        `你已申请退出「${pendingQuit.className || profile?.className || '当前班级'}」，老师同意后才会生效。`,
        [
          { text: '关闭', style: 'cancel' },
          {
            text: '撤销申请',
            style: 'destructive',
            onPress: async () => {
              try {
                const result = await invoke<ApiResult>('quitClass', { action: 'cancel' });
                if (!result.ok) return showToast(result.msg || '撤销失败');
                setPendingQuit(null);
                showToast('已撤销退班申请');
              } catch (error) {
                showToast(errorMessage(error, '撤销失败'));
              }
            },
          },
        ]
      );
      return;
    }
    if (!profile?.className) return showToast('你还不在任何班级中');
    Alert.alert(
      '申请退出班级',
      `向老师申请退出「${profile.className}」？需要老师同意，同意后你就看不到本班的作业、成绩和点评了。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '提交申请',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await invoke<ApiResult & { classId?: string }>('quitClass', { action: 'leave' });
              if (!result.ok) return showToast(result.msg || '提交失败');
              setPendingQuit({ classId: result.classId || profile.classId || '', className: profile.className, ts: Date.now() });
              showToast('退班申请已提交');
            } catch (error) {
              showToast(errorMessage(error, '提交失败'));
            }
          },
        },
      ]
    );
  };

  const switchIdentity = () => {
    Alert.alert('切换身份', '确定退出当前账号并切换身份吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出并切换',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        },
      },
    ]);
  };

  return (
    <>
      <HeroPage
        title={profile?.name || '未设置姓名'}
        subtitle={`学生${profile?.className ? ` · ${profile.className}` : ' · 未加入班级'}`}
        right={<HeroPill label="编辑" onPress={() => navigation.navigate('EditProfile', { role: 'student' })} />}
        bottomNav={<BottomNav role="student" active={3} />}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          refresh();
          load();
        }}
      >
        <Card raised style={styles.profileCard}>
          <Avatar name={profile?.name || '生'} size={58} color={colors.accent} />
          <View style={{ flex: 1, marginLeft: 13 }}>
            <Text style={[styles.profileName, { color: colors.text }]}>{profile?.name || '未设置姓名'}</Text>
            <Text style={[styles.profileMeta, { color: colors.textSub }]}>
              {profile?.studentNo ? `学号 ${profile.studentNo} · ` : ''}{profile?.className || '未加入班级'}
            </Text>
            {profile?.signature ? <Text style={[styles.signature, { color: colors.text2 }]} numberOfLines={1}>{profile.signature}</Text> : null}
          </View>
        </Card>

        <Card style={styles.statsCard}>
          <StatItem value={stats.rank} label="班级排名" color={colors.accent} />
          <StatItem value={stats.todo} label="待交作业" color={colors.primaryDeep} />
          <StatItem value={stats.review} label="收到点评" color={colors.warn} />
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <SectionTitle title="我的班级" />
          <MenuItem icon="➕" label="加入班级" extra="输入邀请码" onPress={() => setJoinVisible(true)} />
          <MenuItem icon="🚪" label="退出班级" extra={pendingQuit ? '审核中' : '离开当前班'} onPress={handleQuit} />
          <MenuItem icon="📇" label="我的资料" extra="查看 / 编辑" onPress={() => navigation.navigate('EditProfile', { role: 'student' })} />
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <SectionTitle title="学习记录" />
          <MenuItem icon="✅" label="我的作业" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'StudentHomework' }] })} />
          <MenuItem icon="🏆" label="我的成绩" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'StudentScore' }] })} />
          <MenuItem icon="📅" label="课程表" extra="查看本周" onPress={() => navigation.navigate('Timetable')} />
          <MenuItem icon="💬" label="老师点评" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'StudentReview' }] })} />
          <MenuItem icon="⚙️" label="设置" onPress={() => navigation.navigate('Settings')} />
        </Card>

        <Card>
          <Text onPress={switchIdentity} style={[styles.switchText, { color: colors.danger }]}>切换身份 / 退出登录</Text>
        </Card>
      </HeroPage>

      <TextPromptModal
        visible={joinVisible}
        title="加入班级"
        description="输入老师提供的班级邀请码"
        placeholder="请输入班级邀请码"
        confirmText="加入"
        onClose={() => setJoinVisible(false)}
        onSubmit={async (value) => {
          const code = value.trim();
          if (!code) return '请输入班级邀请码';
          try {
            const result = await invoke<ApiResult & { classId: string; className: string }>('joinClass', { inviteCode: code });
            if (!result.ok) return result.msg || '加入失败';
            await refresh();
            setPendingQuit(null);
            showToast(`已加入「${result.className || '班级'}」`);
            return null;
          } catch (error) {
            return errorMessage(error, '加入失败');
          }
        }}
      />
    </>
  );
}

function StatItem({ value, label, color }: { value: number | string; label: string; color: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statNum, { color }]}>{value}</Text>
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
  statNum: { fontSize: 19, fontWeight: '900' },
  statLabel: { color: '#8A90A2', fontSize: 11.5, marginTop: 4 },
  switchText: { textAlign: 'center', fontSize: 15, fontWeight: '800', paddingVertical: 8 },
});

