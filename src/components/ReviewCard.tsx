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
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar, Card, Tag } from './ui';
import { useTheme } from '../themeContext';
import { TYPE_MAP } from '../utils/constants';

export function ReviewCard({
  name,
  meta,
  type,
  content,
  reply,
  replyTime,
  replyLabel,
  action,
}: {
  name: string;
  meta: string;
  type: string;
  content: string;
  reply?: string;
  replyTime?: string;
  replyLabel?: string;
  action?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const preset = TYPE_MAP[type] || TYPE_MAP['建议'];
  return (
    <Card>
      <View style={styles.head}>
        <Avatar name={name} color={preset.color} size={42} />
        <View style={styles.headText}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
            <Tag label={type || '建议'} tone={preset.tag} />
          </View>
          <Text style={[styles.meta, { color: colors.textSub }]}>{meta}</Text>
        </View>
      </View>
      <Text style={[styles.content, { color: colors.text }]}>{content}</Text>
      {reply ? (
        <View style={[styles.replyBox, { backgroundColor: colors.tint }]}>
          <View style={styles.replyHead}>
            <Text style={[styles.replyLabel, { color: colors.primaryDeep }]}>{replyLabel || '回复'}</Text>
            {replyTime ? <Text style={[styles.replyTime, { color: colors.textSub }]}>{replyTime}</Text> : null}
          </View>
          <Text style={[styles.replyText, { color: colors.text2 }]}>{reply}</Text>
        </View>
      ) : null}
      {action ? <View style={[styles.action, { borderTopColor: colors.line }]}>{action}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  headText: { flex: 1, marginLeft: 11 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 15, fontWeight: '800' },
  meta: { fontSize: 11.5, marginTop: 5 },
  content: { fontSize: 14, lineHeight: 22, marginTop: 13 },
  replyBox: { borderRadius: 14, padding: 11, marginTop: 12 },
  replyHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  replyLabel: { fontSize: 12, fontWeight: '800' },
  replyTime: { fontSize: 10.5 },
  replyText: { fontSize: 13, lineHeight: 20 },
  action: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 13, paddingTop: 11, alignItems: 'flex-end' },
});

