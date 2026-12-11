const { withAppBuildGradle } = require('expo/config-plugins');

// llama.rn adds 10 MB for a Qualcomm AI chip that Rewire does not use.
const SKIP = "tasks.matching { it.name == 'syncRNLlamaHtpAssets' }.configureEach { enabled = false }";

module.exports = (config) => withAppBuildGradle(config, (gradle) => {
  if (!gradle.modResults.contents.includes(SKIP)) gradle.modResults.contents += `\n${SKIP}\n`;
  return gradle;
});
