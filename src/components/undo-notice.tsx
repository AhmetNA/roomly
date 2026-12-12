import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function UndoNotice({
  label,
  onUndo,
  onDismiss,
}: {
  label: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    const id = setTimeout(() => dismiss(), 7000);
    return () => clearTimeout(id);
  }, [label]);
  return (
    <View
      style={{
        paddingHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.backgroundElement,
      }}
    >
      <ThemedText
        accessibilityLiveRegion="polite"
        type="small"
        numberOfLines={1}
        style={{ flex: 1 }}
      >
        {label}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        style={{ minHeight: 44, justifyContent: 'center' }}
        onPress={onUndo}
      >
        <ThemedText themeColor="accent" type="smallBold">
          {t('ui.undo')}
        </ThemedText>
      </Pressable>
    </View>
  );
}
