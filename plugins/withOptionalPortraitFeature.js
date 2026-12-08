const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo sets android:screenOrientation="portrait", which Play treats as a hard
 * requirement for android.hardware.screen.portrait and hides the app from some
 * devices (tablets/desktop/XR). Declare the feature as optional instead.
 */
function withOptionalPortraitFeature(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    if (!Array.isArray(manifest['uses-feature'])) {
      manifest['uses-feature'] = [];
    }

    const features = manifest['uses-feature'];
    const name = 'android.hardware.screen.portrait';
    const existing = features.find((f) => f.$?.['android:name'] === name);

    if (existing) {
      existing.$['android:required'] = 'false';
    } else {
      features.push({
        $: {
          'android:name': name,
          'android:required': 'false',
        },
      });
    }

    return config;
  });
}

module.exports = withOptionalPortraitFeature;
