import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';

interface ConfidenceBarProps {
  label?: string;
  confidence: number; // 0-100
  showLabel?: boolean;
  height?: number;
}

function getConfidenceColor(confidence: number): string {
  if (confidence > 80) return '#FF3B30';
  if (confidence > 60) return '#FF9500';
  if (confidence > 40) return '#FFCC00';
  return '#34C759';
}

export function ConfidenceBar({
  label,
  confidence,
  showLabel = true,
  height = 8,
}: ConfidenceBarProps) {
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withTiming(Math.max(0, Math.min(100, confidence)), { duration: 600 });
  }, [confidence, width]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${width.value}%`,
  }));

  const color = getConfidenceColor(confidence);

  return (
    <View style={styles.container}>
      {showLabel && label ? (
        <Text style={styles.label}>{label}</Text>
      ) : null}
      <View style={styles.row}>
        <View style={[styles.track, { height }]}>
          <Animated.View
            style={[styles.fill, { backgroundColor: color, height }, animatedStyle]}
          />
        </View>
        <Text style={[styles.percent, { color }]}>{Math.round(confidence)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  label: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  track: {
    flex: 1,
    backgroundColor: 'rgba(142,142,147,0.2)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: 4,
  },
  percent: {
    fontSize: 12,
    fontWeight: '700',
    minWidth: 36,
    textAlign: 'right',
  },
});
