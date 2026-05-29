import { useCallback } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useHVACStore } from '@/hooks/use-hvac-store';
import { SystemCard } from '@/components/hvac/system-card';
import type { UnitStatus } from '@/types/hvac';

function formatRefreshTime(timestamp: number): string {
  if (timestamp === 0) return 'Loading...';
  const date = new Date(timestamp);
  return `Updated ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function StatusSummaryRow({
  units,
  isDark,
}: {
  units: ReturnType<typeof useHVACStore>['units'];
  isDark: boolean;
}) {
  const counts: Record<UnitStatus, number> = {
    critical: 0,
    warning: 0,
    normal: 0,
    offline: 0,
  };

  for (const unit of units) {
    counts[unit.status]++;
  }

  const textColor = isDark ? '#FFFFFF' : '#000000';
  const bgColor = isDark ? '#1C1C1E' : '#F2F2F7';

  return (
    <View style={[styles.summaryRow, { backgroundColor: bgColor }]}>
      <SummaryItem label="Critical" count={counts.critical} color="#FF3B30" />
      <View style={[styles.summaryDivider, { backgroundColor: isDark ? '#3A3A3C' : '#D1D1D6' }]} />
      <SummaryItem label="Warning" count={counts.warning} color="#FF9500" />
      <View style={[styles.summaryDivider, { backgroundColor: isDark ? '#3A3A3C' : '#D1D1D6' }]} />
      <SummaryItem label="Normal" count={counts.normal} color="#34C759" />
    </View>
  );
}

function SummaryItem({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={[styles.summaryCount, { color }]}>{count}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { units, alerts, lastRefresh, actions } = useHVACStore();

  const isLoading = lastRefresh === 0;

  const handleRefresh = useCallback(() => {
    actions.refresh();
  }, [actions]);

  const bgColor = isDark ? '#000000' : '#F2F2F7';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: bgColor }]}>
        <View>
          <Text style={[styles.title, { color: textColor }]}>HVAC Monitor</Text>
          <Text style={[styles.subtitle, { color: subtextColor }]}>
            {formatRefreshTime(lastRefresh)}
          </Text>
        </View>
        <View style={styles.headerRight}>
          {alerts.length > 0 && (
            <View style={styles.alertCountBadge}>
              <Text style={styles.alertCountText}>{alerts.length} alert{alerts.length > 1 ? 's' : ''}</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={isDark ? '#FFFFFF' : '#000000'}
          />
        }
      >
        {!isLoading && (
          <StatusSummaryRow units={units} isDark={isDark} />
        )}

        {isLoading ? (
          <View style={styles.loadingState}>
            <Text style={[styles.loadingText, { color: subtextColor }]}>
              Initializing sensor data...
            </Text>
          </View>
        ) : (
          <View style={styles.unitsList}>
            {units.map((unit) => (
              <SystemCard key={unit.id} unit={unit} isDark={isDark} />
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: subtextColor }]}>
            5 HVAC units · AI anomaly detection active
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  alertCountBadge: {
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  alertCountText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  summaryRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  summaryCount: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  unitsList: {
    gap: 0,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  loadingText: {
    fontSize: 16,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 8,
  },
  footerText: {
    fontSize: 12,
  },
});
