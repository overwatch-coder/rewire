import React from 'react';
import { Text, View } from 'react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { GlassCard } from '@/components/GlassCard';

export function LiquidGraph({ moodByDay }: { moodByDay: Record<string, string> }) {
  const { theme } = useResolveTheme();
  const moodCounts = Object.values(moodByDay).reduce<Record<string, number>>((counts, mood) => {
    counts[mood] = (counts[mood] ?? 0) + 1;
    return counts;
  }, {});
  const entries = Object.entries(moodCounts);
  const checkInCount = entries.reduce((total, [, count]) => total + count, 0);

  return (
    <GlassCard borderRadius={24} contentStyle={{ padding: 18 }}>
      <Text style={{ color: theme.textPrimary, fontSize: 16, fontWeight: '700' }}>
        Mood check-ins
      </Text>
      <Text style={{ color: theme.textSecondary, fontSize: 13, marginTop: 4 }}>
        {checkInCount === 0
          ? 'Your check-ins will appear here as you log them.'
          : `${checkInCount} check-in${checkInCount === 1 ? '' : 's'} recorded.`}
      </Text>
      {entries.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {entries.map(([mood, count]) => (
            <View
              key={mood}
              style={{
                backgroundColor: Palette.primaryPurpleSoft,
                borderRadius: 14,
                paddingHorizontal: 10,
                paddingVertical: 7,
              }}
            >
              <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>
                {mood} · {count}
              </Text>
            </View>
          ))}
        </View>
      )}
      <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 10 }}>
        These are your own check-ins, not a clinical measure.
      </Text>
    </GlassCard>
  );
}
