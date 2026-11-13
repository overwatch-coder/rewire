const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod, withXcodeProject } = require('expo/config-plugins');

const ICON_NAMES = [
  'CloudSun', 'Calculator', 'FileText', 'Calendar', 'BookOpen', 'Briefcase',
  'Compass', 'Coffee', 'Music', 'Heart', 'Folder', 'ShieldCheck',
];
const BUILD_SETTING = 'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES';

function withDisguiseIos(config) {
  config = withXcodeProject(config, (modConfig) => {
    const project = modConfig.modResults;
    const target = project.getFirstTarget()?.firstTarget;
    if (!target?.buildConfigurationList) {
      throw new Error('Could not find the Rewire iOS app target for alternate icons.');
    }

    const configurationLists = project.pbxXCConfigurationList();
    const configurationList = configurationLists[target.buildConfigurationList];
    if (!configurationList?.buildConfigurations?.length) {
      throw new Error('Could not find iOS build configurations for alternate icons.');
    }

    const configurations = project.pbxXCBuildConfigurationSection();
    const alternateNames = ICON_NAMES.map((name) => `AppIcon-${name}`).join(' ');
    for (const entry of configurationList.buildConfigurations) {
      const buildConfiguration = configurations[entry.value];
      if (!buildConfiguration) continue;
      // node-xcode writes setting values verbatim. Quote this list so names with
      // spaces remain a single valid OpenStep project-file string.
      buildConfiguration.buildSettings[BUILD_SETTING] = `"${alternateNames}"`;
    }
    return modConfig;
  });

  return withDangerousMod(config, ['ios', async (modConfig) => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const iosRoot = modConfig.modRequest.platformProjectRoot;
    const sourceCatalog = path.join(projectRoot, 'modules/launcher-disguise/ios/AppIcons.xcassets');
    const appDirectories = fs.readdirSync(iosRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(iosRoot, entry.name))
      .filter((directory) => fs.existsSync(path.join(directory, 'Images.xcassets')));
    const destinationCatalog = appDirectories[0] && path.join(appDirectories[0], 'Images.xcassets');
    if (!destinationCatalog || !fs.existsSync(sourceCatalog)) {
      throw new Error('Could not find the iOS app asset catalog for disguise icons.');
    }

    for (const name of ICON_NAMES) {
      const assetName = `AppIcon-${name}.appiconset`;
      fs.cpSync(path.join(sourceCatalog, assetName), path.join(destinationCatalog, assetName), { recursive: true });
    }
    return modConfig;
  }]);
}

module.exports = withDisguiseIos;
