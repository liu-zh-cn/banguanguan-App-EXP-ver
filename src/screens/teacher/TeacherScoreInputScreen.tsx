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
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, ExamScoresResult } from '../../api/types';
import { TextPromptModal } from '../../components/Dialogs';
import { AppInput, Card, Chip, EmptyState, GradientButton, SectionTitle, StackPage } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage, escapeHtml, todayStr } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherScoreInput'>;
interface ScoreRow {
  openid: string;
  name: string;
  no: string;
  val: string;
}

export default function TeacherScoreInputScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [examName, setExamName] = useState(route.params?.name || '');
  const [fullScore, setFullScore] = useState(100);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subjectIndex, setSubjectIndex] = useState(0);
  const [students, setStudents] = useState<ExamScoresResult['students']>([]);
  const [scores, setScores] = useState<Record<string, Record<string, number>>>({});
  const [rows, setRows] = useState<ScoreRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [batchVisible, setBatchVisible] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(navigation, dirty, '成绩还没保存，确定离开吗？');

  const buildRows = (subject: string, studentList: ExamScoresResult['students'], scoreMap: Record<string, Record<string, number>>) => {
    return studentList.map((student) => {
      const value = scoreMap[student.openid]?.[subject];
      return {
        openid: student.openid,
        name: student.name,
        no: student.no,
        val: typeof value === 'number' ? String(value) : '',
      };
    });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await invoke<ExamScoresResult>('getExamScores', { examId: route.params.examId });
      if (!result.ok) return showToast(result.msg || '加载失败');
      const subjectList = result.exam?.subjects || [];
      const scoreMap = result.scores || {};
      const studentList = result.students || [];
      setExamName(result.exam?.name || route.params?.name || '');
      setFullScore(result.exam?.fullScore || 100);
      setSubjects(subjectList);
      setSubjectIndex(0);
      setStudents(studentList);
      setScores(scoreMap);
      setRows(buildRows(subjectList[0] || '', studentList, scoreMap));
      setDirty(false);
    } catch (error) {
      showToast(errorMessage(error, '加载失败'));
    } finally {
      setLoading(false);
    }
  }, [route.params.examId, route.params.name, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const subject = subjects[subjectIndex] || '';

  const pickSubject = (index: number) => {
    if (index === subjectIndex || !subjects[index]) return;
    const switchNow = () => {
      const nextSubject = subjects[index];
      setSubjectIndex(index);
      setRows(buildRows(nextSubject, students, scores));
      setDirty(false);
    };
    if (!dirty) {
      switchNow();
      return;
    }
    Alert.alert('放弃未保存改动？', '当前科目有未保存的成绩改动，切换科目会丢失这些修改。', [
      { text: '继续编辑', style: 'cancel' },
      { text: '切换科目', style: 'destructive', onPress: switchNow },
    ]);
  };

  const updateRow = (index: number, value: string) => {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, val: value } : row)));
    setDirty(true);
  };

  const applyBatch = (text: string): string | null => {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return '粘贴内容为空';
    const nextRows = rows.map((row) => ({ ...row }));
    const byNo = new Map<string, number>();
    nextRows.forEach((row, index) => {
      if (row.no) byNo.set(String(row.no).trim(), index);
    });
    let matched = 0;
    let skipped = 0;
    let cursor = 0;
    lines.forEach((line) => {
      const parts = line.split(/[\s,，\t]+/).filter(Boolean);
      let key = '';
      let scoreText = '';
      if (parts.length >= 2) {
        key = parts[0];
        scoreText = parts[parts.length - 1];
      } else {
        scoreText = parts[0] || '';
      }
      const value = Number(scoreText);
      if (scoreText === '' || Number.isNaN(value) || value < 0 || value > fullScore) {
        skipped += 1;
        return;
      }
      if (key) {
        const index = byNo.get(key);
        if (index === undefined) {
          skipped += 1;
          return;
        }
        nextRows[index].val = String(value);
        matched += 1;
        return;
      }
      while (cursor < nextRows.length && nextRows[cursor].val !== '') cursor += 1;
      if (cursor >= nextRows.length) {
        skipped += 1;
        return;
      }
      nextRows[cursor].val = String(value);
      cursor += 1;
      matched += 1;
    });
    setRows(nextRows);
    setDirty(true);
    showToast(`填了 ${matched} 条${skipped ? `，跳过 ${skipped} 行` : ''}`);
    return null;
  };

  const copyScores = async () => {
    if (!students.length) return showToast('还没有学生');
    const lines = [['学号', '姓名', ...subjects].join('\t')];
    students.forEach((student) => {
      const scoreMap = scores[student.openid] || {};
      const cells = subjects.map((item) => (typeof scoreMap[item] === 'number' ? String(scoreMap[item]) : ''));
      lines.push([student.no || '', student.name || '', ...cells].join('\t'));
    });
    await Clipboard.setStringAsync(lines.join('\n'));
    showToast('成绩表已复制，可直接粘贴到 Excel');
  };

  const exportPdf = async () => {
    if (exporting) return;
    if (!students.length) return showToast('还没有学生');
    setExporting(true);
    try {
      const header = ['学号', '姓名', ...subjects, '总分'].map((cell) => `<th>${escapeHtml(cell)}</th>`).join('');
      const body = students.map((student) => {
        const scoreMap = scores[student.openid] || {};
        let total = 0;
        const cells = subjects.map((item) => {
          const value = scoreMap[item];
          if (typeof value === 'number') total += value;
          return `<td>${typeof value === 'number' ? value : '—'}</td>`;
        }).join('');
        return `<tr><td>${escapeHtml(student.no)}</td><td class="name">${escapeHtml(student.name)}</td>${cells}<td class="total">${total}</td></tr>`;
      }).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        @page { margin: 22px; }
        body { font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif; color: #1F2430; }
        .hero { background: linear-gradient(135deg,#5B7CFF,#7E5BFF); color: white; padding: 22px; border-radius: 16px; }
        h1 { margin: 0; font-size: 24px; } .sub { margin-top: 8px; font-size: 12px; opacity: .9; }
        table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; table-layout: fixed; }
        th { background: #F0F2F8; color: #6B7180; padding: 8px 4px; text-align: center; }
        td { padding: 8px 4px; text-align: center; border-bottom: 1px solid #EEF0F5; }
        td.name { font-weight: 700; } td.total { color: #3D5AFE; font-weight: 800; }
        tr:nth-child(even) td { background: #FAFBFE; }
        .foot { margin-top: 14px; color: #A6ABC0; font-size: 10px; text-align: right; }
      </style></head><body>
        <div class="hero"><h1>${escapeHtml(examName || '成绩单')}</h1><div class="sub">${escapeHtml(auth.user?.className || '')}${auth.user?.className ? ' · ' : ''}满分 ${fullScore} 分 · 共 ${students.length} 人</div></div>
        <table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>
        <div class="foot">班管管 · ${todayStr()}</div>
      </body></html>`;
      const pdf = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', dialogTitle: `${examName || '考试'}成绩单` });
      } else {
        showToast('成绩单已生成，可继续打印或分享');
      }
    } catch (error) {
      Alert.alert('导出失败', errorMessage(error, '当前环境无法生成成绩单'));
    } finally {
      setExporting(false);
    }
  };

  const save = async () => {
    if (saving) return;
    const items: { openid: string; name: string; score: number | null }[] = [];
    for (const row of rows) {
      const raw = String(row.val).trim();
      const previous = scores[row.openid] || {};
      const hadValue = typeof previous[subject] === 'number';
      if (raw === '') {
        if (hadValue) items.push({ openid: row.openid, name: row.name, score: null });
        continue;
      }
      const value = Number(raw);
      if (Number.isNaN(value) || value < 0 || value > fullScore) {
        showToast(`${row.name || '某位同学'} 的分数需在 0–${fullScore} 之间`);
        return;
      }
      items.push({ openid: row.openid, name: row.name, score: value });
    }
    if (!items.length) return showToast('没有需要保存的改动');
    setSaving(true);
    try {
      const result = await invoke<ApiResult & { saved: number; cleared: number }>('inputScores', {
        examId: route.params.examId,
        subject,
        items,
      });
      if (!result.ok) return showToast(result.msg || '保存失败');
      const nextScores: Record<string, Record<string, number>> = {};
      Object.entries(scores).forEach(([key, value]) => {
        nextScores[key] = { ...value };
      });
      items.forEach((item) => {
        if (!nextScores[item.openid]) nextScores[item.openid] = {};
        if (item.score === null) delete nextScores[item.openid][subject];
        else nextScores[item.openid][subject] = item.score;
      });
      setScores(nextScores);
      setRows(buildRows(subject, students, nextScores));
      setDirty(false);
      let message = `已保存 ${result.saved || 0} 条`;
      if (result.cleared) message += `，清除 ${result.cleared} 条`;
      showToast(message);
    } catch (error) {
      showToast(errorMessage(error, '保存失败'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <StackPage
        title="录入成绩"
        onBack={() => navigation.goBack()}
        footer={<GradientButton label={saving ? '保存中…' : `保存「${subject || '当前科目'}」成绩`} onPress={save} loading={saving} />}
      >
        <Card>
          <Text style={[styles.examName, { color: colors.text }]}>{examName || '考试'}</Text>
          <Text style={[styles.examMeta, { color: colors.textSub }]}>满分 {fullScore} 分 · 共 {students.length} 名学生</Text>
        </Card>

        <View style={styles.subjectWrap}>
          {subjects.map((item, index) => (
            <Chip key={item} label={item} active={index === subjectIndex} onPress={() => pickSubject(index)} />
          ))}
        </View>

        <View style={styles.tools}>
          <ToolButton icon="📋" label="批量粘贴" onPress={() => setBatchVisible(true)} />
          <ToolButton icon="📤" label="复制成绩表" onPress={copyScores} />
          <ToolButton icon="🖼" label={exporting ? '生成中…' : '导出成绩单'} onPress={exportPdf} />
        </View>

        <Card>
          <SectionTitle title={`${subject || '当前科目'} · 共 ${rows.length} 人`} />
          {rows.map((row, index) => (
            <View key={row.openid} style={[styles.scoreRow, { borderBottomColor: colors.line }]}>
              <View style={[styles.noBadge, { backgroundColor: colors.fill }]}>
                <Text style={[styles.noText, { color: colors.text2 }]}>{row.no}</Text>
              </View>
              <Text style={[styles.studentName, { color: colors.text }]} numberOfLines={1}>{row.name}</Text>
              <AppInput
                value={row.val}
                onChangeText={(value) => updateRow(index, value)}
                placeholder={String(fullScore)}
                keyboardType="decimal-pad"
                containerStyle={styles.scoreInputWrap}
                inputStyle={styles.scoreInput}
                maxLength={6}
              />
            </View>
          ))}
          {!loading && !rows.length ? (
            <EmptyState icon="👥" title="班里还没有学生" description="学生凭邀请码加入后即可录入成绩" />
          ) : null}
        </Card>
      </StackPage>

      <TextPromptModal
        visible={batchVisible}
        title={`批量粘贴 · ${subject}`}
        description="每行一条：学号+分数 或 只写分数（按名单顺序填空）。支持空格、逗号、Tab；填进表格后还需点保存。"
        placeholder={'01 95\n02 88\n92'}
        multiline
        confirmText="填进表格"
        onClose={() => setBatchVisible(false)}
        onSubmit={(value) => applyBatch(value)}
      />
    </>
  );
}

function ToolButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.toolButton, { backgroundColor: colors.card, borderColor: colors.line }, pressed && { opacity: 0.65 }]}>
      <Text style={styles.toolIcon}>{icon}</Text>
      <Text style={[styles.toolLabel, { color: colors.text2 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  examName: { fontSize: 18, fontWeight: '900' },
  examMeta: { fontSize: 12, marginTop: 6 },
  subjectWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingTop: 15 },
  tools: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 12 },
  toolButton: { flex: 1, borderWidth: 1, borderRadius: 15, paddingVertical: 11, alignItems: 'center', gap: 4 },
  toolIcon: { fontSize: 18 },
  toolLabel: { fontSize: 11.5, fontWeight: '600' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  noBadge: { width: 34, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  noText: { fontSize: 11.5, fontWeight: '700' },
  studentName: { flex: 1, fontSize: 14, fontWeight: '700', marginLeft: 10 },
  scoreInputWrap: { width: 92, marginBottom: 0 },
  scoreInput: { minHeight: 42, textAlign: 'right', fontWeight: '700' },
});

