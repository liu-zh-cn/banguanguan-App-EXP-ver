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
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../themeContext';
import { errorMessage } from '../utils/format';

export function TextPromptModal({
  visible,
  title,
  description,
  placeholder,
  initialValue = '',
  multiline,
  keyboardType,
  maxLength,
  confirmText = '确定',
  cancelText = '取消',
  onClose,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  initialValue?: string;
  multiline?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  maxLength?: number;
  confirmText?: string;
  cancelText?: string;
  onClose: () => void;
  onSubmit: (value: string) => Promise<string | null | undefined> | string | null | undefined;
}) {
  const { colors } = useTheme();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
      setError('');
      setSubmitting(false);
    }
  }, [initialValue, visible]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await onSubmit(value);
      if (typeof result === 'string' && result) {
        setError(result);
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose}>
          <Pressable
            style={[styles.dialog, { backgroundColor: colors.card }]}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            {description ? <Text style={[styles.desc, { color: colors.textSub }]}>{description}</Text> : null}
            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder={placeholder}
              placeholderTextColor={colors.text3}
              selectionColor={colors.primary}
              autoFocus
              multiline={multiline}
              keyboardType={keyboardType}
              maxLength={maxLength}
              textAlignVertical={multiline ? 'top' : 'center'}
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: error ? colors.danger : colors.line,
                  color: colors.text,
                  minHeight: multiline ? 112 : 46,
                  paddingTop: multiline ? 11 : 0,
                },
              ]}
            />
            {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
            <View style={styles.buttons}>
              <Pressable onPress={onClose} style={[styles.button, { backgroundColor: colors.fill }]}>
                <Text style={[styles.buttonText, { color: colors.text2 }]}>{cancelText}</Text>
              </Pressable>
              <Pressable onPress={submit} style={[styles.button, { backgroundColor: colors.primary }]}>
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.buttonText, styles.confirmText]}>{confirmText}</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ActionSheetModal({
  visible,
  title,
  items,
  onPick,
  onClose,
}: {
  visible: boolean;
  title?: string;
  items: string[];
  onPick: (index: number) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.flex}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 12 }]}>
          {title ? <Text style={[styles.sheetTitle, { color: colors.text }]}>{title}</Text> : null}
          <ScrollView style={{ maxHeight: 360 }}>
            {items.map((item, index) => (
              <Pressable
                key={`${item}-${index}`}
                onPress={() => {
                  onClose();
                  onPick(index);
                }}
                style={[styles.sheetItem, { borderBottomColor: colors.line }]}
              >
                <Text style={[styles.sheetItemText, { color: colors.text }]}>{item}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable onPress={onClose} style={[styles.sheetCancel, { backgroundColor: colors.fill }]}>
            <Text style={[styles.sheetItemText, { color: colors.text2 }]}>取消</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 430, borderRadius: 22, padding: 18 },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  desc: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, fontSize: 15, marginTop: 14 },
  error: { fontSize: 12, marginTop: 7 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  button: { flex: 1, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 14, fontWeight: '700' },
  confirmText: { color: '#FFFFFF' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16 },
  sheetTitle: { fontSize: 13, textAlign: 'center', marginBottom: 8 },
  sheetItem: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  sheetItemText: { fontSize: 15, fontWeight: '600' },
  sheetCancel: { height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
});

