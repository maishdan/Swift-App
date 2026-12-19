const appJson = require('./app.json');

module.exports = () => {
  const base = appJson.expo;
  const googleMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_APIKEY ||
    undefined;

  return {
    ...base,
    ios: {
      ...base.ios,
      config: {
        ...(base.ios?.config || {}),
        ...(googleMapsApiKey ? { googleMapsApiKey } : {}),
      },
    },
    android: {
      ...base.android,
      config: {
        ...(base.android?.config || {}),
        googleMaps: {
          ...(base.android?.config?.googleMaps || {}),
          ...(googleMapsApiKey ? { apiKey: googleMapsApiKey } : {}),
        },
      },
    },
  };
};
