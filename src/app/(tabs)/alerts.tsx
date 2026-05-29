import { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useHVACStore } from '@/hooks/use-hvac-store';
import { AlertItem } from '@/components/hvac/alert-item';
import type { Alert, AlertSeverity } from '@/types/hvac';

type FilterOption = 'all' | AlertSeverity;

const FILTER_OPTIONS: Array<{ key: FilterOption; label: string }> = [
  { key: 'all', label: 'ALL' },
  { key: 'critical', label: 'CRITICAL' },
  { key: 'high', label: 'HIGH' },
  { key: 'medium', label: 'MEDIUM' },
];

const FILTER_COLORS: Record<FilterOption, string> = {
  all: '#007AFF',
  critical: '#FF3B30',
  high: '#FF9500',
  medium: '#FFCC00',
  low: '#34C759',
};

export default function AlertsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { alerts, actions } = useHVACStore();
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredAlerts =
    filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);

  const handleAcknowledge = useCallback(
    async (alertId: string) => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      actions.acknowledgeAlert(alertId);
    },
    [actions],
  );

  const handlePress = useCallback(
    (alert: Alert) => {
      router.push({ pathname: '/unit/[id]', params: { id: alert.unitId } });
    },
    [router],
  );

  const bgColor = isDark ? '#000000' : '#F2F2F7';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';
  const filterBg = isDark ? '#1C1C1E' : '#FFFFFF';

  const renderItem = useCallback(
    ({ item }: { item: Alert }) => (
      <AlertItem
        alert={item}
        onAcknowledge={handleAcknowledge}
        onPress={() => handlePress(item)}
        isDark={isDark}
      />
    ),
    [handleAcknowledge, handlePress, isDark],
  );

  const keyExtractor = useCallback((item: Alert) => item.id, []);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: textColor }]}>Active Alerts</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{alerts.length}</Text>
        </View>
      </View>

      {/* Filter pills */}
      <View style={styles.filterRow}>
        {FILTER_OPTIONS.map((opt) => {
          const isSelected = filter === opt.key;
          const color = FILTER_COLORS[opt.key];
          const count =
            opt.key === 'all'
              ? alerts.length
              : alerts.filter((a) => a.severity === opt.key).length;

          if (count === 0 && opt.key !== 'all') return null;

          return (
            <Pressable
              key={opt.key}
              onPress={() => setFilter(opt.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: isSelected ? color : filterBg,
                  borderColor: color,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: isSelected ? '#FFFFFF' : color },
                ]}
              >
                {opt.label} {count > 0 ? `(${count})` : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filteredAlerts.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>✅</Text>
          <Text style={[styles.emptyTitle, { color: textColor }]}>
            {filter === 'all' ? 'No Active Alerts' : `No ${filter.charAt(0).toUpperCase() + filter.slice(1)} Alerts`}
          </Text>
          <Text style={[styles.emptySubtitle, { color: subtextColor }]}>
            {filter === 'all'
              ? 'All HVAC systems are operating normally'
              : 'Try viewing all alerts or a different severity level'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredAlerts}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={[styles.listHeaderText, { color: subtextColor }]}>
                Sorted by severity · Long press to acknowledge
              </Text>
            </View>
          }
          ListFooterComponent={<View style={styles.listFooter} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  countBadge: {
    backgroundColor: '#FF3B30',
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
    flexWrap: 'wrap',
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  listContent: {
    paddingBottom: 40,
  },
  listHeader: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  listHeaderText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  listFooter: {
    height: 20,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
});
