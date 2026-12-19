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
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { invoke, resolveMediaUrl, uploadImage } from '../../api/client';
import { ApiResult, HomeworkItem, ListHomeworkResult, MyClassResult } from '../../api/types';
import { BottomNav } from '../../components/BottomNav';
import { AppInput, Card, EmptyState, GradientButton, HeroPage, SegmentControl, SmallButton, Tag } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../themeContext';
import { errorMessage, todayStr } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentHomework'>;
type TabKey = 'all' | '待完成' | '已提交';

interface PickedImage {
  key: string;
  uri: string;
  base64?: string;
  mimeType?: string;
  fileName?: string;
  existingPath?: string;
}

export default function StudentHomeworkScreen(_props: Props) {
  const { colors } = useTheme();
  const auth = useAuth();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState<HomeworkItem[]>([]);
  const [className, setClassName] = useState(auth.user?.className || '未设置班级');
  const [name, setName] = useState(auth.user?.name || '');
  const [tab, setTab] = useState<TabKey>('all');
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitId, setSubmitId] = useState('');
  const [submitTitle, setSubmitTitle] = useState('');
  const [submitText, setSubmitText] = useState('');
  const [submitImages, setSubmitImages] = useState<PickedImage[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [previewUri, setPreviewUri] = useState('');

  const load = useCallback(async () => {
    try {
      const [homeworkRes, classRes] = await Promise.all([
        invoke<ListHomeworkResult>('listHomework'),
        invoke<MyClassResult>('myClass'),
      ]);
      if (homeworkRes.ok) {
        setAll(homeworkRes.list || []);
        setTruncated(Boolean(homeworkRes.truncated));
      } else if (homeworkRes.msg) {
        showToast(homeworkRes.msg);
      }
      if (classRes.ok) {
        setClassName(classRes.class?.name || classRes.user?.className || '未设置班级');
        if (classRes.user?.name) setName(classRes.user.name);
      }
    } catch (error) {
      showToast(errorMessage(error, '作业加载失败'));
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

  const dueTip = useMemo(() => {
    const today = todayStr();
    const tomorrow = todayStr(new Date(Date.now() + 24 * 3600 * 1000));
    let dueToday = 0;
    let dueTomorrow = 0;
    all.forEach((item) => {
      if (item.myStatus === '已提交' || !item.deadline) return;
      if (item.deadline === today) dueToday += 1;
      else if (item.deadline === tomorrow) dueTomorrow += 1;
    });
    if (dueToday > 0) return { text: `今天有 ${dueToday} 份作业截止`, urgent: true };
    if (dueTomorrow > 0) return { text: `明天有 ${dueTomorrow} 份作业截止`, urgent: false };
    return null;
  }, [all]);

  const visibleList = useMemo(() => {
    if (tab === 'all') return all;
    return all.filter((item) => (item.myStatus || '待完成') === tab);
  }, [all, tab]);

  const openSubmit = (item: HomeworkItem) => {
    setSubmitId(item.id);
    setSubmitTitle(item.title || '');
    setSubmitText(item.myContent || '');
    setSubmitImages(
      (item.myImages || []).slice(0, 3).map((path, index) => ({
        key: `existing-${path}-${index}`,
        uri: resolveMediaUrl(auth.apiBase, path),
        existingPath: path,
      }))
    );
    setSubmitOpen(true);
  };

  const pickImage = async () => {
    const left = 3 - submitImages.length;
    if (left <= 0) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('需要相册权限', '请允许班管管访问相册，以便选择作业图片。');
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: left,
        quality: 0.65,
        base64: true,
      });
      if (result.canceled) return;
      const picked: PickedImage[] = [];
      (result.assets || []).slice(0, left).forEach((asset, index) => {
        if (!asset.base64) return;
        picked.push({
          key: `picked-${Date.now()}-${index}`,
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
          fileName: asset.fileName || `homework_${Date.now()}_${index}.jpg`,
        });
      });
      if (picked.length) setSubmitImages((current) => [...current, ...picked].slice(0, 3));
      else showToast('所选图片无法读取，请重试');
    } catch (error) {
      Alert.alert('选择图片失败', errorMessage(error));
    }
  };

  const doSubmit = async () => {
    if (submitting) return;
    if (submitText.length > 2000) return showToast('内容不能超过 2000 字');
    setSubmitting(true);
    try {
      const uploaded: string[] = [];
      for (const image of submitImages) {
        if (image.existingPath) {
          uploaded.push(image.existingPath);
          continue;
        }
        if (!image.base64) throw new Error('图片读取失败，请重新选择');
        const result = await uploadImage(image.base64, image.mimeType || 'image/jpeg');
        if (!result.ok || !result.url) throw new Error(result.msg || '图片上传失败');
        uploaded.push(result.url);
      }
      const result = await invoke<ApiResult & { late: boolean }>('submitHomework', {
        homeworkId: submitId,
        content: submitText,
        images: uploaded,
      });
      if (!result.ok) throw new Error(result.msg || '提交失败');
      setSubmitOpen(false);
      showToast(result.late ? '已提交（迟交）' : '已提交');
      load();
    } catch (error) {
      Alert.alert('提交失败', errorMessage(error, '上传或提交失败，请重试'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <HeroPage
        title="我的作业"
        subtitle={`${className} · ${name || '同学'}`}
        bottomNav={<BottomNav role="student" active={0} />}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
      >
        {dueTip ? (
          <Card raised style={{ paddingVertical: 13, backgroundColor: dueTip.urgent ? colors.tagRedBg : colors.tagOrangeBg, borderColor: 'transparent' }}>
            <Text style={[styles.dueText, { color: dueTip.urgent ? colors.tagRedText : colors.tagOrangeText }]}>⏰ {dueTip.text}</Text>
          </Card>
        ) : null}

        <View style={[styles.tabWrap, !dueTip && styles.tabRaised]}>
          <SegmentControl
            options={[
              { key: 'all', label: '全部' },
              { key: '待完成', label: '待完成' },
              { key: '已提交', label: '已提交' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>

        {visibleList.map((item) => {
          const status = item.myStatus || '待完成';
          const done = status === '已提交';
          return (
            <Card key={item.id}>
              <View style={styles.cardHead}>
                <View style={styles.titleWrap}>
                  <Tag label={item.subject || '作业'} tone="blue" />
                  <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                </View>
                <View style={styles.tags}>
                  {item.myLate ? <Tag label="迟交" tone="red" /> : null}
                  <Tag label={done ? '已提交' : item.expired ? '已截止' : '待完成'} tone={done ? 'green' : item.expired ? 'red' : 'orange'} />
                </View>
              </View>
              {item.content ? <Text style={[styles.content, { color: colors.text2 }]}>{item.content}</Text> : null}
              <Text style={[styles.deadline, { color: colors.textSub }]}>⏰ 截止 {item.deadline || '未设置'}</Text>
              <View style={[styles.foot, { borderTopColor: colors.line }]}>
                {done ? <Text style={[styles.doneText, { color: colors.tagGreenText }]}>✅ 已提交</Text> : <View />}
                <SmallButton label={done ? '修改提交' : item.expired ? '补交' : '去提交'} tone={done ? 'plain' : 'primary'} onPress={() => openSubmit(item)} />
              </View>
              {item.myScore !== null && item.myScore !== undefined || item.myComment ? (
                <View style={[styles.gradedBox, { backgroundColor: colors.fill3, borderColor: colors.line }]}>
                  {typeof item.myScore === 'number' ? <Text style={[styles.gradedScore, { color: colors.primaryDeep }]}>{item.myScore} 分</Text> : null}
                  {item.myComment ? <Text style={[styles.gradedComment, { color: colors.text2 }]}>{item.myComment}</Text> : null}
                </View>
              ) : null}
            </Card>
          );
        })}
        {truncated ? <Text style={[styles.note, { color: colors.textSub }]}>作业较多，仅显示最近 500 条</Text> : null}
        {!loading && !visibleList.length ? (
          <Card>
            <EmptyState icon="🎉" title="该分类下暂无作业" />
          </Card>
        ) : null}
      </HeroPage>

      <Modal
        visible={submitOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submitting) setSubmitOpen(false);
        }}
      >
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.flex}>
            <Pressable
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
              onPress={() => {
                if (!submitting) setSubmitOpen(false);
              }}
            />
            <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.sheetHead}>
                  <Text style={[styles.sheetTitle, { color: colors.text }]}>提交作业</Text>
                  <Pressable onPress={() => !submitting && setSubmitOpen(false)}>
                    <Text style={[styles.sheetClose, { color: colors.textSub }]}>关闭</Text>
                  </Pressable>
                </View>
                <Text style={[styles.sheetSub, { color: colors.textSub }]}>{submitTitle}</Text>
                <AppInput
                  placeholder="写答案要点 / 说明（选填）"
                  value={submitText}
                  onChangeText={setSubmitText}
                  multiline
                  maxLength={2000}
                  helper={`${submitText.length}/2000`}
                />
                <View style={styles.imagesWrap}>
                  {submitImages.map((image) => (
                    <View key={image.key} style={styles.imageBox}>
                      <Pressable onPress={() => setPreviewUri(image.uri)}>
                        <Image source={{ uri: image.uri }} style={styles.imagePreview} />
                      </Pressable>
                      <Pressable
                        onPress={() => setSubmitImages((items) => items.filter((item) => item.key !== image.key))}
                        style={styles.removeImage}
                        hitSlop={6}
                      >
                        <Text style={styles.removeImageText}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                  {submitImages.length < 3 ? (
                    <Pressable onPress={pickImage} style={[styles.addImage, { borderColor: colors.line2, backgroundColor: colors.fill3 }]}>
                      <Text style={[styles.addIcon, { color: colors.primary }]}>＋</Text>
                      <Text style={[styles.addTip, { color: colors.textSub }]}>{submitImages.length}/3</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={[styles.uploadTip, { color: colors.textSub }]}>最多 3 张图片，单张不超过 4MB</Text>
                <GradientButton label={submitting ? '上传并提交中…' : '提交'} onPress={doSubmit} loading={submitting} style={{ marginTop: 12 }} />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={Boolean(previewUri)} transparent animationType="fade" onRequestClose={() => setPreviewUri('')}>
        <Pressable style={[styles.previewBackdrop, { backgroundColor: 'rgba(0,0,0,0.92)' }]} onPress={() => setPreviewUri('')}>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dueText: { fontSize: 14, fontWeight: '700' },
  tabWrap: { paddingHorizontal: 14, paddingTop: 15 },
  tabRaised: { marginTop: -38, zIndex: 2, paddingTop: 0 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  title: { fontSize: 15.5, fontWeight: '800', flexShrink: 1 },
  tags: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  content: { fontSize: 13, lineHeight: 20, marginTop: 9 },
  deadline: { fontSize: 12, marginTop: 10 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 11, paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  doneText: { fontSize: 12.5, fontWeight: '700' },
  gradedBox: { borderWidth: 1, borderRadius: 13, padding: 11, marginTop: 10 },
  gradedScore: { fontSize: 17, fontWeight: '900' },
  gradedComment: { fontSize: 12.5, lineHeight: 19, marginTop: 4 },
  note: { textAlign: 'center', fontSize: 12, paddingVertical: 14 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 16, maxHeight: '90%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 18, fontWeight: '900' },
  sheetClose: { fontSize: 13, fontWeight: '700' },
  sheetSub: { fontSize: 12.5, marginTop: 4, marginBottom: 13 },
  imagesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  imageBox: { width: 82, height: 82, position: 'relative' },
  imagePreview: { width: 82, height: 82, borderRadius: 13, backgroundColor: '#E9ECF4' },
  removeImage: { position: 'absolute', right: -5, top: -5, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FF5A5F', alignItems: 'center', justifyContent: 'center' },
  removeImageText: { color: '#FFFFFF', fontSize: 16, lineHeight: 18, fontWeight: '900' },
  addImage: { width: 82, height: 82, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addIcon: { fontSize: 25, lineHeight: 27 },
  addTip: { fontSize: 11 },
  uploadTip: { fontSize: 11, marginTop: 8 },
  previewBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  previewImage: { width: '100%', height: '80%' },
});

