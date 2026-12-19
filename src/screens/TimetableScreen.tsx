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
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { invoke } from '../api/client';
import { ApiResult, MyClassResult } from '../api/types';
import { TextPromptModal } from '../components/Dialogs';
import { Card, StackPage } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';
import { DAYS, PERIODS } from '../utils/constants';
import { errorMessage } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Timetable'>;
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function emptyGrid(): string[][] {
  return Array.from({ length: DAYS.length }, () => Array.from({ length: PERIODS }, () => ''));
}

function normalizeGrid(raw: unknown): string[][] {
  const grid = emptyGrid();
  if (!Array.isArray(raw)) return grid;
  for (let day = 0; day < DAYS.length; day++) {
    const row = Array.isArray(raw[day]) ? raw[day] : [];
    for (let period = 0; period < PERIODS; period++) {
      grid[day][period] = typeof row[period] === 'string' ? row[period] : '';
    }
  }
  return grid;
}

export default function TimetableScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [grid, setGrid] = useState<string[][]>(emptyGrid);
  const [className, setClassName] = useState('');
  const [isTeacher, setIsTeacher] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [promptCell, setPromptCell] = useState<{ day: number; period: number; initial: string } | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef<string[][] | null>(null);
  const suppressPressRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const result = await invoke<MyClassResult>('myClass');
      if (!result.ok) return showToast(result.msg || '课程表加载失败');
      setClassName(result.class?.name || '未设置班级');
      setIsTeacher(result.user?.role === 'teacher');
      setGrid(normalizeGrid(result.class?.timetable));
      setSaveState('idle');
    } catch (error) {
      showToast(errorMessage(error, '课程表加载失败'));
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

  const saveGrid = useCallback(
    async function save(next: string[][]) {
      if (savingRef.current) {
        pendingRef.current = next;
        return;
      }
      savingRef.current = true;
      setSaveState('saving');
      try {
        const result = await invoke<ApiResult>('saveTimetable', { grid: next });
        if (!result.ok) {
          setSaveState('error');
          savingRef.current = false;
          pendingRef.current = null;
          showToast(result.msg || '保存失败');
          return;
        }
        setSaveState('saved');
        savingRef.current = false;
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (pending) void save(pending);
      } catch (error) {
        savingRef.current = false;
        pendingRef.current = null;
        setSaveState('error');
        showToast(errorMessage(error, '保存失败，请检查网络'));
      }
    },
    [showToast]
  );

  const updateCell = (day: number, period: number, rawValue: string) => {
    const value = rawValue.replace(/\s+/g, ' ').trim().slice(0, 10);
    if (grid[day][period] === value) return;
    const next = grid.map((row) => row.slice());
    next[day][period] = value;
    setGrid(next);
    saveGrid(next);
  };

  const onCellPress = (day: number, period: number) => {
    if (Date.now() - suppressPressRef.current < 700) return;
    if (!isTeacher) {
      showToast('课程表由老师维护');
      return;
    }
    setPromptCell({ day, period, initial: grid[day][period] || '' });
  };

  const onCellLongPress = (day: number, period: number) => {
    if (!isTeacher || !grid[day][period]) return;
    suppressPressRef.current = Date.now();
    Alert.alert('清空课程', `清空 ${DAYS[day]} 第 ${period + 1} 节的「${grid[day][period]}」？`, [
      { text: '取消', style: 'cancel' },
      { text: '清空', style: 'destructive', onPress: () => updateCell(day, period, '') },
    ]);
  };

  const filled = useMemo(() => grid.reduce((sum, row) => sum + row.filter(Boolean).length, 0), [grid]);
  const subtitle = loading
    ? '加载中…'
    : isTeacher
      ? `点格子编辑 · 长按清空 · 已有 ${filled} 节课`
      : `课程表由老师维护 · 已有 ${filled} 节课`;
  const saveText = saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存' : saveState === 'error' ? '保存失败，修改任意格子可重试' : '改动会自动保存';

  return (
    <>
      <StackPage
        title="课程表"
        onBack={() => navigation.goBack()}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        <Card>
          <Text style={[styles.className, { color: colors.text }]}>{className || '未设置班级'}</Text>
          <Text style={[styles.subtitle, { color: colors.textSub }]}>{subtitle}</Text>
        </Card>

        <Card style={{ paddingHorizontal: 10 }}>
          <View style={styles.headerRow}>
            <View style={styles.periodCol}>
              <Text style={[styles.headerText, { color: colors.textSub }]}>节次</Text>
            </View>
            {DAYS.map((day) => (
              <View key={day} style={styles.dayHeader}>
                <Text style={[styles.dayHeaderText, { color: colors.text2 }]}>{day}</Text>
              </View>
            ))}
          </View>
          {Array.from({ length: PERIODS }, (_, period) => (
            <View key={period} style={styles.gridRow}>
              <View style={styles.periodCol}>
                <Text style={[styles.periodText, { color: colors.textSub }]}>{period + 1}</Text>
              </View>
              {DAYS.map((dayName, day) => {
                const text = grid[day][period] || '';
                return (
                  <Pressable
                    key={`${dayName}-${period}`}
                    onPress={() => onCellPress(day, period)}
                    onLongPress={() => onCellLongPress(day, period)}
                    delayLongPress={420}
                    style={[
                      styles.cell,
                      {
                        backgroundColor: text ? colors.primaryLight : colors.fill3,
                        borderColor: text ? colors.primary : colors.line,
                      },
                    ]}
                  >
                    <Text style={[styles.cellText, { color: text ? colors.primaryDeep : colors.text3 }]} numberOfLines={2}>
                      {text || (isTeacher ? '＋' : '')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          {isTeacher ? <Text style={[styles.saveText, { color: saveState === 'error' ? colors.danger : colors.textSub }]}>{saveText}</Text> : null}
        </Card>

        <Text style={[styles.note, { color: colors.textSub }]}>
          周一至周五，第 1 节到第 8 节；空格子表示这节课没安排。课程表按班级同步，学生端只读。
        </Text>
      </StackPage>

      <TextPromptModal
        visible={Boolean(promptCell)}
        title={promptCell ? `${DAYS[promptCell.day]} 第 ${promptCell.period + 1} 节` : ''}
        description="最多 10 个字；留空表示这节课没课"
        placeholder="如：语文 / 数学 / 自习"
        initialValue={promptCell?.initial || ''}
        maxLength={10}
        confirmText="保存"
        onClose={() => setPromptCell(null)}
        onSubmit={(value) => {
          if (!promptCell) return undefined;
          updateCell(promptCell.day, promptCell.period, value);
          return null;
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  className: { fontSize: 18, fontWeight: '900' },
  subtitle: { fontSize: 12, lineHeight: 18, marginTop: 5 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  periodCol: { width: 28, alignItems: 'center' },
  headerText: { fontSize: 10.5 },
  dayHeader: { flex: 1, alignItems: 'center', paddingVertical: 5 },
  dayHeaderText: { fontSize: 11.5, fontWeight: '800' },
  gridRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  periodText: { fontSize: 11, fontWeight: '700' },
  cell: { flex: 1, height: 55, marginLeft: 4, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  cellText: { fontSize: 10.5, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
  saveText: { fontSize: 11.5, textAlign: 'center', paddingTop: 3, paddingBottom: 2 },
  note: { fontSize: 12, lineHeight: 19, paddingHorizontal: 20, paddingTop: 13 },
});

