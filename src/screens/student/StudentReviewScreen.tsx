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
import { StyleSheet, Text } from 'react-native';
import { invoke } from '../../api/client';
import { ApiResult, ListReviewsResult, ReviewItem } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { TextPromptModal } from '../../components/Dialogs';
import { ReviewCard } from '../../components/ReviewCard';
import { Card, EmptyState, HeroPage, SmallButton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage, fmtTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentReview'>;

export default function StudentReviewScreen(_props: Props) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [list, setList] = useState<ReviewItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ReviewItem | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await invoke<ListReviewsResult>('listReviews');
      if (!result.ok) return showToast(result.msg || '点评加载失败');
      setList(result.list || []);
      setTruncated(Boolean(result.truncated));
    } catch (error) {
      showToast(errorMessage(error, '点评加载失败'));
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

  return (
    <>
      <HeroPage
        title="老师点评"
        subtitle={`共收到 ${list.length} 条点评`}
        bottomNav={<BottomNav role="student" active={2} />}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        {list.map((item) => (
          <ReviewCard
            key={item._id}
            name={item.teacherName || '老师'}
            meta={`${item.subject || '综合'} · ${fmtTime(item.ts)}`}
            type={item.type || '建议'}
            content={item.content || ''}
            reply={item.reply}
            replyTime={item.replyTs ? fmtTime(item.replyTs) : ''}
            replyLabel="我的回复"
            action={
              <SmallButton
                label={item.reply ? '修改回复' : '回复老师'}
                tone={item.reply ? 'plain' : 'ghost'}
                onPress={() => setReplyingTo(item)}
              />
            }
          />
        ))}
        {truncated ? <Text style={[styles.note, { color: colors.textSub }]}>点评较多，仅显示最近 500 条</Text> : null}
        {!loading && !list.length ? (
          <Card raised>
            <EmptyState icon="💬" title="老师还没有给你写点评" description="继续加油吧！" />
          </Card>
        ) : null}
      </HeroPage>

      <TextPromptModal
        visible={Boolean(replyingTo)}
        title={replyingTo?.reply ? '修改回复' : '回复老师'}
        description={replyingTo ? `${replyingTo.teacherName || '老师'} · ${replyingTo.subject || '综合'}` : undefined}
        placeholder="写点什么回复老师…（200 字内）"
        initialValue={replyingTo?.reply || ''}
        multiline
        maxLength={200}
        confirmText="发送回复"
        onClose={() => setReplyingTo(null)}
        onSubmit={async (content) => {
          if (!replyingTo) return undefined;
          const text = content.trim();
          if (!text) return '回复内容不能为空';
          if (text.length > 200) return '回复不能超过 200 字';
          try {
            const result = await invoke<ApiResult>('replyReview', { reviewId: replyingTo._id, content: text });
            if (!result.ok) return result.msg || '发送失败';
            const now = Date.now();
            setList((items) => items.map((item) => (item._id === replyingTo._id ? { ...item, reply: text, replyTs: now } : item)));
            showToast('已回复老师');
            return null;
          } catch (error) {
            return errorMessage(error, '发送失败');
          }
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  note: { textAlign: 'center', fontSize: 12, paddingVertical: 16 },
});

