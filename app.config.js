module.exports = ({ config }) => {
  const buildArchs = process.env.REWIRE_BUILD_ARCHS
    ?.split(',')
    .map((architecture) => architecture.trim())
    .filter(Boolean);

  const androidBuildProperties = {
    android: {
      // Gemini Nano, the AI built into some phones, needs Android 8.
      minSdkVersion: 26,
      extraProguardRules: [
        '-keep class realtimekit.org.webrtc.** { *; }',
        '-dontwarn org.chromium.build.BuildHooksAndroid',
        '-keep class com.rnllama.** { *; }',
      ].join('\n'),
      // llama.rn ships itself seven times, tuned for different chips. These two run
      // on every 64-bit phone, and leaving the rest out saves over 100 MB.
      packagingOptions: {
        exclude: [
          ...['v8', 'v8_2', 'v8_2_i8mm', 'v8_2_dotprod_i8mm', 'v8_2_dotprod_i8mm_hexagon_opencl'].flatMap((variant) => [
            `**/librnllama_${variant}.so`,
            `**/librnllama_jni_${variant}.so`,
          ]),
          '**/libggml-htp-*.so',
        ],
      },
      enableMinifyInReleaseBuilds: true,
      enableShrinkResourcesInReleaseBuilds: true,
      // Compresses the APK we share, which halves the download. Google Play
      // compresses its own downloads, and this would make the app bigger once installed.
      useLegacyPackaging: process.env.EAS_BUILD_PROFILE !== 'production',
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
      './plugins/withDisguiseAndroid',
      './plugins/withDisguiseIos',
      './plugins/withLeanLlama',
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
      ['llama.rn', { forceCxx20: false, enableOpenCLAndHexagon: false }],
      ['expo-build-properties', androidBuildProperties],
    ],
  };
};
