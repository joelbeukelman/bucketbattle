import type { CapacitorConfig } from '@capacitor/cli';

// The iPhone app: the same game build (`pnpm build`), bundled inside a native app. docs/launch/IOS-LAUNCH.md has the loop.
const config: CapacitorConfig = {
  // The bundle ID can't change once the app is created in App Store Connect. Change it here first if needed.
  appId: 'com.underscorefinal.bucketbattle',
  appName: 'Bucket Battle',
  webDir: 'dist',
  backgroundColor: '#d9d4ca',
  ios: {
    contentInset: 'never',
    scrollEnabled: false,
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
    backgroundColor: '#d9d4ca',
  },
};

export default config;
