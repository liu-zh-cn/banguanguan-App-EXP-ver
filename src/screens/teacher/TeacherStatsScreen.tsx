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
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ClassStatsResult, MyClassResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { Chart } from '../../components/Charts';
import { Card, EmptyState, HeroPage, SectionTitle, SegmentControl } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherStats'>;
type ChartKey = 'bar' | 'line' | 'pie' | 'radar';

const CHART_OPTIONS: { key: ChartKey; label: string }[] = [
  { key: 'bar', label: '柱状图' },
  { key: 'line', label: '折线图' },
  { key: 'pie', label: '饼图' },
  { key: 'radar', label: '雷达图' },
];

export default function TeacherStatsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [className, setClassName] = useState(auth.user?.className || '未设置班级');
  const [stats, setStats] = useState<ClassStatsResult | null>(null);
  const [chartKey, setChartKey] = useState<ChartKey>('bar');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const [classResult, statsResult] = await Promise.all([
        invoke<MyClassResult>('myClass'),
        invoke<ClassStatsResult>('classStats'),
      ]);
      if (classResult.ok) setClassName(classResult.class?.name || '未设置班级');
      if (statsResult.ok) setStats(statsResult);
      else if (statsResult.msg) showToast(statsResult.msg);
    } catch (error) {
      showToast(errorMessage(error, '统计数据加载失败'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load])
  );

  const fullScore = stats?.fullScore || 100;
  const overview = stats?.overview || { studentCount: '—', avgScore: '—', excellentRate: '—', passRate: '—' };
  const chartMeta: Record<ChartKey, { title: string; desc: string }> = {
    bar: { title: '各科平均分', desc: `最近一次考试 · 满分 ${fullScore} 分 · 按全部已录分数计算` },
    line: { title: '考试平均分趋势', desc: '历次考试 · 每次考试的全部已录分数' },
    pie: { title: '成绩分布', desc: '按学生均分统计 · 缺考与未录入不计入' },
    radar: { title: '各科均分雷达', desc: `最近一次考试 · 满分 ${fullScore} 分` },
  };

  return (
    <HeroPage
      title={className}
      subtitle="数据统计 · 2026 秋季学期"
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load(false);
      }}
      bottomNav={<BottomNav role="teacher" active={0} />}
      right={<View style={styles.badge}><Text style={styles.badgeText}>📊 数据看板</Text></View>}
    >
      <Card raised style={styles.statGrid}>
        <StatCell value={overview.studentCount} label="班级人数" color={colors.text} divider={colors.fill2} />
        <StatCell value={overview.avgScore} label="班级均分" color={colors.text} divider={colors.fill2} />
        <StatCell value={overview.excellentRate === '—' ? '—' : `${overview.excellentRate}%`} label="优秀率" color={colors.accent} divider={colors.fill2} />
        <StatCell value={overview.passRate === '—' ? '—' : `${overview.passRate}%`} label="及格率" color={colors.primaryDeep} />
      </Card>
      <Text style={[styles.explain, { color: colors.textSub }]}>
        班级均分按最近一次考试的全部已录分数计算；优秀率 / 及格率按每位学生的均分统计。缺考与尚未录入目前都计为“未参与”，不计入分母。
      </Text>

      <Card>
        <SectionTitle title="数据图表" />
        <SegmentControl options={CHART_OPTIONS} value={chartKey} onChange={setChartKey} />
        <View style={styles.chartHead}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>{chartMeta[chartKey].title}</Text>
          <Text style={[styles.chartDesc, { color: colors.text3 }]}>{chartMeta[chartKey].desc}</Text>
        </View>
        {loading && !stats ? (
          <EmptyState icon="📊" title="正在加载统计数据…" />
        ) : stats?.hasData ? (
          chartKey === 'bar' ? (
            <Chart type="bar" data={stats.subjectAvg} />
          ) : chartKey === 'line' ? (
            <Chart type="line" data={stats.trend} />
          ) : chartKey === 'pie' ? (
            <Chart type="pie" data={stats.dist} />
          ) : (
            <Chart type="radar" data={stats.radar} />
          )
        ) : (
          <EmptyState icon="📊" title="暂无成绩数据" description="请先到「发布成绩」新建考试并录入成绩" />
        )}
      </Card>

      <Card>
        <SectionTitle title="快捷操作" />
        <View style={styles.quickRow}>
          <QuickItem icon="👥" label="管理学生" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherClass' }] })} />
          <QuickItem icon="📝" label="布置作业" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherHomework' }] })} />
          <QuickItem icon="📈" label="发布成绩" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TeacherScorePublish' }] })} />
          <QuickItem icon="📢" label="大屏广播" onPress={() => navigation.navigate('TeacherBroadcast')} />
        </View>
      </Card>
    </HeroPage>
  );
}

function StatCell({ value, label, color, divider }: { value: string | number; label: string; color: string; divider?: string }) {
  return (
    <View style={[styles.statCell, divider ? { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: divider } : null]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: '#8A90A2' }]}>{label}</Text>
    </View>
  );
}

function QuickItem({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.65 }]}>
      <View style={[styles.quickIconWrap, { backgroundColor: colors.primaryLight }]}>
        <Text style={styles.quickIcon}>{icon}</Text>
      </View>
      <Text style={[styles.quickLabel, { color: colors.text2 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: { backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)', borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7 },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  statGrid: { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 2 },
  statCell: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statValue: { fontSize: 23, fontWeight: '900' },
  statLabel: { fontSize: 11.5, marginTop: 5 },
  explain: { fontSize: 11, lineHeight: 17, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 2 },
  chartHead: { marginBottom: 8 },
  chartTitle: { fontSize: 15, fontWeight: '800' },
  chartDesc: { fontSize: 11, lineHeight: 17, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 4 },
  quickItem: { flex: 1, alignItems: 'center', gap: 7, paddingVertical: 2 },
  quickIconWrap: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  quickIcon: { fontSize: 23 },
  quickLabel: { fontSize: 11.5, textAlign: 'center' },
});

