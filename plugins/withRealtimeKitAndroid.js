const { withAndroidManifest, withGradleProperties } = require('expo/config-plugins');

module.exports = function withRealtimeKitAndroid(config) {
  config = withAndroidManifest(config, (androidConfig) => {
    const unsupportedPermissions = new Set([
      'android.permission.CAMERA',
      'android.permission.CAPTURE_VIDEO_OUTPUT',
      'android.permission.FOREGROUND_SERVICE_CAMERA',
      'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
      'android.permission.MICROPHONE',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]);
    if (androidConfig.android?.permissions) {
      androidConfig.android.permissions = androidConfig.android.permissions.filter(
        (permission) => !unsupportedPermissions.has(permission)
      );
    }
    const manifest = androidConfig.modResults.manifest;
    manifest['uses-permission'] = (manifest['uses-permission'] ?? []).filter(
      (permission) => !unsupportedPermissions.has(permission.$['android:name'])
    );
    // Library manifests are merged after Expo's app manifest. Add explicit
    // removal markers so camera, projection, and file access do not return in
    // the final APK from transitive WebRTC dependencies.
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    manifest['uses-permission'] = [
      ...(manifest['uses-permission'] ?? []),
      ...unsupportedPermissions.values().map((name) => ({
        $: { 'android:name': name, 'tools:node': 'remove' },
      })),
    ];
    const cameraFeature = 'android.hardware.camera';
    manifest['uses-feature'] = (manifest['uses-feature'] ?? []).filter(
      (feature) => feature.$['android:name'] !== cameraFeature
    );
    manifest['uses-feature'].push({
      $: { 'android:name': cameraFeature, 'tools:node': 'remove' },
    });
    const app = manifest.application?.[0];
    if (app?.service) {
      app.service = app.service.filter(
        (service) => service.$['android:name'] !== 'com.cloudflare.realtimekit.WebRTCModule.MediaProjectionService'
      );
      app.service.push({
        $: {
          'android:name': 'com.cloudflare.realtimekit.WebRTCModule.MediaProjectionService',
          'tools:node': 'remove',
        },
      });
    }
    const keepAliveService = app?.service?.find(
      (service) => service.$['android:name'] === 'com.cloudflare.realtimekit.KeepAliveService'
    );
    if (keepAliveService) keepAliveService.$['android:foregroundServiceType'] = 'microphone|mediaPlayback';
    return androidConfig;
  });

  return withGradleProperties(config, (configWithGradleProperties) => {
    const properties = configWithGradleProperties.modResults;
    const propertyName = 'android.useFullClasspathForDexingTransform';
    const existing = properties.find((property) => property.key === propertyName);
    if (existing) {
      existing.value = 'true';
    } else {
      properties.push({ type: 'property', key: propertyName, value: 'true' });
    }
    return configWithGradleProperties;
  });
};
