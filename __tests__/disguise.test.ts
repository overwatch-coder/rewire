const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugins/withDisguiseAndroid');

describe('Android single-icon disguise plugin', () => {
  test('moves MAIN/LAUNCHER onto .LauncherRewire and registers all 12 disguise aliases idempotently', () => {
    const manifest = {
      manifest: {
        application: [{
          activity: [{
            $: { 'android:name': '.MainActivity', 'android:exported': 'true' },
            'intent-filter': [
              {
                action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
                category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
              },
              {
                action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
                category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
              },
            ],
          }],
        }],
      },
    };

    const once = plugin.applyManifestAliases(manifest);
    const twice = plugin.applyManifestAliases(once);
    const app = twice.manifest.application[0];

    // .MainActivity keeps its deep-link filter and no longer advertises MAIN/LAUNCHER directly.
    expect(app.activity[0]['intent-filter']).toHaveLength(1);
    expect(app.activity[0]['intent-filter'][0].action[0].$['android:name']).toBe('android.intent.action.VIEW');

    const aliases = app['activity-alias'];
    expect(aliases).toHaveLength(13);
    expect(aliases.filter((a: { $: Record<string, string> }) => a.$['android:enabled'] === 'true').map((a: { $: Record<string, string> }) => a.$['android:name'])).toEqual(['.LauncherRewire']);
    expect(aliases.every((a: { $: Record<string, string> }) => a.$['android:targetActivity'] === '.MainActivity')).toBe(true);
  });

  test('every Android disguise has a matching icon asset', () => {
    for (const { key } of plugin.DISGUISES) {
      const asset = path.join('modules/launcher-disguise/ios/AppIcons.xcassets', `AppIcon-${key}.appiconset`, `AppIcon-${key}.png`);
      expect(fs.existsSync(asset)).toBe(true);
    }
  });
});
