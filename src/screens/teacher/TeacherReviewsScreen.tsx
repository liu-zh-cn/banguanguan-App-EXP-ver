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
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';
import { invoke } from '../../api/client';
import { ListReviewsResult, ReviewItem } from '../../api/types';
import { ReviewCard } from '../../components/ReviewCard';
import { Card, EmptyState, SectionTitle, StackPage } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage, fmtTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherReviews'>;

export default function TeacherReviewsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [list, setList] = useState<ReviewItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await invoke<ListReviewsResult>('listReviews');
      if (!result.ok) return showToast(result.msg || '点评加载失败');
      setList(result.list || []);
      setTruncated(Boolean(result.truncated));
    } catch (error) {
      showToast(errorMessage(error, '点评加载失败'));
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const repliedCount = list.filter((item) => item.reply).length;
  return (
    <StackPage
      title="我的点评"
      onBack={() => navigation.goBack()}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load();
      }}
    >
      <Card>
        <SectionTitle title="点评概览" />
        <View style={styles.summaryRow}>
          <View style={styles.summaryCell}>
            <Text style={[styles.summaryNum, { color: colors.text }]}>{list.length}</Text>
            <Text style={[styles.summaryLabel, { color: colors.textSub }]}>已发出点评</Text>
          </View>
          <View style={[styles.summaryCell, { borderLeftColor: colors.line, borderLeftWidth: StyleSheet.hairlineWidth }]}>
            <Text style={[styles.summaryNum, { color: colors.accent }]}>{repliedCount}</Text>
            <Text style={[styles.summaryLabel, { color: colors.textSub }]}>收到学生回复</Text>
          </View>
        </View>
      </Card>

      {list.map((item) => (
        <ReviewCard
          key={item._id}
          name={item.studentName || '学生'}
          meta={`${item.subject || '综合'} · ${fmtTime(item.ts)}`}
          type={item.type || '建议'}
          content={item.content || ''}
          reply={item.reply}
          replyTime={item.replyTs ? fmtTime(item.replyTs) : ''}
          replyLabel="学生回复"
        />
      ))}
      {truncated ? <Text style={[styles.footNote, { color: colors.textSub }]}>点评较多，仅显示最近 500 条</Text> : null}
      {!list.length ? (
        <Card>
          <EmptyState icon="💬" title="你还没有写过点评" description="去「班级管理」点学生进入档案页写一条吧" />
        </Card>
      ) : null}
    </StackPage>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row' },
  summaryCell: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  summaryNum: { fontSize: 25, fontWeight: '900' },
  summaryLabel: { fontSize: 12, marginTop: 4 },
  footNote: { textAlign: 'center', fontSize: 12, paddingVertical: 16 },
});

