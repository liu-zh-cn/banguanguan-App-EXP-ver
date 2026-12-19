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
import { ApiResult, StudentProfileResult } from '../../api/types';
import { Chart } from '../../components/Charts';
import { ActionSheetModal, TextPromptModal } from '../../components/Dialogs';
import { Avatar, Card, EmptyState, GradientButton, SectionTitle, StackPage, Tag } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { PALETTE, REVIEW_TYPES, TYPE_MAP } from '../../utils/constants';
import { errorMessage, fmtTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherStudentProfile'>;

export default function TeacherStudentProfileScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [data, setData] = useState<StudentProfileResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviewSheet, setReviewSheet] = useState(false);
  const [promptType, setPromptType] = useState<string>('');

  const load = useCallback(async () => {
    try {
      const result = await invoke<StudentProfileResult>('studentProfile', { openid: route.params.openid });
      if (!result.ok) return showToast(result.msg || '档案加载失败');
      setData(result);
    } catch (error) {
      showToast(errorMessage(error, '档案加载失败'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [route.params.openid, showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const student = data?.student || { openid: route.params.openid, name: route.params.name || '学生', no: '', gender: '', signature: '' };
  const homework = data?.homework || { total: 0, done: 0, late: 0, graded: 0, avgScore: null };
  const exams = data?.exams || [];
  const reviews = data?.reviews || [];
  const trendMax = Math.max(100, ...exams.map((exam) => exam.fullScore || 100));

  return (
    <>
      <StackPage
        title="学生档案"
        onBack={() => navigation.goBack()}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        footer={<GradientButton label="给 TA 写点评" icon="💬" onPress={() => setReviewSheet(true)} />}
      >
        <Card>
          <View style={styles.profileRow}>
            <Avatar name={student.name} size={58} color={PALETTE[0]} />
            <View style={{ flex: 1, marginLeft: 13 }}>
              <Text style={[styles.studentName, { color: colors.text }]}>{student.name || '未命名'}</Text>
              <Text style={[styles.studentMeta, { color: colors.textSub }]}>
                学号 {student.no || '未设置'}{student.gender ? ` · ${student.gender}` : ''}
              </Text>
              {student.signature ? <Text style={[styles.signature, { color: colors.text2 }]}>{student.signature}</Text> : null}
            </View>
          </View>
        </Card>

        <Card>
          <SectionTitle title="作业完成" />
          <View style={styles.statsGrid}>
            <Stat value={`${homework.done || 0}/${homework.total || 0}`} label="已交" color={colors.text} />
            <Stat value={String(homework.late || 0)} label="迟交" color={homework.late ? colors.danger : colors.text} />
            <Stat value={String(homework.graded || 0)} label="已批改" color={colors.text} />
            <Stat value={homework.avgScore === null || homework.avgScore === undefined ? '—' : String(homework.avgScore)} label="作业均分" color={colors.primaryDeep} />
          </View>
        </Card>

        <Card>
          <SectionTitle title={`成绩（${exams.length} 场）`} />
          {exams.map((exam) => (
            <Pressable
              key={exam.examId}
              onPress={() => navigation.navigate('TeacherScoreInput', { examId: exam.examId, name: exam.name })}
              style={[styles.examRow, { borderBottomColor: colors.line }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.examName, { color: colors.text }]}>{exam.name}</Text>
                <Text style={[styles.examDate, { color: colors.textSub }]}>{exam.date || '—'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.examTotal, { color: colors.primaryDeep }]}>{exam.total}</Text>
                <Text style={[styles.examDate, { color: colors.textSub }]}>均 {exam.avg}</Text>
              </View>
            </Pressable>
          ))}
          {!loading && !exams.length ? <EmptyState icon="📈" title="还没有已发布的成绩" /> : null}
        </Card>

        {exams.length >= 2 ? (
          <Card>
            <SectionTitle title="成绩趋势" />
            <Chart
              type="line"
              data={{
                labels: exams.map((exam) => exam.name),
                values: exams.map((exam) => exam.avg),
                max: trendMax,
              }}
            />
          </Card>
        ) : null}

        <Card>
          <SectionTitle title={`收到点评（${reviews.length}）`} />
          {reviews.map((review, index) => {
            const preset = TYPE_MAP[review.type] || TYPE_MAP['建议'];
            return (
              <View key={`${review.ts}-${index}`} style={[styles.reviewItem, { borderBottomColor: colors.line }]}>
                <View style={styles.reviewHead}>
                  <Tag label={review.type || '点评'} tone={preset.tag} />
                  <Text style={[styles.reviewTime, { color: colors.textSub }]}>{fmtTime(review.ts)}</Text>
                </View>
                <Text style={[styles.reviewContent, { color: colors.text }]}>{review.content}</Text>
                {review.reply ? (
                  <View style={[styles.replyBox, { backgroundColor: colors.tint }]}>
                    <Text style={[styles.replyText, { color: colors.text2 }]}>学生回复：{review.reply}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
          {!loading && !reviews.length ? <EmptyState icon="💬" title="还没有点评" /> : null}
        </Card>
      </StackPage>

      <ActionSheetModal
        visible={reviewSheet}
        title={`给 ${student.name || '该学生'} 写点评`}
        items={[...REVIEW_TYPES]}
        onClose={() => setReviewSheet(false)}
        onPick={(index) => setPromptType(REVIEW_TYPES[index] || '表扬')}
      />
      <TextPromptModal
        visible={Boolean(promptType)}
        title={`写点评（${promptType}）`}
        placeholder="写点鼓励或建议…"
        multiline
        maxLength={500}
        confirmText="发送"
        onClose={() => setPromptType('')}
        onSubmit={async (content) => {
          if (!content.trim()) return '点评内容不能为空';
          try {
            const result = await invoke<ApiResult>('addReview', {
              studentOpenid: route.params.openid,
              type: promptType,
              content: content.trim(),
            });
            if (!result.ok) return result.msg || '发送失败';
            showToast('已发送点评');
            load();
            return null;
          } catch (error) {
            return errorMessage(error, '发送失败');
          }
        }}
      />
    </>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={styles.statCell}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  studentName: { fontSize: 20, fontWeight: '900' },
  studentMeta: { fontSize: 12.5, marginTop: 5 },
  signature: { fontSize: 12.5, lineHeight: 19, marginTop: 7 },
  statsGrid: { flexDirection: 'row' },
  statCell: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '900' },
  statLabel: { color: '#8A90A2', fontSize: 11.5, marginTop: 4 },
  examRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  examName: { fontSize: 14.5, fontWeight: '800' },
  examDate: { fontSize: 11.5, marginTop: 4 },
  examTotal: { fontSize: 19, fontWeight: '900' },
  reviewItem: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewTime: { fontSize: 11.5 },
  reviewContent: { fontSize: 13.5, lineHeight: 21, marginTop: 8 },
  replyBox: { borderRadius: 12, padding: 10, marginTop: 9 },
  replyText: { fontSize: 12.5, lineHeight: 19 },
});

