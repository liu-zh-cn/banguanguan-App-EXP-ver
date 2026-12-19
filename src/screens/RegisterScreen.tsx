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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../api/client';
import { Role } from '../api/types';
import { AppInput, Card, GradientButton, HeroPage, NoticeBox, SegmentControl } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export default function RegisterScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const [role, setRole] = useState<Role>(route.params?.role === 'student' ? 'student' : 'teacher');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('');
  const [studentNo, setStudentNo] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [guardianOk, setGuardianOk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successCode, setSuccessCode] = useState('');
  const [successRole, setSuccessRole] = useState<Role>('teacher');
  const [joinWarning, setJoinWarning] = useState('');

  const enterHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: successRole === 'student' ? 'StudentHomework' : 'TeacherStats' }],
    });
  };

  const submit = async () => {
    if (submitting) return;
    if (!guardianOk) return showToast('请先阅读并勾选同意《用户服务协议》与《隐私政策》');
    if (!name.trim()) return showToast('请填写姓名');
    if (!className.trim()) return showToast('请填写所在班级');
    setSubmitting(true);
    try {
      const result = await auth.register({
        role,
        name: name.trim(),
        className: className.trim(),
        subject: role === 'teacher' ? subject.trim() : '',
        studentNo: role === 'student' ? studentNo.trim() : '',
      });
      if (!result.ok) {
        showToast(result.msg || '注册失败');
        return;
      }
      const finalRole = result.role || role;
      let warning = '';
      if (finalRole === 'student' && inviteCode.trim()) {
        const joined = await invoke('joinClass', { inviteCode: inviteCode.trim() });
        if (!joined.ok) warning = joined.msg || '加入班级失败，可稍后在「我的」中重新加入';
        else await auth.refresh();
      }
      setSuccessRole(finalRole);
      setJoinWarning(warning);
      setSuccessCode(result.recoveryCode || auth.recoveryCode);
    } catch (error) {
      Alert.alert('注册失败', errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    await Clipboard.setStringAsync(successCode);
    showToast('恢复码已复制');
  };

  return (
    <HeroPage title="创建账号" subtitle="无需手机号与密码，注册后生成专属账号恢复码" onBack={() => navigation.goBack()}>
      <Card raised>
        <SegmentControl
          options={[
            { key: 'teacher', label: '👩‍🏫 我是老师' },
            { key: 'student', label: '🎓 我是学生' },
          ]}
          value={role}
          onChange={setRole}
        />
        <AppInput label="姓名" placeholder="真实姓名" value={name} onChangeText={setName} maxLength={50} />
        <AppInput
          label="所在班级"
          placeholder="如：高三(2)班"
          value={className}
          onChangeText={setClassName}
          maxLength={100}
        />
        {role === 'teacher' ? (
          <AppInput label="任教学科" placeholder="如：数学（选填）" value={subject} onChangeText={setSubject} maxLength={100} />
        ) : (
          <>
            <AppInput label="学号" placeholder="如：05（选填）" value={studentNo} onChangeText={setStudentNo} maxLength={100} />
            <AppInput
              label="班级邀请码"
              placeholder="向老师索取，选填"
              value={inviteCode}
              onChangeText={setInviteCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
            />
          </>
        )}

        <View style={styles.note}>
          <NoticeBox>🔒 账号与数据由你所配置的班管管 API 服务保存，注册后会生成账号恢复码，请妥善保管。</NoticeBox>
        </View>

        <Pressable onPress={() => setGuardianOk((value) => !value)} style={styles.agreeRow}>
          <View
            style={[
              styles.checkbox,
              { borderColor: guardianOk ? colors.primary : colors.line2, backgroundColor: guardianOk ? colors.primary : 'transparent' },
            ]}
          >
            <Text style={styles.checkMark}>{guardianOk ? '✓' : ''}</Text>
          </View>
          <View style={styles.agreeTextWrap}>
            <Text style={[styles.agreeText, { color: colors.text2 }]}>
              我已阅读并同意
              <Text style={{ color: colors.primaryDeep }} onPress={() => navigation.navigate('Privacy', { tab: 'agreement' })}>
                《用户服务协议》
              </Text>
              与
              <Text style={{ color: colors.primaryDeep }} onPress={() => navigation.navigate('Privacy', { tab: 'privacy' })}>
                《隐私政策》
              </Text>
              ；如为未成年人，已取得监护人同意。
            </Text>
          </View>
        </Pressable>

        <GradientButton label="完成注册" onPress={submit} loading={submitting} style={{ marginTop: 6 }} />
        <Pressable onPress={() => navigation.navigate('Login')} style={styles.loginLinkWrap}>
          <Text style={[styles.loginLink, { color: colors.textSub }]}>
            已有账号？<Text style={{ color: colors.primaryDeep, fontWeight: '700' }}>去登录 ›</Text>
          </Text>
        </Pressable>
      </Card>

      <Modal visible={Boolean(successCode)} transparent animationType="fade" onRequestClose={() => undefined}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.successCard, { backgroundColor: colors.card }]}>
            <Text style={styles.successIcon}>🎉</Text>
            <Text style={[styles.successTitle, { color: colors.text }]}>注册成功</Text>
            <Text style={[styles.successDesc, { color: colors.textSub }]}>
              这是你的账号恢复码。换设备登录或重新进入账号时需要用到，请立即保存。
            </Text>
            <Pressable onPress={copyCode} style={[styles.codeBox, { backgroundColor: colors.fill, borderColor: colors.line }]}>
              <Text selectable style={[styles.codeText, { color: colors.primaryDeep }]}>{successCode}</Text>
              <Text style={[styles.copyText, { color: colors.textSub }]}>点击复制</Text>
            </Pressable>
            {joinWarning ? <NoticeBox tone="orange">{joinWarning}</NoticeBox> : null}
            <GradientButton label="我已保存，进入班管管" onPress={enterHome} style={{ marginTop: 16 }} />
          </View>
        </View>
      </Modal>
    </HeroPage>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: 16 },
  agreeRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkMark: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  agreeTextWrap: { flex: 1, marginLeft: 9 },
  agreeText: { fontSize: 12, lineHeight: 19 },
  loginLinkWrap: { alignItems: 'center', marginTop: 16 },
  loginLink: { fontSize: 13 },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 22 },
  successCard: { borderRadius: 24, padding: 20 },
  successIcon: { fontSize: 38, textAlign: 'center' },
  successTitle: { fontSize: 20, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  successDesc: { fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  codeBox: { borderWidth: 1, borderRadius: 16, paddingVertical: 15, paddingHorizontal: 14, marginTop: 16, alignItems: 'center' },
  codeText: { fontSize: 23, fontWeight: '900', letterSpacing: 2 },
  copyText: { fontSize: 11, marginTop: 5 },
});

