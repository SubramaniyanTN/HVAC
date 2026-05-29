import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import type { UnitStatus } from '@/types/hvac';

const STATUS_COLORS: Record<UnitStatus, string> = {
  normal: '#34C759',
  warning: '#FF9500',
  critical: '#FF3B30',
  offline: '#8E8E93',
};

interface StatusDotProps {
  status: UnitStatus;
  size?: number;
  animate?: boolean;
}

export function StatusDot({ status, size = 10, animate = true }: StatusDotProps) {
  const color = STATUS_COLORS[status];
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (animate && status === 'critical') {
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 500 }),
          withTiming(1, { duration: 500 }),
        ),
        -1,
        false,
      );
    } else {
      opacity.value = withTiming(1, { duration: 200 });
    }
  }, [status, animate, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.container, { width: size + 4, height: size + 4 }]}>
      {status === 'critical' && animate && (
        <View
          style={[
            styles.ring,
            {
              width: size + 4,
              height: size + 4,
              borderRadius: (size + 4) / 2,
              borderColor: color,
            },
          ]}
        />
      )}
      <Animated.View
        style={[
          styles.dot,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          animatedStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    opacity: 0.4,
  },
  dot: {},
});
