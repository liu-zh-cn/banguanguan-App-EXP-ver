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
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, HomeworkItem, ListHomeworkResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { AppInput, Card, Chip, EmptyState, GradientButton, HeroPage, ProgressBar, SectionTitle, Tag } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { DEFAULT_SUBJECTS } from '../../utils/constants';
import { dateOffset, errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherHomework'>;
type HomeworkRow = HomeworkItem & { pct: number };

export default function TeacherHomeworkAssignScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [subjectIndex, setSubjectIndex] = useState(0);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [deadline, setDeadline] = useState('');
  const [list, setList] = useState<HomeworkRow[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(navigation, dirty, '作业还没发布，确定离开吗？');

  const load = useCallback(async () => {
    try {
      const result = await invoke<ListHomeworkResult>('listHomework');
      if (!result.ok) return showToast(result.msg || '作业加载失败');
      const rows = (result.list || []).map((item) => ({
        ...item,
        pct: item.total ? Math.min(100, Math.round(((item.done || 0) / item.total) * 100)) : 0,
      }));
      setList(rows);
      setTruncated(Boolean(result.truncated));
    } catch (error) {
      showToast(errorMessage(error, '作业加载失败'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const submit = async () => {
    if (submitting) return;
    if (!title.trim()) return showToast('请填写作业标题');
    setSubmitting(true);
    try {
      const result = await invoke<ApiResult>('assignHomework', {
        subject: DEFAULT_SUBJECTS[subjectIndex],
        title: title.trim(),
        content,
        deadline,
      });
      if (!result.ok) return showToast(result.msg || '发布失败');
      setDirty(false);
      setTitle('');
      setContent('');
      setDeadline('');
      showToast('作业已发布');
      load();
    } catch (error) {
      showToast(errorMessage(error, '发布失败'));
    } finally {
      setSubmitting(false);
    }
  };

  const setDeadlineValue = (value: string) => {
    setDeadline(value);
    setDirty(true);
  };

  const remove = (item: HomeworkRow) => {
    Alert.alert('撤回作业', `确定撤回「${item.title}」？\n已交的 ${item.done || 0} 份提交记录会一并删除，且无法恢复。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '撤回',
        style: 'destructive',
        onPress: async () => {
          try {
            const result = await invoke<ApiResult>('deleteHomework', { homeworkId: item.id });
            if (!result.ok) return showToast(result.msg || '撤回失败');
            showToast('作业已撤回');
            load();
          } catch (error) {
            showToast(errorMessage(error, '撤回失败'));
          }
        },
      },
    ]);
  };

  return (
    <HeroPage title="布置作业" subtitle="快速下发任务，实时查看完成进度" bottomNav={<BottomNav role="teacher" active={2} />}>
      <Card raised>
        <SectionTitle title="新建作业" />
        <Text style={[styles.label, { color: colors.text2 }]}>学科</Text>
        <View style={styles.subjectWrap}>
          {DEFAULT_SUBJECTS.map((subject, index) => (
            <Chip
              key={subject}
              label={subject}
              active={subjectIndex === index}
              onPress={() => {
                setSubjectIndex(index);
                setDirty(true);
              }}
            />
          ))}
        </View>
        <AppInput
          label="标题"
          placeholder="请输入作业标题"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            setDirty(true);
          }}
          maxLength={100}
        />
        <AppInput
          label="作业要求"
          placeholder="选填，描述作业内容与要求（2000 字内）"
          value={content}
          onChangeText={(value) => {
            setContent(value);
            setDirty(true);
          }}
          multiline
          maxLength={2000}
        />
        <AppInput
          label="截止日期"
          placeholder="YYYY-MM-DD"
          value={deadline}
          onChangeText={setDeadlineValue}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <View style={styles.dateChips}>
          <Chip label="今天" onPress={() => setDeadlineValue(dateOffset(0))} />
          <Chip label="明天" onPress={() => setDeadlineValue(dateOffset(1))} />
          <Chip label="一周后" onPress={() => setDeadlineValue(dateOffset(7))} />
          <Chip label="清除" onPress={() => setDeadlineValue('')} />
        </View>
        <GradientButton label="发布作业" onPress={submit} loading={submitting} style={{ marginTop: 4 }} />
      </Card>

      <Card>
        <SectionTitle title="已布置作业" right={<Text style={[styles.count, { color: colors.textSub }]}>{list.length} 份</Text>} />
        {list.map((item) => (
          <View key={item.id} style={[styles.hwItem, { borderBottomColor: colors.line }]}>
            <View style={styles.hwHead}>
              <View style={styles.hwTitleWrap}>
                <Tag label={item.subject || '作业'} tone="blue" />
                <Text style={[styles.hwTitle, { color: colors.text }]} numberOfLines={2}>{item.title}</Text>
              </View>
              <Pressable onPress={() => remove(item)} hitSlop={8}>
                <Text style={[styles.removeText, { color: colors.danger }]}>撤回</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => navigation.navigate('TeacherHomeworkSubmissions', { homeworkId: item.id, title: item.title })}
            >
              <Text style={[styles.hwMeta, { color: colors.textSub }]}>
                截止 {item.deadline || '未设置'} · 已交 {item.done || 0}/{item.total || 0}
                {item.late ? ` · 迟交 ${item.late}` : ''} · <Text style={{ color: colors.primaryDeep, fontWeight: '700' }}>查看提交 ›</Text>
              </Text>
            </Pressable>
            <View style={styles.progressRow}>
              <ProgressBar percent={item.pct} />
              <Text style={[styles.pctText, { color: colors.textSub }]}>{item.pct}%</Text>
            </View>
          </View>
        ))}
        {truncated ? <Text style={[styles.footNote, { color: colors.textSub }]}>作业较多，仅显示最近 500 条</Text> : null}
        {!loading && !list.length ? <EmptyState icon="📝" title="还没有布置作业" description="在上方填写标题与要求，发布第一份作业吧" /> : null}
      </Card>
    </HeroPage>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  subjectWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  dateChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: -5, marginBottom: 15 },
  count: { fontSize: 12 },
  hwItem: { paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  hwHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  hwTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  hwTitle: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  removeText: { fontSize: 12, fontWeight: '700', paddingTop: 4 },
  hwMeta: { fontSize: 12, lineHeight: 19, marginTop: 9 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 9 },
  pctText: { fontSize: 11, width: 34, textAlign: 'right' },
  footNote: { textAlign: 'center', fontSize: 12, paddingTop: 14 },
});

