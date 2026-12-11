const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

/**
 * Built-in Android launcher disguises. Each becomes an <activity-alias> in
 * AndroidManifest.xml so switching disguises replaces Rewire's single app icon
 * and label instead of pinning a second Home Screen shortcut.
 */
const DISGUISES = [
  { key: 'CloudSun', label: 'Weather', bg: '#457DB8' },
  { key: 'Calculator', label: 'Calculator', bg: '#4F5463' },
  { key: 'FileText', label: 'Daily Notes', bg: '#616373' },
  { key: 'Calendar', label: 'Planner', bg: '#4D6E80' },
  { key: 'BookOpen', label: 'Study', bg: '#635291' },
  { key: 'Briefcase', label: 'Work', bg: '#4F6678' },
  { key: 'Compass', label: 'Compass', bg: '#75664F' },
  { key: 'Coffee', label: 'Routine', bg: '#7D634F' },
  { key: 'Music', label: 'Audio', bg: '#4A5C85' },
  { key: 'Heart', label: 'Health', bg: '#875766' },
  { key: 'Folder', label: 'Files', bg: '#66696E' },
  { key: 'ShieldCheck', label: 'Shield', bg: '#456E63' },
];

const LAUNCHER_INTENT_FILTER = [
  {
    action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
    category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
  },
];

function isLauncherFilter(filter) {
  const actions = filter?.action ?? [];
  const categories = filter?.category ?? [];
  return actions.some((a) => a?.$?.['android:name'] === 'android.intent.action.MAIN')
    && categories.some((c) => c?.$?.['android:name'] === 'android.intent.category.LAUNCHER');
}

function applyManifestAliases(manifest) {
  const application = manifest?.manifest?.application?.[0];
  if (!application) throw new Error('Could not find <application> in AndroidManifest.xml.');

  const mainActivity = (application.activity ?? []).find(
    (activity) => activity?.$?.['android:name'] === '.MainActivity'
  );
  if (!mainActivity) throw new Error('Could not find .MainActivity in AndroidManifest.xml.');

  // Move MAIN/LAUNCHER off .MainActivity onto .LauncherRewire so .MainActivity
  // always stays enabled as the target of every alias.
  if (Array.isArray(mainActivity['intent-filter'])) {
    mainActivity['intent-filter'] = mainActivity['intent-filter'].filter((f) => !isLauncherFilter(f));
  }

  const managedNames = new Set(['.LauncherRewire', ...DISGUISES.map((d) => `.Launcher${d.key}`)]);
  const existingAliases = (application['activity-alias'] ?? []).filter(
    (alias) => !managedNames.has(alias?.$?.['android:name'])
  );

  const aliases = [
    {
      $: {
        'android:name': '.LauncherRewire',
        'android:enabled': 'true',
        'android:exported': 'true',
        'android:label': '@string/app_name',
        'android:icon': '@mipmap/ic_launcher',
        'android:roundIcon': '@mipmap/ic_launcher_round',
        'android:targetActivity': '.MainActivity',
      },
      'intent-filter': LAUNCHER_INTENT_FILTER,
    },
    ...DISGUISES.map(({ key, label }) => {
      const resource = `@mipmap/ic_disguise_${key.toLowerCase()}`;
      return {
        $: {
          'android:name': `.Launcher${key}`,
          'android:enabled': 'false',
          'android:exported': 'true',
          'android:label': label,
          'android:icon': resource,
          'android:roundIcon': resource,
          'android:targetActivity': '.MainActivity',
        },
        'intent-filter': LAUNCHER_INTENT_FILTER,
      };
    }),
  ];

  application['activity-alias'] = [...existingAliases, ...aliases];
  return manifest;
}

function copyDisguiseResources(projectRoot, androidRoot) {
  const sourceCatalog = path.join(projectRoot, 'modules/launcher-disguise/ios/AppIcons.xcassets');
  const resRoot = path.join(androidRoot, 'app/src/main/res');
  const drawableDir = path.join(resRoot, 'drawable-xxxhdpi');
  const mipmapAnyDir = path.join(resRoot, 'mipmap-anydpi');
  const mipmapV26Dir = path.join(resRoot, 'mipmap-anydpi-v26');
  const valuesDir = path.join(resRoot, 'values');

  for (const dir of [drawableDir, mipmapAnyDir, mipmapV26Dir, valuesDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const colorEntries = [];
  for (const { key, bg } of DISGUISES) {
    const lower = key.toLowerCase();
    const sourcePng = path.join(sourceCatalog, `AppIcon-${key}.appiconset`, `AppIcon-${key}.png`);
    if (!fs.existsSync(sourcePng)) {
      throw new Error(`Missing disguise icon asset: ${sourcePng}`);
    }
    fs.copyFileSync(sourcePng, path.join(drawableDir, `ic_disguise_${lower}_fg.png`));

    const legacyXml = `<?xml version="1.0" encoding="utf-8"?>\n<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/ic_disguise_${lower}_fg"/>\n`;
    fs.writeFileSync(path.join(mipmapAnyDir, `ic_disguise_${lower}.xml`), legacyXml);

    const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/disguise_${lower}_bg"/>\n    <foreground android:drawable="@drawable/ic_disguise_${lower}_fg"/>\n</adaptive-icon>\n`;
    fs.writeFileSync(path.join(mipmapV26Dir, `ic_disguise_${lower}.xml`), adaptiveXml);

    colorEntries.push(`    <color name="disguise_${lower}_bg">${bg}</color>`);
  }

  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colorEntries.join('\n')}\n</resources>\n`;
  fs.writeFileSync(path.join(valuesDir, 'disguise_colors.xml'), colorsXml);
}

function withDisguiseAndroid(config) {
  config = withAndroidManifest(config, (modConfig) => {
    modConfig.modResults = applyManifestAliases(modConfig.modResults);
    return modConfig;
  });

  return withDangerousMod(config, ['android', async (modConfig) => {
    copyDisguiseResources(modConfig.modRequest.projectRoot, modConfig.modRequest.platformProjectRoot);
    return modConfig;
  }]);
}

withDisguiseAndroid.DISGUISES = DISGUISES;
withDisguiseAndroid.applyManifestAliases = applyManifestAliases;
withDisguiseAndroid.copyDisguiseResources = copyDisguiseResources;

module.exports = withDisguiseAndroid;
