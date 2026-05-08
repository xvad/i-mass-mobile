module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Reanimated 4 usa el plugin de react-native-worklets.
      // Debe ser el ÚLTIMO plugin de la lista.
      'react-native-worklets/plugin',
    ],
  };
};
