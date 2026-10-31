import React from 'react';
import { Tabs } from 'expo-router';
import { BottomDock } from '@/components/BottomDock';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={() => <BottomDock />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Home' }} />
      <Tabs.Screen name="challenges" options={{ title: 'Challenges' }} />
      <Tabs.Screen name="emergency-sos" options={{ title: 'Urge SOS' }} />
      <Tabs.Screen name="ai-coach" options={{ title: 'AI Guide' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
    </Tabs>
  );
}
