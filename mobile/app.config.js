module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    "expo-secure-store"
  ],
  extra: {
    ...(config.extra ?? {}),
    apiUrl:
      process.env.EXPO_PUBLIC_API_URL ??
      config.extra?.apiUrl ??
      'http://localhost:4000/api',
  },
});