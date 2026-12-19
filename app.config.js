const appJson = require('./app.json');

module.exports = () => {
  const base = appJson.expo;
  const googleMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_APIKEY ||
    'AIzaSyBkX56o3DQvZp2tVZZ4mqfne6nZr7gkIXo';

  const plugins = Array.isArray(base.plugins) ? [...base.plugins] : [];
  if (!plugins.includes('react-native-maps')) {
    plugins.push('react-native-maps');
  }

  return {
    ...base,
    plugins,
    ios: {
      ...base.ios,
      config: {
        ...(base.ios?.config || {}),
        googleMapsApiKey,
      },
    },
    android: {
      ...base.android,
      config: {
        ...(base.android?.config || {}),
        googleMaps: {
          ...(base.android?.config?.googleMaps || {}),
          apiKey: googleMapsApiKey,
        },
      },
    },
  };
};
