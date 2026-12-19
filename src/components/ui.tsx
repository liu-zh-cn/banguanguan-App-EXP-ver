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
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../themeContext';

type TagTone = 'blue' | 'green' | 'orange' | 'red';

export function HeroPage({
  title,
  subtitle,
  onBack,
  right,
  heroChildren,
  children,
  bottomNav,
  refreshing,
  onRefresh,
  contentStyle,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  heroChildren?: React.ReactNode;
  children?: React.ReactNode;
  bottomNav?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { backgroundColor: colors.page }]}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.heroScroll, { paddingBottom: bottomNav ? 120 : 34 }, contentStyle]}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor="#FFFFFF" colors={[colors.primary]} />
          ) : undefined
        }
      >
        <LinearGradient
          colors={colors.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
        >
          <View style={styles.heroRow}>
            {onBack ? (
              <Pressable onPress={onBack} hitSlop={10} style={styles.backButton} accessibilityLabel="返回">
                <Text style={styles.backGlyph}>‹</Text>
              </Pressable>
            ) : null}
            <View style={styles.flex}>
              <Text style={styles.heroTitle}>{title}</Text>
              {subtitle ? <Text style={styles.heroSubtitle}>{subtitle}</Text> : null}
            </View>
            {right ? <View style={styles.heroRight}>{right}</View> : null}
          </View>
          {heroChildren}
        </LinearGradient>
        {children}
      </ScrollView>
      {bottomNav}
    </View>
  );
}

export function StackPage({
  title,
  onBack,
  right,
  children,
  footer,
  scroll = true,
  contentStyle,
  refreshing,
  onRefresh,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.stackContent, { paddingBottom: footer ? 88 : insets.bottom + 28 }, contentStyle]}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.flex}>{children}</View>
  );
  return (
    <View style={[styles.flex, { backgroundColor: colors.page }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ backgroundColor: colors.card, paddingTop: insets.top }}>
        <View style={[styles.stackHeader, { borderBottomColor: colors.line }]}>
          <Pressable onPress={onBack} hitSlop={10} style={[styles.stackBack, { backgroundColor: colors.fill }]} accessibilityLabel="返回">
            <Text style={[styles.stackBackGlyph, { color: colors.text }]}>‹</Text>
          </Pressable>
          <Text numberOfLines={1} style={[styles.stackTitle, { color: colors.text }]}>{title}</Text>
          <View style={styles.stackRight}>{right}</View>
        </View>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
      </KeyboardAvoidingView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.barBg, borderTopColor: colors.line }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

export function HeroPill({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.heroPill, pressed && styles.pressed]}>
      <Text style={styles.heroPillText}>{icon ? `${icon} ` : ''}{label}</Text>
    </Pressable>
  );
}

export function Card({
  children,
  style,
  raised,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  raised?: boolean;
}) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? colors.line : 'transparent',
          shadowColor: isDark ? 'transparent' : '#3D5AFE',
        },
        raised && styles.raisedCard,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionLeft}>
        <View style={[styles.sectionBar, { backgroundColor: colors.primary }]} />
        <Text style={[styles.sectionText, { color: colors.text }]}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Tag({ label, tone = 'blue' }: { label: string; tone?: TagTone }) {
  const { colors } = useTheme();
  const background = {
    blue: colors.tagBlueBg,
    green: colors.tagGreenBg,
    orange: colors.tagOrangeBg,
    red: colors.tagRedBg,
  }[tone];
  const color = {
    blue: colors.tagBlueText,
    green: colors.tagGreenText,
    orange: colors.tagOrangeText,
    red: colors.tagRedText,
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor: background }]}>
      <Text style={[styles.tagText, { color }]}>{label}</Text>
    </View>
  );
}

export function GradientButton({
  label,
  onPress,
  loading,
  disabled,
  icon,
  style,
  compact,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const inactive = Boolean(disabled || loading);
  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      style={({ pressed }) => [style, pressed && !inactive && styles.pressed, inactive && styles.disabled]}
    >
      <LinearGradient
        colors={['#5B7CFF', '#3D5AFE']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.primaryButton, compact && styles.compactButton]}
      >
        {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
        <Text style={[styles.primaryButtonText, compact && styles.compactButtonText]}>
          {icon ? `${icon} ` : ''}{label}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

export function SmallButton({
  label,
  onPress,
  tone = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'ghost' | 'warn' | 'danger' | 'plain';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.primary, text: '#FFFFFF', border: colors.primary },
    ghost: { bg: colors.card, text: colors.primaryDeep, border: colors.primary },
    warn: { bg: colors.tagOrangeBg, text: colors.tagOrangeText, border: colors.tagOrangeBg },
    danger: { bg: colors.tagRedBg, text: colors.tagRedText, border: colors.tagRedBg },
    plain: { bg: colors.fill, text: colors.text2, border: colors.fill },
  }[tone];
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.smallButton,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.smallButtonText, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export function AppInput({
  label,
  helper,
  containerStyle,
  inputStyle,
  multiline,
  ...props
}: TextInputProps & {
  label?: string;
  helper?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={[styles.fieldLabel, { color: colors.text2 }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.text3}
        selectionColor={colors.primary}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.line,
            color: colors.text,
            minHeight: multiline ? 108 : 46,
            paddingTop: multiline ? 12 : 0,
          },
          inputStyle,
        ]}
        {...props}
      />
      {helper ? <Text style={[styles.helper, { color: colors.textSub }]}>{helper}</Text> : null}
    </View>
  );
}

export function SegmentControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.fill }]}>
      {options.map((option) => {
        const active = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            style={[
              styles.segmentItem,
              active && {
                backgroundColor: colors.card,
                shadowColor: '#3D5AFE',
                shadowOpacity: 0.16,
                shadowRadius: 7,
                elevation: 2,
              },
            ]}
          >
            <Text style={[styles.segmentText, { color: active ? colors.primaryDeep : colors.text2 }, active && styles.bold]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  style,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.card,
          borderColor: active ? colors.primary : colors.line,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.text2 }, active && styles.bold]}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, color, size = 42 }: { name: string; color?: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color || colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: size * 0.4 }}>
        {String(name || '?').trim().slice(0, 1) || '?'}
      </Text>
    </View>
  );
}

export function EmptyState({ title, description, icon = '📭' }: { title: string; description?: string; icon?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={[styles.emptyTitle, { color: colors.text2 }]}>{title}</Text>
      {description ? <Text style={[styles.emptyDesc, { color: colors.textSub }]}>{description}</Text> : null}
    </View>
  );
}

export function InfoRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.line }]}>
      <Text style={[styles.infoLabel, { color: colors.text2 }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: valueColor || colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function MenuItem({
  icon,
  label,
  extra,
  onPress,
  danger,
}: {
  icon: string;
  label: string;
  extra?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, { borderBottomColor: colors.line }, pressed && { opacity: 0.65 }]}
    >
      <Text style={styles.menuIcon}>{icon}</Text>
      <Text style={[styles.menuLabel, { color: danger ? colors.danger : colors.text }]}>{label}</Text>
      {extra ? <Text style={[styles.menuExtra, { color: colors.textSub }]}>{extra}</Text> : null}
      <Text style={[styles.menuArrow, { color: colors.line2 }]}>›</Text>
    </Pressable>
  );
}

export function ProgressBar({ percent, color }: { percent: number; color?: string }) {
  const { colors } = useTheme();
  const safe = Math.max(0, Math.min(100, Math.round(percent || 0)));
  return (
    <View style={[styles.progressTrack, { backgroundColor: colors.fill2 }]}>
      <View style={{ width: `${safe}%`, height: '100%', borderRadius: 99, backgroundColor: color || colors.primary }} />
    </View>
  );
}

export function NoticeBox({ children, tone = 'blue' }: { children: React.ReactNode; tone?: 'blue' | 'orange' | 'red' | 'green' }) {
  const { colors } = useTheme();
  const preset = {
    blue: { bg: colors.tagBlueBg, text: colors.tagBlueText },
    orange: { bg: colors.tagOrangeBg, text: colors.tagOrangeText },
    red: { bg: colors.tagRedBg, text: colors.tagRedText },
    green: { bg: colors.tagGreenBg, text: colors.tagGreenText },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: preset.bg }]}>
      <Text style={[styles.noticeText, { color: preset.text }]}>{children}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  heroScroll: { flexGrow: 1 },
  hero: {
    paddingHorizontal: 18,
    paddingBottom: 40,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroRight: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  heroTitle: { color: '#FFFFFF', fontSize: 25, fontWeight: '800', letterSpacing: 0.2 },
  heroSubtitle: { color: 'rgba(255,255,255,0.84)', fontSize: 13, lineHeight: 19, marginTop: 7 },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: { color: '#FFFFFF', fontSize: 30, lineHeight: 32, marginTop: -2 },
  heroPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  heroPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  card: {
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 14,
    marginTop: 12,
    borderWidth: 1,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    elevation: 2,
  },
  raisedCard: { marginTop: -28, zIndex: 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  sectionBar: { width: 4, height: 16, borderRadius: 4, marginRight: 8 },
  sectionText: { fontSize: 16, fontWeight: '800' },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, fontWeight: '700' },
  primaryButton: {
    minHeight: 50,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#3D5AFE',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  compactButton: { minHeight: 40 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  compactButtonText: { fontSize: 13 },
  smallButton: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  smallButtonText: { fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.52 },
  pressed: { opacity: 0.76 },
  field: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 7 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    fontSize: 15,
  },
  helper: { fontSize: 12, lineHeight: 18, marginTop: 6 },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: 10 },
  segmentItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 11 },
  segmentText: { fontSize: 13 },
  bold: { fontWeight: '800' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  chipText: { fontSize: 12 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyIcon: { fontSize: 32, marginBottom: 10 },
  emptyTitle: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  emptyDesc: { fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 6 },
  infoRow: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  infoLabel: { fontSize: 14 },
  infoValue: { fontSize: 14, fontWeight: '600', flex: 1, textAlign: 'right' },
  menuItem: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  menuIcon: { fontSize: 20, width: 34 },
  menuLabel: { fontSize: 15, flex: 1 },
  menuExtra: { fontSize: 12, marginRight: 6 },
  menuArrow: { fontSize: 24, lineHeight: 26 },
  progressTrack: { height: 7, borderRadius: 99, overflow: 'hidden', flex: 1 },
  notice: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  noticeText: { fontSize: 12, lineHeight: 18 },
  stackHeader: {
    height: 52,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stackBack: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stackBackGlyph: { fontSize: 28, lineHeight: 30, marginTop: -2 },
  stackTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  stackRight: { width: 34, alignItems: 'flex-end' },
  stackContent: { paddingTop: 12 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    shadowColor: '#3D5AFE',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
  },
});

