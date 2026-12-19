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
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { invoke } from '../../api/client';
import { ApiResult, ClassStatsResult, MyClassResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { ActionSheetModal, TextPromptModal } from '../../components/Dialogs';
import { Avatar, Card, Chip, EmptyState, HeroPage, HeroPill, SectionTitle, SmallButton } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { PALETTE, REVIEW_TYPES } from '../../utils/constants';
import { errorMessage, fmtTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherClass'>;
type FilterKey = 'all' | 'excellent' | 'warn';

interface ActionSheetState {
  title?: string;
  items: string[];
  onPick: (index: number) => void;
}

interface PromptState {
  title: string;
  description?: string;
  placeholder?: string;
  initialValue?: string;
  multiline?: boolean;
  maxLength?: number;
  onSubmit: (value: string) => Promise<string | null | undefined> | string | null | undefined;
}

export default function TeacherClassScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<MyClassResult | null>(null);
  const [stats, setStats] = useState<ClassStatsResult | null>(null);
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState<ActionSheetState | null>(null);
  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const seqRef = useRef(0);
  const busyRef = useRef(false);
  const suppressPressRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++seqRef.current;
    try {
      const [classRes, statsRes] = await Promise.all([
        invoke<MyClassResult>('myClass'),
        invoke<ClassStatsResult>('classStats'),
      ]);
      if (seq !== seqRef.current) return;
      if (classRes.ok) setData(classRes);
      else if (classRes.msg) showToast(classRes.msg);
      setStats(statsRes.ok ? statsRes : null);
    } catch (error) {
      if (seq === seqRef.current) showToast(errorMessage(error, '班级数据加载失败'));
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const className = data?.class?.name || '未设置班级';
  const expectedCount = data?.class?.expectedCount || 0;
  const isOwner = Boolean(data?.isOwner);
  const instructors = data?.teachers || [];
  const pending = data?.pending || [];
  const quitRequests = data?.quitRequests || [];
  const classes = data?.classes || [];
  const passLine = stats?.passLine || 60;
  const excellentLine = stats?.excellentLine || 90;

  const students = useMemo(() => {
    return (data?.students || []).map((student, index) => {
      const score = stats?.studentLatest?.[student.openid];
      const numeric = typeof score === 'number' ? score : null;
      return {
        id: student.id || student.openid,
        openid: student.openid,
        name: student.name || '未命名',
        no: student.studentNo || String(index + 1).padStart(2, '0'),
        gender: student.gender || '—',
        score: numeric,
        scoreText: numeric === null ? '—' : String(numeric),
        warn: numeric !== null && numeric < passLine,
        avatarColor: PALETTE[index % PALETTE.length],
      };
    });
  }, [data?.students, passLine, stats?.studentLatest]);

  const filteredStudents = useMemo(() => {
    let list = students;
    if (filter === 'warn') list = list.filter((student) => student.warn);
    if (filter === 'excellent') list = list.filter((student) => student.score !== null && student.score >= excellentLine);
    const word = keyword.trim();
    if (word) list = list.filter((student) => student.name.includes(word) || student.no.includes(word));
    return list;
  }, [excellentLine, filter, keyword, students]);

  const copyCode = async (code?: string) => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    showToast('邀请码已复制');
  };

  const copyRoster = async () => {
    if (!students.length) return showToast('班里还没有学生');
    const text = students.map((student) => `${student.no}\t${student.name}`).join('\n');
    await Clipboard.setStringAsync(text);
    showToast('名单已复制，可直接粘贴到表格');
  };

  const invite = () => {
    const code = data?.class?.inviteCode;
    if (!code) {
      Alert.alert('还没有班级', '先创建或加入一个班级，生成邀请码后才能邀请学生。', [
        { text: '取消', style: 'cancel' },
        { text: '去创建', onPress: () => navigation.navigate('CreateClass') },
      ]);
      return;
    }
    Alert.alert('班级邀请码', `${code}\n让学生注册或加入班级时填写。`, [
      { text: '关闭', style: 'cancel' },
      { text: '复制', onPress: () => copyCode(code) },
    ]);
  };

  const manageTeacher = async (action: string, openid: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const result = await invoke<ApiResult>('manageTeachers', { action, openid });
      if (!result.ok) return showToast(result.msg || '操作失败');
      showToast(result.msg || '已处理');
      await load();
    } catch (error) {
      showToast(errorMessage(error, '操作失败'));
    } finally {
      busyRef.current = false;
    }
  };

  const manageQuit = async (action: string, openid: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const result = await invoke<ApiResult>('quitClass', { action, openid });
      if (!result.ok) return showToast(result.msg || '操作失败');
      showToast(result.msg || '已处理');
      await load();
    } catch (error) {
      showToast(errorMessage(error, '操作失败'));
    } finally {
      busyRef.current = false;
    }
  };

  const openTeacherActions = (openid: string, name: string) => {
    setSheet({
      title: name,
      items: ['转让班主任', '移出教师团队'],
      onPick: (index) => {
        if (index === 0) {
          Alert.alert('转让班主任', `将「${name}」设为班主任？你会降为普通老师，之后不能再审核或移除教师。`, [
            { text: '取消', style: 'cancel' },
            { text: '确认转让', onPress: () => manageTeacher('transfer', openid) },
          ]);
        } else {
          Alert.alert('移出教师', `将「${name}」移出本班？对方会立即看不到本班的学生、成绩和作业。`, [
            { text: '取消', style: 'cancel' },
            { text: '移出', style: 'destructive', onPress: () => manageTeacher('remove', openid) },
          ]);
        }
      },
    });
  };

  const writeReview = (openid: string, name: string) => {
    setSheet({
      title: `给 ${name} 写点评`,
      items: [...REVIEW_TYPES],
      onPick: (index) => {
        const type = REVIEW_TYPES[index];
        if (!type) return;
        setPrompt({
          title: `给 ${name} 写点评（${type}）`,
          placeholder: '写点鼓励或建议…',
          multiline: true,
          maxLength: 500,
          onSubmit: async (content) => {
            if (!content.trim()) return '点评内容不能为空';
            const result = await invoke<ApiResult>('addReview', { studentOpenid: openid, type, content: content.trim() });
            if (!result.ok) return result.msg || '发送失败';
            showToast('已发送点评');
            return null;
          },
        });
      },
    });
  };

  const openStudentActions = (openid: string, name: string) => {
    if (!isOwner) return;
    suppressPressRef.current = Date.now();
    setSheet({
      title: name,
      items: ['写点评', '移出班级'],
      onPick: (index) => {
        if (index === 0) {
          writeReview(openid, name);
        } else {
          Alert.alert('移出班级', `把「${name}」移出本班？对方之后看不到本班的作业、成绩和点评，可以凭邀请码重新加入。`, [
            { text: '取消', style: 'cancel' },
            { text: '移出', style: 'destructive', onPress: () => manageQuit('kick', openid) },
          ]);
        }
      },
    });
  };

  const switchClass = () => {
    const options = classes.filter((item) => !item.active);
    if (!options.length) return showToast('还没有其他班级');
    setSheet({
      title: '切换当前班级',
      items: options.map((item) => `${item.name}${item.isOwner ? '（班主任）' : ''}`),
      onPick: async (index) => {
        const target = options[index];
        if (!target) return;
        try {
          const result = await invoke<ApiResult>('switchClass', { classId: target.id });
          if (!result.ok) return showToast(result.msg || '切换失败');
          await auth.refresh();
          showToast(`已切换到 ${target.name}`);
          load();
        } catch (error) {
          showToast(errorMessage(error, '切换失败'));
        }
      },
    });
  };

  return (
    <>
      <HeroPage
        title="班级管理"
        subtitle={`共 ${students.length} 名学生${expectedCount ? ` · 预计 ${expectedCount} 人` : ''} · ${className}${isOwner ? ' · 班主任' : ''}`}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        bottomNav={
          <>
            <Pressable onPress={invite} style={[styles.fab, { bottom: insets.bottom + 86, backgroundColor: colors.primaryDeep }]}>
              <Text style={styles.fabText}>🔗</Text>
            </Pressable>
            <BottomNav role="teacher" active={1} />
          </>
        }
        right={
          <>
            {classes.length > 1 ? <HeroPill label="切换" onPress={switchClass} /> : null}
            <HeroPill label="＋ 创建班级" onPress={() => navigation.navigate('CreateClass')} />
          </>
        }
        heroChildren={
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              value={keyword}
              onChangeText={setKeyword}
              placeholder="搜索学生姓名或学号"
              placeholderTextColor="#9AA0B3"
              style={styles.searchInput}
              returnKeyType="search"
            />
          </View>
        }
      >
        {instructors.length ? (
          <Card raised>
            <SectionTitle
              title="教师团队"
              right={<Text style={[styles.muted, { color: colors.textSub }]}>{instructors.length} 人{isOwner ? ' · 你可管理' : ''}</Text>}
            />
            {instructors.map((item, index) => {
              const canManage = isOwner && !item.isOwner && !item.isMe;
              return (
                <Pressable
                  key={item.openid}
                  onPress={() => canManage && openTeacherActions(item.openid, item.name)}
                  style={[styles.personRow, { borderBottomColor: colors.line }]}
                >
                  <Avatar name={item.name} size={38} color={index === 0 ? '#FF9F1A' : colors.primary} />
                  <View style={styles.personMain}>
                    <Text style={[styles.personName, { color: colors.text }]}>{item.name}{item.isMe ? '（我）' : ''}</Text>
                    <Text style={[styles.muted, { color: colors.textSub }]}>{item.isOwner ? '班主任' : item.subject || '任课老师'}</Text>
                  </View>
                  <Text style={[styles.actionText, { color: item.isOwner ? colors.textSub : colors.primaryDeep }]}>
                    {item.isOwner ? '管理员' : canManage ? '管理 ›' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        {isOwner && pending.length ? (
          <Card raised={!instructors.length}>
            <SectionTitle title={`待审核申请（${pending.length}）`} />
            {pending.map((item) => (
              <View key={item.openid} style={[styles.personRow, { borderBottomColor: colors.line }]}>
                <View style={styles.personMain}>
                  <Text style={[styles.personName, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.muted, { color: colors.textSub }]}>{item.subject || '老师'} · {fmtTime(item.ts)}</Text>
                </View>
                <SmallButton
                  label="同意"
                  onPress={() =>
                    Alert.alert('同意加入', `同意「${item.name}」加入本班？同意后对方可以查看本班学生、录成绩、布置作业。`, [
                      { text: '取消', style: 'cancel' },
                      { text: '同意', onPress: () => manageTeacher('approve', item.openid) },
                    ])
                  }
                />
                <SmallButton
                  label="拒绝"
                  tone="danger"
                  style={{ marginLeft: 7 }}
                  onPress={() =>
                    Alert.alert('拒绝申请', `拒绝「${item.name}」的加入申请？对方可以重新申请。`, [
                      { text: '取消', style: 'cancel' },
                      { text: '拒绝', style: 'destructive', onPress: () => manageTeacher('reject', item.openid) },
                    ])
                  }
                />
              </View>
            ))}
          </Card>
        ) : null}

        {isOwner && quitRequests.length ? (
          <Card raised={!instructors.length && !pending.length}>
            <SectionTitle title={`退班申请（${quitRequests.length}）`} />
            {quitRequests.map((item) => (
              <View key={item.openid} style={[styles.personRow, { borderBottomColor: colors.line }]}>
                <View style={styles.personMain}>
                  <Text style={[styles.personName, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.muted, { color: colors.textSub }]}>学号 {item.no || '—'} · {fmtTime(item.ts)}</Text>
                </View>
                <SmallButton
                  label="同意"
                  onPress={() =>
                    Alert.alert('同意退班', `同意「${item.name}」退出本班？同意后对方立刻看不到本班的作业、成绩和点评。`, [
                      { text: '取消', style: 'cancel' },
                      { text: '同意', onPress: () => manageQuit('approveQuit', item.openid) },
                    ])
                  }
                />
                <SmallButton
                  label="拒绝"
                  tone="danger"
                  style={{ marginLeft: 7 }}
                  onPress={() =>
                    Alert.alert('拒绝退班', `拒绝「${item.name}」的退班申请？对方会继续留在本班。`, [
                      { text: '取消', style: 'cancel' },
                      { text: '拒绝', style: 'destructive', onPress: () => manageQuit('rejectQuit', item.openid) },
                    ])
                  }
                />
              </View>
            ))}
          </Card>
        ) : null}

        <View style={[styles.filterRow, !instructors.length && !pending.length && !quitRequests.length ? styles.filterRaised : null]}>
          <Chip label="全部" active={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={`优秀 ≥${excellentLine}`} active={filter === 'excellent'} onPress={() => setFilter('excellent')} />
          <Chip label={`低于 ${passLine}`} active={filter === 'warn'} onPress={() => setFilter('warn')} />
          <Pressable onPress={copyRoster} style={[styles.copyButton, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Text style={[styles.copyButtonText, { color: colors.primaryDeep }]}>📤 复制名单</Text>
          </Pressable>
        </View>

        {filteredStudents.map((student) => (
          <Pressable
            key={student.id}
            onPress={() => {
              if (Date.now() - suppressPressRef.current < 700) return;
              navigation.navigate('TeacherStudentProfile', { openid: student.openid, name: student.name });
            }}
            onLongPress={() => openStudentActions(student.openid, student.name)}
            delayLongPress={450}
          >
            <Card style={styles.studentCard}>
              <View style={styles.studentRow}>
                <Avatar name={student.name} color={student.avatarColor} size={44} />
                <View style={styles.personMain}>
                  <View style={styles.studentNameRow}>
                    <Text style={[styles.personName, { color: colors.text }]}>{student.name}</Text>
                  </View>
                  <Text style={[styles.muted, { color: colors.textSub }]}>学号 {student.no} · {student.gender}</Text>
                </View>
                <View style={styles.scoreWrap}>
                  <Text style={[styles.scoreNum, { color: student.warn ? colors.danger : colors.text }]}>{student.scoreText}</Text>
                  <Text style={[styles.scoreLabel, { color: colors.textSub }]}>最新均分</Text>
                </View>
              </View>
            </Card>
          </Pressable>
        ))}
        {!loading && !filteredStudents.length ? (
          <Card>
            <EmptyState icon="👥" title={students.length ? '暂无符合条件的学生' : '班里还没有学生'} description={students.length ? '试试调整搜索词或筛选条件' : '点击右下角邀请按钮，把邀请码发给学生吧'} />
          </Card>
        ) : null}
        <Text style={[styles.footHint, { color: colors.textSub }]}>
          {students.length ? `${isOwner ? '点学生查看档案，长按可写点评或移出班级。' : '点学生查看完整档案。'}` : ''}
        </Text>
      </HeroPage>

      <ActionSheetModal
        visible={Boolean(sheet)}
        title={sheet?.title}
        items={sheet?.items || []}
        onClose={() => setSheet(null)}
        onPick={(index) => sheet?.onPick(index)}
      />
      <TextPromptModal
        visible={Boolean(prompt)}
        title={prompt?.title || ''}
        description={prompt?.description}
        placeholder={prompt?.placeholder}
        initialValue={prompt?.initialValue}
        multiline={prompt?.multiline}
        maxLength={prompt?.maxLength}
        confirmText="发送"
        onClose={() => setPrompt(null)}
        onSubmit={async (value) => (prompt ? prompt.onSubmit(value) : undefined)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    marginTop: 16,
    height: 44,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  searchIcon: { fontSize: 15, marginRight: 7 },
  searchInput: { flex: 1, color: '#1F2430', fontSize: 14, paddingVertical: 0 },
  muted: { fontSize: 12, lineHeight: 18 },
  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  personMain: { flex: 1, marginLeft: 10 },
  personName: { fontSize: 15, fontWeight: '800' },
  actionText: { fontSize: 12, fontWeight: '700' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingTop: 15, paddingBottom: 3, flexWrap: 'wrap' },
  filterRaised: { paddingTop: 22 },
  copyButton: { marginLeft: 'auto', borderWidth: 1, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 8 },
  copyButtonText: { fontSize: 12, fontWeight: '700' },
  studentCard: { padding: 14, marginTop: 9 },
  studentRow: { flexDirection: 'row', alignItems: 'center' },
  studentNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  scoreWrap: { alignItems: 'flex-end', marginLeft: 8 },
  scoreNum: { fontSize: 20, fontWeight: '900' },
  scoreLabel: { fontSize: 10.5, marginTop: 2 },
  footHint: { textAlign: 'center', fontSize: 11, lineHeight: 17, paddingHorizontal: 24, paddingTop: 10 },
  fab: {
    position: 'absolute',
    right: 18,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3D5AFE',
    shadowOpacity: 0.32,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
    zIndex: 5,
  },
  fabText: { fontSize: 22 },
});

