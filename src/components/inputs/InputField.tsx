import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
}

export const InputField: React.FC<Props> = ({ label, error, style, ...rest }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.wrap}>
      {label && <Text style={[styles.label, { color: theme.text }]}>{label}</Text>}
      <TextInput
        placeholderTextColor={theme.textMuted}
        {...rest}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.bgElevated,
            borderColor: error ? theme.danger : theme.border,
          },
          style,
        ]}
      />
      {error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 14, marginBottom: 6, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  error: { fontSize: 12, marginTop: 4 },
});
