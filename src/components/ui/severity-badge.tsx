import { StyleSheet, Text, View } from 'react-native';
import type { AlertSeverity } from '@/types/hvac';

const BADGE_CONFIG: Record<AlertSeverity, { bg: string; text: string; label: string }> = {
  critical: { bg: '#FF3B30', text: '#FFFFFF', label: 'CRITICAL' },
  high: { bg: '#FF9500', text: '#FFFFFF', label: 'HIGH' },
  medium: { bg: '#FFCC00', text: '#000000', label: 'MEDIUM' },
  low: { bg: '#E5E5EA', text: '#3C3C43', label: 'LOW' },
};

interface SeverityBadgeProps {
  severity: AlertSeverity;
  size?: 'small' | 'medium';
}

export function SeverityBadge({ severity, size = 'medium' }: SeverityBadgeProps) {
  const config = BADGE_CONFIG[severity];
  const isSmall = size === 'small';

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg },
        isSmall ? styles.small : styles.medium,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: config.text },
          isSmall ? styles.labelSmall : styles.labelMedium,
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  small: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  medium: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  labelSmall: {
    fontSize: 9,
  },
  labelMedium: {
    fontSize: 11,
  },
});
