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
import { ApiResult, MyClassResult } from '../../api/types';
import { AppInput, Card, GradientButton, NoticeBox, SectionTitle, StackPage } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage, timeHM } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherBroadcast'>;

export default function TeacherBroadcastScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [className, setClassName] = useState('');
  const [classId, setClassId] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('办公室');
  const [custom, setCustom] = useState('');
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<{ id: number; text: string; time: string }[]>([]);

  const load = useCallback(async () => {
    try {
      const result = await invoke<MyClassResult>('myClass');
      if (result.ok && result.user) {
        setClassId(result.user.classId || '');
        setClassName(result.class?.name || result.user.className || '');
      }
    } catch (error) {
      showToast(errorMessage(error, '班级信息加载失败'));
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const buildText = () => {
    const customText = custom.trim();
    if (customText) return customText;
    if (!name.trim()) return '';
    return `请 ${name.trim()} 同学立即到 ${location.trim() || '办公室'}。`;
  };

  const send = async () => {
    if (sending) return;
    const text = buildText();
    if (!text) return showToast('请填写姓名或广播内容');
    if (!classId) return Alert.alert('还没有班级', '广播按班级隔离，请先创建或加入班级。');
    setSending(true);
    try {
      const result = await invoke<ApiResult>('sendBroadcast', { text });
      if (!result.ok) return showToast(result.msg || '发送失败');
      setHistory((items) => [{ id: Date.now(), text, time: timeHM() }, ...items].slice(0, 8));
      setName('');
      setCustom('');
      showToast('已发送到大屏');
    } catch (error) {
      showToast(errorMessage(error, '发送失败'));
    } finally {
      setSending(false);
    }
  };

  return (
    <StackPage title="大屏广播" onBack={() => navigation.goBack()}>
      <Card>
        <SectionTitle title="发送到" />
        <Text style={[styles.className, { color: colors.text }]}>{className || '未加入班级'}</Text>
        <Text style={[styles.hint, { color: colors.textSub }]}>大屏绑定同班邀请码后才会收到并自动播报。</Text>
      </Card>

      <Card>
        <SectionTitle title="找人通知" />
        <View style={styles.inlineRow}>
          <Text style={[styles.inlineText, { color: colors.text2 }]}>请</Text>
          <AppInput containerStyle={{ flex: 1, marginBottom: 0 }} placeholder="学生姓名" value={name} onChangeText={setName} maxLength={30} />
          <Text style={[styles.inlineText, { color: colors.text2 }]}>同学立即到</Text>
        </View>
        <AppInput placeholder="地点，如：办公室 / 广播室" value={location} onChangeText={setLocation} maxLength={40} containerStyle={{ marginTop: 12, marginBottom: 0 }} />
      </Card>

      <Card>
        <SectionTitle title="自定义内容（优先）" />
        <AppInput
          placeholder="直接输入要播报的完整文字，例如：请张三来办公室"
          value={custom}
          onChangeText={setCustom}
          multiline
          maxLength={200}
          containerStyle={{ marginBottom: 0 }}
        />
      </Card>

      <View style={styles.actions}>
        <GradientButton label="发送到大屏" icon="📢" onPress={send} loading={sending} />
        <Pressable onPress={() => navigation.navigate('ScreenBroadcast')} style={styles.previewLink}>
          <Text style={[styles.previewText, { color: colors.primaryDeep }]}>🖥 打开大屏预览页</Text>
        </Pressable>
      </View>

      {history.length ? (
        <Card>
          <SectionTitle title="最近发送" />
          {history.map((item) => (
            <View key={item.id} style={[styles.historyItem, { borderBottomColor: colors.line }]}>
              <Text style={[styles.historyTime, { color: colors.textSub }]}>{item.time}</Text>
              <Text style={[styles.historyText, { color: colors.text }]}>{item.text}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <NoticeBox tone="orange">同一老师每分钟最多发送 6 条广播。大屏空闲时会自动降低轮询频率，新消息可能有短暂延迟。</NoticeBox>
      </View>
    </StackPage>
  );
}

const styles = StyleSheet.create({
  className: { fontSize: 18, fontWeight: '800' },
  hint: { fontSize: 12, lineHeight: 18, marginTop: 6 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineText: { fontSize: 14 },
  actions: { paddingHorizontal: 16, paddingTop: 14, alignItems: 'center' },
  previewLink: { paddingVertical: 12 },
  previewText: { fontSize: 13, fontWeight: '700' },
  historyItem: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  historyTime: { fontSize: 12, width: 48, marginTop: 1 },
  historyText: { fontSize: 13, lineHeight: 20, flex: 1 },
});

