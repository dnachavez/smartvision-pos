import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.developkreativity.smartvisionpos',
  appName: 'SmartVision POS',
  webDir: 'dist',
  android: {
    path: '../'
  },
  server: {
    androidScheme: 'https'
  },
  plugins: {
    Camera: {
      permissions: {
        camera: 'This app uses the camera to scan barcodes and capture product images.',
        photos: 'This app needs access to photos to save product images.'
      }
    },
    Preferences: {
      // No additional config needed
    },
    App: {
      // No additional config needed
    }
  }
};

export default config;

