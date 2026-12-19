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
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../api/client';
import { ApiResult, MyClassResult } from '../api/types';
import { AppInput, Card, Chip, GradientButton, NoticeBox, SectionTitle, SmallButton, StackPage } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { GRADES } from '../utils/constants';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateClass'>;

interface CreatedClassResult extends ApiResult {
  classId: string;
  inviteCode: string;
  name: string;
  classCount: number;
}

export default function CreateClassScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [grade, setGrade] = useState('高一');
  const [serial, setSerial] = useState('');
  const [teacherName, setTeacherName] = useState(auth.user?.name || '');
  const [count, setCount] = useState('');
  const [motto, setMotto] = useState('');
  const [applyCode, setApplyCode] = useState('');
  const [data, setData] = useState<MyClassResult | null>(null);
  const [creating, setCreating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(navigation, dirty, '班级还没创建，确定离开吗？');

  const load = useCallback(async () => {
    try {
      const result = await invoke<MyClassResult>('myClass');
      if (result.ok) setData(result);
    } catch (error) {
      showToast(errorMessage(error, '班级信息加载失败'));
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const copyCode = async (code?: string) => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    showToast('邀请码已复制');
  };

  const create = async () => {
    if (creating) return;
    if (!serial.trim()) return showToast('请填写班级序号');
    if (!teacherName.trim()) return showToast('请填写班主任姓名');
    const fullName = `${grade}(${serial.trim()})班`;
    setCreating(true);
    try {
      const result = await invoke<CreatedClassResult>('createClass', {
        name: fullName,
        grade,
        motto: motto.trim(),
        studentCount: count,
      });
      if (!result.ok) return showToast(result.msg || '创建失败');
      setDirty(false);
      setSerial('');
      setCount('');
      setMotto('');
      await auth.refresh();
      await load();
      Alert.alert(`${fullName} 创建成功`, `班级邀请码：${result.inviteCode}\n让学生注册或加入班级时填写。`, [
        { text: '知道了', style: 'cancel' },
        { text: '复制邀请码', onPress: () => copyCode(result.inviteCode) },
      ]);
    } catch (error) {
      showToast(errorMessage(error, '创建失败'));
    } finally {
      setCreating(false);
    }
  };

  const switchClass = async (classId: string, active?: boolean) => {
    if (active || switching) return;
    setSwitching(true);
    try {
      const result = await invoke<ApiResult>('switchClass', { classId });
      if (!result.ok) return showToast(result.msg || '切换失败');
      await auth.refresh();
      await load();
      showToast('已切换当前班级');
    } catch (error) {
      showToast(errorMessage(error, '切换失败'));
    } finally {
      setSwitching(false);
    }
  };

  const applyJoin = async () => {
    if (applying) return;
    if (!applyCode.trim()) return showToast('请输入邀请码');
    setApplying(true);
    try {
      const result = await invoke<ApiResult & { className: string }>('applyJoinClass', { inviteCode: applyCode.trim() });
      if (!result.ok) return showToast(result.msg || '申请失败');
      setApplyCode('');
      await load();
      Alert.alert('申请已提交', `已提交加入「${result.className}」的申请，班主任同意后即可查看班级数据。`);
    } catch (error) {
      showToast(errorMessage(error, '申请失败'));
    } finally {
      setApplying(false);
    }
  };

  const currentClass = data?.class || null;
  const ownerName = data?.teachers?.find((item) => item.isOwner)?.name || auth.user?.name || '';

  return (
    <StackPage title="创建班级" onBack={() => navigation.goBack()}>
      <Card>
        <SectionTitle title="班级信息" />
        <Text style={[styles.label, { color: colors.text2 }]}>所属年级</Text>
        <View style={styles.gradeWrap}>
          {GRADES.map((item) => (
            <Chip
              key={item}
              label={item}
              active={grade === item}
              onPress={() => {
                setGrade(item);
                setDirty(true);
              }}
            />
          ))}
        </View>
        <AppInput
          label="班级序号"
          placeholder={`如 2 → 生成 ${grade}(2)班`}
          value={serial}
          onChangeText={(value) => {
            setSerial(value);
            setDirty(true);
          }}
          maxLength={20}
        />
        <AppInput
          label="班主任"
          placeholder="班主任姓名"
          value={teacherName}
          onChangeText={(value) => {
            setTeacherName(value);
            setDirty(true);
          }}
          maxLength={50}
        />
        <AppInput
          label="预计学生人数"
          placeholder="选填"
          value={count}
          onChangeText={(value) => {
            setCount(value.replace(/[^0-9]/g, ''));
            setDirty(true);
          }}
          keyboardType="number-pad"
          maxLength={4}
        />
        <AppInput
          label="班级宣言"
          placeholder="写一句班级口号吧～"
          value={motto}
          onChangeText={(value) => {
            setMotto(value);
            setDirty(true);
          }}
          multiline
          maxLength={100}
        />
        <GradientButton label="创建班级" onPress={create} loading={creating} />
      </Card>

      {data?.classes?.length ? (
        <Card>
          <SectionTitle title="我的班级" right={<Text style={[styles.muted, { color: colors.textSub }]}>点击切换</Text>} />
          {data.classes.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => switchClass(item.id, item.active)}
              style={[styles.rowItem, { borderBottomColor: colors.line }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.muted, { color: colors.textSub }]}>{item.isOwner ? '班主任' : '任课老师'}</Text>
              </View>
              <Text style={[styles.actionText, { color: item.active ? colors.textSub : colors.primaryDeep }]}>
                {item.active ? '当前' : '切换'}
              </Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {currentClass ? (
        <Card>
          <SectionTitle title="当前班级" />
          <View style={styles.currentClassBox}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>{currentClass.name}</Text>
              <Text style={[styles.muted, { color: colors.textSub }]}>
                班主任 {ownerName || '—'} · 邀请码 {currentClass.inviteCode || '—'}
                {currentClass.expectedCount ? ` · 预计 ${currentClass.expectedCount} 人` : ''}
              </Text>
            </View>
            {currentClass.inviteCode ? (
              <SmallButton label="复制" tone="ghost" onPress={() => copyCode(currentClass.inviteCode)} />
            ) : null}
          </View>
        </Card>
      ) : null}

      <Card>
        <SectionTitle title="加入别人的班级" />
        <AppInput
          label="邀请码"
          placeholder="6 位邀请码"
          value={applyCode}
          onChangeText={setApplyCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
        />
        <GradientButton label="申请加入" onPress={applyJoin} loading={applying} />
        <View style={{ marginTop: 12 }}>
          <NoticeBox>需要对方班主任同意。同意前你看不到该班的学生、成绩和作业。</NoticeBox>
        </View>
        {data?.pendingApply ? (
          <View style={{ marginTop: 9 }}>
            <NoticeBox tone="orange">已申请「{data.pendingApply.className}」，等待班主任审核。</NoticeBox>
          </View>
        ) : null}
      </Card>
    </StackPage>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  gradeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  rowItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  muted: { fontSize: 12, lineHeight: 18, marginTop: 3 },
  actionText: { fontSize: 13, fontWeight: '700', marginLeft: 10 },
  currentClassBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

