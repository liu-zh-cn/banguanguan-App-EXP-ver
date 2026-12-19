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
import React, { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { MyScoresResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { Chart } from '../../components/Charts';
import { Card, Chip, EmptyState, HeroPage, ProgressBar, SectionTitle } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentScore'>;

export default function StudentScoreScreen(_props: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [data, setData] = useState<MyScoresResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const seqRef = useRef(0);

  const load = useCallback(async (examId = '') => {
    const seq = ++seqRef.current;
    try {
      const result = await invoke<MyScoresResult>('myScores', { examId });
      if (seq !== seqRef.current) return;
      if (!result.ok) {
        showToast(result.msg || '成绩加载失败');
        return;
      }
      setData(result);
    } catch (error) {
      if (seq === seqRef.current) showToast(errorMessage(error, '成绩加载失败'));
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load('');
    }, [load])
  );

  const hasExam = Boolean(data?.hasExam);
  const fullScore = data?.fullScore || 100;
  const rows = data?.rows || [];
  const history = data?.history || [];
  const subtitle = hasExam && data?.examName
    ? `${data.examName}${data.date ? ` · ${data.date}` : ''}`
    : '暂无已发布的考试';

  return (
    <HeroPage
      title="我的成绩"
      subtitle={subtitle}
      bottomNav={<BottomNav role="student" active={1} />}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load(data?.examId || '');
      }}
    >
      {hasExam ? (
        <Card raised style={styles.banner}>
          <BannerCell value={data?.total ?? 0} label="总分" />
          <BannerCell value={data?.avg ?? 0} label="平均分" divider={colors.fill2} />
          <BannerCell value={data?.rank || '—'} label="班级排名" color={colors.accent} />
        </Card>
      ) : null}

      {hasExam && (data?.exams?.length || 0) > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.examChips}>
          {(data?.exams || []).map((exam) => (
            <Chip
              key={exam._id}
              label={exam.name}
              active={data?.examId === exam._id}
              onPress={() => {
                if (data?.examId !== exam._id) load(exam._id);
              }}
            />
          ))}
        </ScrollView>
      ) : null}
      {data?.truncated ? <Text style={[styles.note, { color: colors.textSub }]}>考试较多，仅显示最近 200 场</Text> : null}

      {!loading && !hasExam ? (
        <Card raised={!hasExam && !data?.truncated}>
          <EmptyState icon="🏆" title="老师还没有发布成绩" description="过段时间再来看看吧" />
        </Card>
      ) : null}

      {hasExam && rows.length ? (
        <Card>
          <SectionTitle title={`各科成绩（满分 ${fullScore}）`} />
          <Chart type="bar" data={{ labels: rows.map((row) => row.subject), values: rows.map((row) => row.score), max: fullScore }} />
        </Card>
      ) : null}

      {history.length >= 2 ? (
        <Card>
          <SectionTitle title="我的成绩趋势" />
          <Text style={[styles.chartSub, { color: colors.textSub }]}>最近 {history.length} 次已发布考试的单次均分</Text>
          <Chart type="line" data={{ labels: history.map((item) => item.name), values: history.map((item) => item.avg), max: fullScore }} />
        </Card>
      ) : null}

      {hasExam && rows.length ? (
        <Card>
          <SectionTitle title="成绩明细" />
          {rows.map((row) => {
            const diff = Number((row.score - row.classAvg).toFixed(1));
            const positive = diff >= 0;
            return (
              <View key={row.subject} style={[styles.scoreItem, { borderBottomColor: colors.line }]}>
                <View style={styles.scoreTop}>
                  <Text style={[styles.subject, { color: colors.text }]}>{row.subject}</Text>
                  <View style={styles.scoreValues}>
                    <Text style={[styles.score, { color: colors.text }]}>{row.score}</Text>
                    <Text style={[styles.diff, { color: positive ? colors.tagGreenText : colors.danger }]}>
                      {positive ? '↑' : '↓'}{Math.abs(diff)}
                    </Text>
                    <Text style={[styles.rank, { color: colors.textSub }]}>第{row.classRank}名</Text>
                  </View>
                </View>
                <ProgressBar percent={(row.score / fullScore) * 100} />
              </View>
            );
          })}
          <Text style={[styles.tip, { color: colors.textSub }]}>↑↓ 表示该科与班级平均分的差值；均分与排名仅统计当前在班学生。</Text>
        </Card>
      ) : null}

      {hasExam && !rows.length ? (
        <Card>
          <EmptyState icon="📄" title="这次考试还没有你的成绩记录" />
        </Card>
      ) : null}
    </HeroPage>
  );
}

function BannerCell({ value, label, color, divider }: { value: string | number; label: string; color?: string; divider?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bannerCell, divider ? { borderRightColor: divider, borderRightWidth: StyleSheet.hairlineWidth } : null]}>
      <Text style={[styles.bannerValue, { color: color || colors.text }]}>{value}</Text>
      <Text style={[styles.bannerLabel, { color: colors.textSub }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 4 },
  bannerCell: { flex: 1, alignItems: 'center' },
  bannerValue: { fontSize: 23, fontWeight: '900' },
  bannerLabel: { fontSize: 11.5, marginTop: 5 },
  examChips: { paddingHorizontal: 14, paddingTop: 14, gap: 8 },
  note: { textAlign: 'center', fontSize: 11.5, paddingTop: 9 },
  chartSub: { fontSize: 11.5, marginBottom: 4 },
  scoreItem: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  scoreTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  subject: { fontSize: 15, fontWeight: '800' },
  scoreValues: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  score: { fontSize: 20, fontWeight: '900' },
  diff: { fontSize: 12, fontWeight: '700' },
  rank: { fontSize: 11.5 },
  tip: { fontSize: 11.5, lineHeight: 18, marginTop: 11 },
});

