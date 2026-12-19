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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../api/client';
import { ApiResult, Role } from '../api/types';
import { AppInput, Avatar, Card, GradientButton, SegmentControl, StackPage } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

export default function EditProfileScreen({ navigation, route }: Props) {
  const auth = useAuth();
  const user = auth.user;
  const { colors } = useTheme();
  const { showToast } = useToast();
  const role: Role = user?.role || route.params?.role || 'teacher';
  const [name, setName] = useState(user?.name || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [title, setTitle] = useState(user?.title || '');
  const [subject, setSubject] = useState(user?.subject || '');
  const [studentNo, setStudentNo] = useState(user?.studentNo || '');
  const [className, setClassName] = useState(user?.className || '');
  const [signature, setSignature] = useState(user?.signature || '');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const allowLeave = useUnsavedChangesGuard(navigation, dirty, '资料还没保存，确定离开吗？');

  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setDirty(true);
  };

  const save = async () => {
    if (saving) return;
    if (!name.trim()) return showToast('请填写姓名');
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        gender,
        title: role === 'teacher' ? title : '',
        subject: role === 'teacher' ? subject : '',
        studentNo: role === 'student' ? studentNo : '',
        signature,
        className: role === 'teacher' ? className : user?.className || '',
      };
      const result = await invoke<ApiResult>('updateProfile', payload);
      if (!result.ok) return showToast(result.msg || '保存失败');
      await auth.refresh();
      setDirty(false);
      allowLeave();
      showToast('已保存');
      navigation.goBack();
    } catch (error) {
      Alert.alert('保存失败', errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <StackPage
      title="编辑资料"
      onBack={() => navigation.goBack()}
      footer={<GradientButton label="保存" onPress={save} loading={saving} />}
    >
      <View style={styles.avatarRow}>
        <Avatar name={name || '?'} size={66} color={colors.primary} />
        <Text style={[styles.avatarTip, { color: colors.textSub }]}>修改后点击底部「保存」</Text>
      </View>
      <Card>
        <AppInput label="姓名" value={name} onChangeText={edit(setName)} placeholder="请输入姓名" maxLength={50} />
        <Text style={[styles.label, { color: colors.text2 }]}>性别</Text>
        <SegmentControl
          options={[
            { key: '', label: '未设置' },
            { key: '男', label: '男' },
            { key: '女', label: '女' },
          ]}
          value={gender}
          onChange={(value) => {
            setGender(value);
            setDirty(true);
          }}
        />
        {role === 'teacher' ? (
          <>
            <AppInput label="职称" placeholder="如：班主任 / 教研组长" value={title} onChangeText={edit(setTitle)} maxLength={100} />
            <AppInput label="任教学科" placeholder="如：数学" value={subject} onChangeText={edit(setSubject)} maxLength={100} />
            <AppInput label="所在班级" placeholder="如：高三(2)班" value={className} onChangeText={edit(setClassName)} maxLength={100} />
          </>
        ) : (
          <>
            <AppInput label="学号" placeholder="请输入学号" value={studentNo} onChangeText={edit(setStudentNo)} maxLength={100} />
            <Text style={[styles.label, { color: colors.text2 }]}>所在班级</Text>
            <Pressable style={[styles.readonly, { backgroundColor: colors.inputBg, borderColor: colors.line }]} onPress={() => showToast('学生班级由邀请码决定，不能在这里修改')}>
              <Text style={{ color: colors.text2 }}>{className || '未加入班级'}</Text>
            </Pressable>
          </>
        )}
        <AppInput
          label="个性签名"
          placeholder="写点什么吧～"
          value={signature}
          onChangeText={edit(setSignature)}
          multiline
          maxLength={200}
        />
      </Card>
    </StackPage>
  );
}

const styles = StyleSheet.create({
  avatarRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 8 },
  avatarTip: { fontSize: 13, marginLeft: 14 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 7 },
  readonly: { height: 46, borderRadius: 14, borderWidth: 1, justifyContent: 'center', paddingHorizontal: 13, marginBottom: 14 },
});

