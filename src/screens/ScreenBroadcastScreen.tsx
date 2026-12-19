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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { invoke } from '../api/client';
import { BroadcastResult } from '../api/types';
import { GradientButton } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'ScreenBroadcast'>;

const POLL_MS = 5000;
const POLL_MAX_MS = 30000;
const STORAGE_KEYS = ['screen_classId', 'screen_className', 'screen_code'] as const;

export default function ScreenBroadcastScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [bound, setBound] = useState(false);
  const [className, setClassName] = useState('');
  const [inviteState, setInviteState] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('请绑定班级');
  const [connected, setConnected] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [binding, setBinding] = useState(false);

  const inviteRef = useRef('');
  const classNameRef = useRef('');
  const activeRef = useRef(false);
  const pollingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delayRef = useRef(POLL_MS);
  const lastTsRef = useRef(0);
  const speakReadyRef = useRef(false);
  const runIdRef = useRef(0);

  useEffect(() => {
    AsyncStorage.multiGet([...STORAGE_KEYS])
      .then((entries) => {
        const values = Object.fromEntries(entries);
        const classId = values.screen_classId || '';
        const savedName = values.screen_className || '';
        const code = values.screen_code || '';
        if (classId && code) {
          inviteRef.current = code;
          classNameRef.current = savedName;
          setClassName(savedName);
          setInviteState(code);
          setBound(true);
          setStatus('正在连接…');
        } else if (classId) {
          setStatus('请重新输入邀请码完成绑定');
        }
      })
      .catch(() => setStatus('请绑定班级'));
  }, []);

  const stopPolling = useCallback(() => {
    runIdRef.current += 1;
    activeRef.current = false;
    pollingRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const speak = useCallback((content: string) => {
    if (!content) return;
    Speech.stop();
    setSpeaking(true);
    Speech.speak(content, {
      language: 'zh-CN',
      rate: 0.95,
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }, []);

  const scheduleNext = useCallback((delay: number) => {
    if (!activeRef.current) return;
    delayRef.current = delay;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      pollRef.current();
    }, delay);
  }, []);

  const poll = useCallback(async (runId: number = runIdRef.current) => {
    if (!activeRef.current || pollingRef.current || runId !== runIdRef.current) return;
    pollingRef.current = true;
    try {
      const result = await invoke<BroadcastResult>('getBroadcast', { inviteCode: inviteRef.current });
      if (!activeRef.current || runId !== runIdRef.current) return;
      if (!result.ok) {
        const fatal = result.code === 'INVALID_INVITE' || result.code === 'MISSING_INVITE_CODE';
        if (fatal) {
          stopPolling();
          await AsyncStorage.multiRemove([...STORAGE_KEYS]).catch(() => undefined);
          inviteRef.current = '';
          classNameRef.current = '';
          setBound(false);
          setInviteState('');
          setConnected(false);
          setText('');
          setClassName('');
          setStatus('邀请码已失效，请重新绑定班级');
          return;
        }
        setConnected(false);
        setStatus(result.msg || '获取广播失败');
        scheduleNext(Math.min(delayRef.current * 2, POLL_MAX_MS));
        return;
      }
      if (result.className && result.className !== classNameRef.current) {
        classNameRef.current = result.className;
        setClassName(result.className);
        AsyncStorage.setItem('screen_className', result.className).catch(() => undefined);
      }
      setConnected(true);
      setStatus(`已连接 · ${result.className || classNameRef.current || ''}`);
      const broadcast = result.broadcast;
      if (!speakReadyRef.current) {
        speakReadyRef.current = true;
        lastTsRef.current = broadcast?.ts || 0;
        if (broadcast) setText(broadcast.text || '');
        scheduleNext(POLL_MS);
        return;
      }
      if (broadcast && broadcast.ts && broadcast.ts !== lastTsRef.current) {
        lastTsRef.current = broadcast.ts;
        setText(broadcast.text || '');
        speak(broadcast.text || '');
        scheduleNext(POLL_MS);
        return;
      }
      scheduleNext(Math.min(delayRef.current * 2, POLL_MAX_MS));
    } catch (error) {
      if (!activeRef.current || runId !== runIdRef.current) return;
      setConnected(false);
      setStatus('网络异常，重试中…');
      scheduleNext(Math.min(delayRef.current * 2, POLL_MAX_MS));
    } finally {
      if (runId === runIdRef.current) pollingRef.current = false;
    }
  }, [scheduleNext, speak, stopPolling]);

  const pollRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    pollRef.current = () => {
      void poll(runIdRef.current);
    };
  }, [poll]);

  const startPolling = useCallback(() => {
    if (activeRef.current || !inviteRef.current) return;
    const runId = ++runIdRef.current;
    activeRef.current = true;
    pollingRef.current = false;
    delayRef.current = POLL_MS;
    setStatus('正在连接…');
    setConnected(false);
    void poll(runId);
  }, [poll]);

  useFocusEffect(
    useCallback(() => {
      if (bound && inviteState) startPolling();
      return () => {
        stopPolling();
        Speech.stop();
      };
    }, [bound, inviteState, startPolling, stopPolling])
  );

  const bind = async () => {
    if (binding) return;
    const code = codeInput.trim().toUpperCase();
    if (!code) return showToast('请输入邀请码');
    setBinding(true);
    try {
      const result = await invoke<{ ok: boolean; msg?: string; classId: string; className: string }>('getClassByCode', {
        inviteCode: code,
      });
      if (!result.ok) return showToast(result.msg || '绑定失败');
      Speech.stop();
      stopPolling();
      inviteRef.current = code;
      classNameRef.current = result.className || '';
      speakReadyRef.current = false;
      lastTsRef.current = 0;
      await AsyncStorage.multiSet([
        ['screen_classId', result.classId],
        ['screen_className', result.className || ''],
        ['screen_code', code],
      ]);
      setClassName(result.className || '');
      setInviteState(code);
      setBound(true);
      setText('');
      setCodeInput('');
      setSpeaking(false);
      setStatus('正在连接…');
    } catch (error) {
      Alert.alert('绑定失败', errorMessage(error));
    } finally {
      setBinding(false);
    }
  };

  const unbind = () => {
    Alert.alert('切换班级', '解除当前班级绑定？', [
      { text: '取消', style: 'cancel' },
      {
        text: '解除绑定',
        style: 'destructive',
        onPress: async () => {
          stopPolling();
          Speech.stop();
          await AsyncStorage.multiRemove([...STORAGE_KEYS]).catch(() => undefined);
          inviteRef.current = '';
          classNameRef.current = '';
          speakReadyRef.current = false;
          lastTsRef.current = 0;
          setBound(false);
          setInviteState('');
          setClassName('');
          setText('');
          setConnected(false);
          setSpeaking(false);
          setStatus('请绑定班级');
        },
      },
    ]);
  };

  return (
    <LinearGradient colors={['#0B1022', '#1E2862', '#44308A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.container}>
      <StatusBar style="light" />
      <View style={[styles.safe, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.topRow}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton} hitSlop={10}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <Text style={styles.brand} numberOfLines={1}>📢 {bound ? className || '校园广播' : '校园大屏'}</Text>
          {bound ? (
            <View style={styles.topRight}>
              <View style={[styles.statusDot, { backgroundColor: connected ? '#35D6AE' : '#FFB020' }]} />
              <Pressable onPress={unbind} hitSlop={8}>
                <Text style={styles.switchText}>切换班级</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.serverHint}>5–30 秒刷新</Text>
          )}
        </View>

        {!bound ? (
          <View style={styles.bindBox}>
            <Text style={styles.bindLogo}>📢</Text>
            <Text style={styles.bindTitle}>班管管 · 校园大屏</Text>
            <Text style={styles.bindTip}>输入班级邀请码，本大屏只播报该班级的消息</Text>
            <TextInput
              value={codeInput}
              onChangeText={setCodeInput}
              placeholder="请输入班级邀请码"
              placeholderTextColor="rgba(255,255,255,0.45)"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              style={styles.bindInput}
              onSubmitEditing={bind}
            />
            <GradientButton label="绑定班级" onPress={bind} loading={binding} style={{ width: '100%', marginTop: 14 }} />
            {status ? <Text style={styles.statusText}>{status}</Text> : null}
            <Text style={styles.demoTip}>演示账号邀请码：DEMO26</Text>
          </View>
        ) : (
          <View style={styles.boundBody}>
            <Text style={styles.statusLine}>{status}</Text>
            <View style={styles.messageWrap}>
              <Text style={[styles.message, !text && styles.placeholder, text.length > 80 && styles.messageLong]}>
                {text || '等待老师发送广播…'}
              </Text>
              {text ? (
                <View style={styles.wave}>
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <View key={bar} style={[styles.waveBar, { height: 10 + bar * 4, opacity: speaking ? 1 : 0.28 }]} />
                  ))}
                </View>
              ) : null}
            </View>
            {text ? (
              <Pressable onPress={() => speak(text)} style={styles.replayButton}>
                <Text style={styles.replayText}>🔊 重播语音</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 18 },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42 },
  backButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#FFFFFF', fontSize: 30, lineHeight: 32, marginTop: -2 },
  brand: { flex: 1, color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginLeft: 10 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  switchText: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '600' },
  serverHint: { color: 'rgba(255,255,255,0.5)', fontSize: 11 },
  bindBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  bindLogo: { fontSize: 58, marginBottom: 15 },
  bindTitle: { color: '#FFFFFF', fontSize: 25, fontWeight: '900', textAlign: 'center' },
  bindTip: { color: 'rgba(255,255,255,0.68)', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9, marginBottom: 22 },
  bindInput: { width: '100%', height: 52, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.26)', backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center', letterSpacing: 2 },
  statusText: { color: 'rgba(255,255,255,0.72)', fontSize: 13, marginTop: 18, textAlign: 'center' },
  demoTip: { color: 'rgba(255,255,255,0.42)', fontSize: 11, marginTop: 14 },
  boundBody: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statusLine: { color: 'rgba(255,255,255,0.62)', fontSize: 12, marginBottom: 24 },
  messageWrap: { alignItems: 'center', paddingHorizontal: 4, width: '100%' },
  message: { color: '#FFFFFF', fontSize: 34, lineHeight: 50, fontWeight: '900', textAlign: 'center' },
  messageLong: { fontSize: 25, lineHeight: 39 },
  placeholder: { color: 'rgba(255,255,255,0.42)', fontWeight: '600' },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, marginTop: 26 },
  waveBar: { width: 4, borderRadius: 4, backgroundColor: '#8FC8FF' },
  replayButton: { marginTop: 26, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  replayText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

