import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { AppSymbol } from '@/components/app-symbol';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function FloatingActionButton({
  onPress,
  accessibilityLabel,
  onInsetChange,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  onInsetChange: (height: number) => void;
}) {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  // Native iOS tabs already contribute to the safe area. Android tabs sit outside the screen.
  const tabInset = Platform.OS === 'ios' ? Math.max(BottomTabInset, bottom) : BottomTabInset;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={styles.overlay}
      onLayout={({ nativeEvent }) => onInsetChange(nativeEvent.layout.height)}
    >
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        onPressIn={() => {
          // Reanimated shared values are mutated by design (worklet-driven UI thread
          // state); the React Compiler's immutability check doesn't know that.
          // eslint-disable-next-line react-hooks/immutability
          scale.value = withTiming(0.9, { duration: 100 });
        }}
        onPressOut={() => {
          // eslint-disable-next-line react-hooks/immutability
          scale.value = withTiming(1, { duration: 150 });
        }}
        style={[
          styles.button,
          {
            backgroundColor: theme.accent,
            marginBottom: Platform.OS === 'android' ? 12 : tabInset + 12,
          },
          animatedStyle,
        ]}
      >
        <AppSymbol
          name={{ ios: 'plus', android: 'add' }}
          size={20}
          tintColor={theme.onAccent}
          weight="semibold"
        />
        <ThemedText type="smallBold" themeColor="onAccent" style={{ flexShrink: 1 }}>
          {accessibilityLabel}
        </ThemedText>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  button: {
    shadowColor: '#000000',
    alignSelf: 'flex-end',
    marginTop: 8,
    marginRight: Spacing.four,
    minHeight: 48,
    maxWidth: '85%',
    flexDirection: 'row',
    gap: Spacing.one,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
});
