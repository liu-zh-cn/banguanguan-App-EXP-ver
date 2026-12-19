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
import { Alert, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke, resolveMediaUrl } from '../../api/client';
import { ApiResult, HomeworkDetailResult, SubmissionDone } from '../../api/types';
import { AppInput, Card, EmptyState, HeroPage, SectionTitle, SmallButton, Tag } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherHomeworkSubmissions'>;

export default function TeacherHomeworkSubmissionsScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [detail, setDetail] = useState<HomeworkDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewUri, setPreviewUri] = useState('');

  const load = useCallback(async () => {
    try {
      const result = await invoke<HomeworkDetailResult>('listHomework', { homeworkId: route.params.homeworkId });
      if (!result.ok) return showToast(result.msg || '提交详情加载失败');
      setDetail(result);
    } catch (error) {
      showToast(errorMessage(error, '提交详情加载失败'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [route.params.homeworkId, showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const copyMissing = async () => {
    const missing = detail?.missing || [];
    if (!missing.length) return showToast('全班都交了');
    const text = missing.map((item) => `${item.no ? `${item.no} ` : ''}${item.name}`).join('、');
    await Clipboard.setStringAsync(text);
    showToast('未交名单已复制');
  };

  const startEdit = (item: SubmissionDone) => {
    setEditingId(item.openid);
    setScoreInput(typeof item.score === 'number' ? String(item.score) : '');
    setCommentInput(item.comment || '');
  };

  const saveGrade = async (item: SubmissionDone) => {
    if (saving) return;
    const raw = scoreInput.trim();
    let score: number | null = null;
    if (raw !== '') {
      const numberValue = Number(raw);
      if (Number.isNaN(numberValue) || numberValue < 0 || numberValue > 100) {
        return showToast('分数需在 0–100 之间');
      }
      score = Math.round(numberValue);
    }
    setSaving(true);
    try {
      const result = await invoke<ApiResult & { score: number | null; comment: string }>('gradeHomework', {
        homeworkId: route.params.homeworkId,
        studentOpenid: item.openid,
        score,
        comment: commentInput,
      });
      if (!result.ok) return showToast(result.msg || '保存失败');
      setDetail((previous) => {
        if (!previous) return previous;
        return {
          ...previous,
          done: previous.done.map((row) =>
            row.openid === item.openid
              ? { ...row, score: result.score, comment: result.comment, graded: result.score !== null || Boolean(result.comment) }
              : row
          ),
        };
      });
      setEditingId('');
      showToast('批改已保存');
    } catch (error) {
      Alert.alert('保存失败', errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const missing = detail?.missing || [];
  const done = detail?.done || [];
  const imageUri = (path: string) => resolveMediaUrl(auth.apiBase, path);

  return (
    <>
      <HeroPage
        title={detail?.homework.title || route.params.title || '作业提交'}
        subtitle={`已交 ${detail?.doneCount || 0}/${detail?.total || 0}${detail?.lateCount ? ` · 迟交 ${detail.lateCount}` : ''} · 未交 ${missing.length}`}
        onBack={() => navigation.goBack()}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        {missing.length ? (
          <Card raised>
            <SectionTitle
              title={`未交 ${missing.length} 人`}
              right={<SmallButton label="复制名单" tone="ghost" onPress={copyMissing} />}
            />
            <View style={styles.missingWrap}>
              {missing.map((item) => (
                <View key={item.openid} style={[styles.missingChip, { backgroundColor: colors.tagRedBg }]}>
                  <Text style={[styles.missingText, { color: colors.tagRedText }]}>{item.no} {item.name}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {done.map((item, index) => (
          <Card key={item.openid} raised={!missing.length && index === 0}>
            <View style={styles.doneHead}>
              <Text style={[styles.studentName, { color: colors.text }]}>{item.no} {item.name}</Text>
              {item.late ? <Tag label="迟交" tone="red" /> : null}
            </View>
            {item.content ? <Text style={[styles.content, { color: colors.text }]}>{item.content}</Text> : null}
            {item.images.length ? (
              <View style={styles.images}>
                {item.images.map((path) => (
                  <Pressable key={path} onPress={() => setPreviewUri(imageUri(path))}>
                    <Image source={{ uri: imageUri(path) }} style={styles.thumb} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            {item.graded ? (
              <View style={[styles.gradedBox, { backgroundColor: colors.fill3, borderColor: colors.line }]}>
                <Text style={[styles.gradedScore, { color: colors.primaryDeep }]}>
                  {item.score === null ? '已批改' : `${item.score} 分`}
                </Text>
                {item.comment ? <Text style={[styles.gradedComment, { color: colors.text2 }]}>{item.comment}</Text> : null}
              </View>
            ) : null}

            {editingId === item.openid ? (
              <View style={[styles.editBox, { borderTopColor: colors.line }]}>
                <View style={styles.editRow}>
                  <AppInput
                    placeholder="0-100"
                    keyboardType="decimal-pad"
                    value={scoreInput}
                    onChangeText={setScoreInput}
                    containerStyle={styles.scoreField}
                    maxLength={5}
                  />
                  <AppInput
                    placeholder="评语（选填，200 字内）"
                    value={commentInput}
                    onChangeText={setCommentInput}
                    containerStyle={{ flex: 2, marginBottom: 0 }}
                    maxLength={200}
                  />
                </View>
                <View style={styles.editActions}>
                  <SmallButton label="取消" tone="plain" onPress={() => setEditingId('')} />
                  <SmallButton label={saving ? '保存中…' : '保存批改'} onPress={() => saveGrade(item)} disabled={saving} />
                </View>
              </View>
            ) : (
              <View style={[styles.gradeActionRow, { borderTopColor: colors.line }]}>
                <SmallButton label={item.graded ? '重新批改' : '批改'} tone="plain" onPress={() => startEdit(item)} />
              </View>
            )}
          </Card>
        ))}

        {!loading && !done.length ? (
          <Card raised={!missing.length}>
            <EmptyState icon="📥" title="还没有人提交" description="学生提交后会显示文字、图片与批改入口" />
          </Card>
        ) : null}
      </HeroPage>

      <Modal visible={Boolean(previewUri)} transparent animationType="fade" onRequestClose={() => setPreviewUri('')}>
        <Pressable style={[styles.previewBackdrop, { backgroundColor: 'rgba(0,0,0,0.92)' }]} onPress={() => setPreviewUri('')}>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
          <Text style={styles.previewClose}>点击任意位置关闭</Text>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  missingWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  missingChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  missingText: { fontSize: 12, fontWeight: '700' },
  doneHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  studentName: { fontSize: 15, fontWeight: '800' },
  content: { fontSize: 14, lineHeight: 22, marginTop: 10 },
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 11 },
  thumb: { width: 82, height: 82, borderRadius: 12, backgroundColor: '#E9ECF4' },
  gradedBox: { borderWidth: 1, borderRadius: 13, padding: 11, marginTop: 12 },
  gradedScore: { fontSize: 17, fontWeight: '900' },
  gradedComment: { fontSize: 13, lineHeight: 20, marginTop: 5 },
  editBox: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 13, paddingTop: 12 },
  editRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  scoreField: { flex: 1, marginBottom: 0 },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 9 },
  gradeActionRow: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 13, paddingTop: 11, alignItems: 'flex-end' },
  previewBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  previewImage: { width: '100%', height: '78%' },
  previewClose: { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 14 },
});

