import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps, type ViewProps } from 'react-native';

import { useAppTheme } from '@/lib/theme';

type TxtProps = TextProps & { size?: number; bold?: boolean; sub?: boolean; color?: string };
export function Txt({ size = 16, bold, sub, color, style, ...props }: TxtProps) {
  const t = useAppTheme();
  return (
    <Text
      {...props}
      style={[{ fontSize: size, fontWeight: bold ? '700' : '400', color: color ?? (sub ? t.subText : t.text) }, style]}
    />
  );
}

export function Card({ style, ...props }: ViewProps) {
  const t = useAppTheme();
  return <View {...props} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }, style]} />;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'danger';
  large?: boolean;
  disabled?: boolean;
};
export function Button({ label, onPress, variant = 'primary', large, disabled }: ButtonProps) {
  const t = useAppTheme();
  const filled = variant === 'primary';
  const color = filled ? t.onPrimary : variant === 'danger' ? t.danger : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        large && styles.large,
        {
          backgroundColor: filled ? t.primary : 'transparent',
          borderColor: filled ? t.primary : variant === 'danger' ? t.danger : t.border,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}>
      <Txt bold size={large ? 20 : 16} color={color}>{label}</Txt>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const t = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? t.selected : t.card,
          borderColor: selected ? t.primary : t.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Txt bold={selected}>{label}</Txt>
    </Pressable>
  );
}

export function Field({ style, ...props }: TextInputProps) {
  const t = useAppTheme();
  return (
    <TextInput
      placeholderTextColor={t.subText}
      {...props}
      style={[styles.field, { backgroundColor: t.card, borderColor: t.border, color: t.text }, style]}
    />
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt bold size={18} accessibilityRole="header">{title}</Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  button: { minHeight: 48, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 64 },
  chip: { minHeight: 48, borderRadius: 24, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  field: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  section: { gap: 10 },
});
