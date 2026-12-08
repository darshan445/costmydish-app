const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Use the R8 optimize preset instead of proguard-android.txt (which includes -dontoptimize).
 * Needed for Google Play DEX optimization / obfuscation vitals (≥25%).
 */
function withR8Optimize(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      return config;
    }
    config.modResults.contents = config.modResults.contents.replace(
      /getDefaultProguardFile\s*\(\s*["']proguard-android\.txt["']\s*\)/g,
      'getDefaultProguardFile("proguard-android-optimize.txt")',
    );
    return config;
  });
}

module.exports = withR8Optimize;
