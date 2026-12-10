module.exports = ({ config }) => {
  const buildArchs = process.env.REWIRE_BUILD_ARCHS
    ?.split(',')
    .map((architecture) => architecture.trim())
    .filter(Boolean);

  const androidBuildProperties = {
    android: {
      extraProguardRules: [
        '-keep class realtimekit.org.webrtc.** { *; }',
        '-dontwarn org.chromium.build.BuildHooksAndroid',
      ].join('\n'),
      ...(buildArchs?.length ? { buildArchs } : {}),
    },
  };

  return {
    ...config,
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        // Set here so the RealtimeKit plugin does not add "voip", which is only
        // for apps that take incoming calls.
        UIBackgroundModes: ['audio'],
        NSCameraUsageDescription: 'Rewire does not use your camera.',
        NSMicrophoneUsageDescription: 'Allow Rewire to use your microphone when you choose to speak in a community space.',
      },
    },
    plugins: [
      ...(config.plugins ?? []),
      './plugins/withRealtimeKitAndroid',
      './plugins/withDisguiseIos',
      [
        '@cloudflare/realtimekit-react-native',
        {
          microphonePermission: 'Allow Rewire to use your microphone when you choose to speak in a community space.',
          cameraPermission: false,
          libraryPermission: false,
        },
      ],
      '@cloudflare/react-native-webrtc',
      [
        'expo-audio',
        {
          microphonePermission: false,
          recordAudioAndroid: false,
          enableBackgroundPlayback: false,
          enableBackgroundRecording: false,
        },
      ],
      'expo-status-bar',
      ['expo-build-properties', androidBuildProperties],
    ],
  };
};
