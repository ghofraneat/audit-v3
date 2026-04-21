// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'socket.io-client') {
    return {
      filePath: require.resolve('socket.io-client/dist/socket.io.js'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

config.resolver.blockList = [
  /expo-sqlite\/web\/worker\.ts$/,
  /expo-sqlite\/web\/wa-sqlite/,
  /\.wasm$/,
];

config.resolver.assetExts = config.resolver.assetExts.filter(
  (ext) => ext !== 'wasm'
);

config.transformer = {
  ...config.transformer,
  unstable_allowRequireContext: true,
};

module.exports = config;