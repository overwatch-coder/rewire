module.exports = ({ config }) => {
  const buildArchs = process.env.REWIRE_BUILD_ARCHS
    ?.split(',')
    .map((architecture) => architecture.trim())
    .filter(Boolean);

  if (!buildArchs?.length) {
    return config;
  }

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['expo-build-properties', { android: { buildArchs } }],
    ],
  };
};
