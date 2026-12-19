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
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Role } from '../api/types';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../themeContext';

const TEACHER_TABS = [
  { key: 'TeacherStats', label: '统计数据', icon: '📊' },
  { key: 'TeacherClass', label: '班级管理', icon: '👥' },
  { key: 'TeacherHomework', label: '布置作业', icon: '📝' },
  { key: 'TeacherScorePublish', label: '发布成绩', icon: '📈' },
  { key: 'TeacherMine', label: '我的', icon: '👤' },
] as const;

const STUDENT_TABS = [
  { key: 'StudentHomework', label: '查看作业', icon: '📚' },
  { key: 'StudentScore', label: '查看成绩', icon: '🏆' },
  { key: 'StudentReview', label: '查看点评', icon: '💬' },
  { key: 'StudentMine', label: '我的', icon: '👤' },
] as const;

export function BottomNav({ role, active }: { role: Role; active: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabs = role === 'student' ? STUDENT_TABS : TEACHER_TABS;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={[styles.bar, { backgroundColor: colors.barBg, borderColor: colors.line }]}>
        {tabs.map((tab, index) => {
          const activeTab = index === active;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (activeTab) return;
                navigation.reset({ index: 0, routes: [{ name: tab.key }] });
              }}
              style={styles.item}
            >
              <Text style={[styles.icon, !activeTab && styles.inactive]}>{tab.icon}</Text>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: activeTab ? colors.primaryDeep : colors.text2 }, activeTab && styles.activeLabel]}
              >
                {tab.label}
              </Text>
              {activeTab ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 6 },
  bar: {
    height: 68,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#3D5AFE',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -3 },
    elevation: 10,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, position: 'relative' },
  icon: { fontSize: 20, lineHeight: 22 },
  inactive: { opacity: 0.55 },
  label: { fontSize: 10.5, fontWeight: '500' },
  activeLabel: { fontWeight: '800' },
  dot: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2 },
});

