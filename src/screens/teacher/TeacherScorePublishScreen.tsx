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
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, ExamItem, ListExamsResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { AppInput, Card, Chip, EmptyState, GradientButton, HeroPage, SectionTitle, SmallButton, Tag } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { FULL_SCORES } from '../../utils/constants';
import { errorMessage, parseSubjectList } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherScorePublish'>;

export default function TeacherScorePublishScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [fullScoreIndex, setFullScoreIndex] = useState(2);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubjects, setNewSubjects] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await invoke<ListExamsResult>('listExams');
      if (!result.ok) return showToast(result.msg || '考试列表加载失败');
      setExams(result.list || []);
      setTruncated(Boolean(result.truncated));
      setIsOwner(Boolean(result.isOwner));
      const latest = result.list?.[0];
      if (latest) {
        const index = FULL_SCORES.indexOf(Number(latest.fullScore));
        if (index >= 0) setFullScoreIndex(index);
      }
    } catch (error) {
      showToast(errorMessage(error, '考试列表加载失败'));
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const createExam = async () => {
    if (creating) return;
    if (!newName.trim()) return showToast('请输入考试名称');
    setCreating(true);
    try {
      const result = await invoke<ApiResult & { examId: string }>('createExam', {
        name: newName.trim(),
        subjects: parseSubjectList(newSubjects),
        fullScore: FULL_SCORES[fullScoreIndex],
      });
      if (!result.ok) return showToast(result.msg || '创建失败');
      setModalVisible(false);
      setNewName('');
      setNewSubjects('');
      showToast('考试已创建');
      load();
    } catch (error) {
      showToast(errorMessage(error, '创建失败'));
    } finally {
      setCreating(false);
    }
  };

  const togglePublish = async (exam: ExamItem) => {
    if (!exam.published && !(exam.scoreCount || 0)) return showToast('请先录入成绩');
    try {
      const result = await invoke<ApiResult & { published: boolean }>('setExamPublished', {
        examId: exam.id,
        published: !exam.published,
      });
      if (!result.ok) return showToast(result.msg || '操作失败');
      showToast(result.published ? '成绩已发布' : '已撤回发布');
      load();
    } catch (error) {
      showToast(errorMessage(error, '操作失败'));
    }
  };

  const removeExam = (exam: ExamItem) => {
    Alert.alert('删除考试', `确定删除「${exam.name}」？\n只有还没有成绩且未发布的考试可以删除，删除后无法恢复。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            const result = await invoke<ApiResult>('deleteExam', { examId: exam.id });
            if (!result.ok) return showToast(result.msg || '删除失败');
            showToast('考试已删除');
            load();
          } catch (error) {
            showToast(errorMessage(error, '删除失败'));
          }
        },
      },
    ]);
  };

  return (
    <>
      <HeroPage
        title="发布成绩"
        subtitle="录入并管理各次考试成绩的发布状态"
        bottomNav={<BottomNav role="teacher" active={3} />}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        <Card raised style={styles.summaryCard}>
          <Text style={[styles.summaryText, { color: colors.text }]}>共 {exams.length} 次考试</Text>
          <SmallButton label="＋ 新建考试" onPress={() => setModalVisible(true)} />
        </Card>

        <Card>
          <SectionTitle title="试卷满分" />
          <View style={styles.fullScoreRow}>
            {FULL_SCORES.map((score, index) => (
              <Chip key={score} label={`${score} 分`} active={fullScoreIndex === index} onPress={() => setFullScoreIndex(index)} style={{ flex: 1, alignItems: 'center' }} />
            ))}
          </View>
          <Text style={[styles.tip, { color: colors.textSub }]}>录入、图表和进度条都按这个满分换算；新建考试后不可修改。</Text>
        </Card>

        <Card>
          {exams.map((exam) => (
            <View key={exam.id} style={[styles.examItem, { borderBottomColor: colors.line }]}>
              <View style={styles.examHead}>
                <Text style={[styles.examName, { color: colors.text }]}>{exam.name}</Text>
                <Tag label={exam.published ? '已发布' : '未发布'} tone={exam.published ? 'green' : 'orange'} />
              </View>
              <Text style={[styles.examMeta, { color: colors.textSub }]}>
                考试日期：{exam.date || '—'} · 满分：{exam.fullScore} · 平均分：{exam.scoreCount ? exam.avg : '—'}
              </Text>
              <View style={styles.examActions}>
                <SmallButton
                  label="📥 录入成绩"
                  tone="ghost"
                  onPress={() => navigation.navigate('TeacherScoreInput', { examId: exam.id, name: exam.name })}
                />
                <SmallButton
                  label={exam.published ? '撤回发布' : '发布给学生'}
                  tone={exam.published ? 'warn' : 'primary'}
                  onPress={() => togglePublish(exam)}
                />
                {!exam.hasScores && isOwner ? (
                  <SmallButton label="删除" tone="danger" onPress={() => removeExam(exam)} />
                ) : null}
              </View>
            </View>
          ))}
          {truncated ? <Text style={[styles.tip, styles.center, { color: colors.textSub }]}>考试较多，仅显示最近 500 场</Text> : null}
          {!exams.length ? (
            <EmptyState icon="📈" title="还没有考试" description="点击上方「＋ 新建考试」开始录入成绩" />
          ) : null}
        </Card>
      </HeroPage>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setModalVisible(false)}>
            <Pressable style={[styles.modalCard, { backgroundColor: colors.card }]} onPress={(event) => event.stopPropagation()}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>新建考试</Text>
              <Text style={[styles.modalMeta, { color: colors.textSub }]}>本次使用 {FULL_SCORES[fullScoreIndex]} 分制</Text>
              <AppInput
                label="考试名称"
                placeholder="如：期中考试 / 第一次月考"
                value={newName}
                onChangeText={setNewName}
                maxLength={50}
                autoFocus
                containerStyle={{ marginTop: 14 }}
              />
              <AppInput
                label="考试科目（选填）"
                placeholder="用逗号或顿号分隔；留空使用默认六科"
                value={newSubjects}
                onChangeText={setNewSubjects}
                multiline
                helper="默认：语文、数学、英语、物理、化学、生物"
              />
              <View style={styles.modalButtons}>
                <Pressable onPress={() => setModalVisible(false)} style={[styles.modalButton, { backgroundColor: colors.fill }]}>
                  <Text style={[styles.modalButtonText, { color: colors.text2 }]}>取消</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <GradientButton label="创建考试" onPress={createExam} loading={creating} compact />
                </View>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summaryCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryText: { fontSize: 16, fontWeight: '800' },
  fullScoreRow: { flexDirection: 'row', gap: 7 },
  tip: { fontSize: 11.5, lineHeight: 18, marginTop: 10 },
  center: { textAlign: 'center', paddingVertical: 12 },
  examItem: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  examHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  examName: { fontSize: 16, fontWeight: '800', flex: 1 },
  examMeta: { fontSize: 12, lineHeight: 18, marginTop: 7 },
  examActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 11 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 22 },
  modalCard: { borderRadius: 22, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '900', textAlign: 'center' },
  modalMeta: { fontSize: 12, textAlign: 'center', marginTop: 5 },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalButton: { flex: 1, height: 40, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  modalButtonText: { fontSize: 13, fontWeight: '700' },
});

