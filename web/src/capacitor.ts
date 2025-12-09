import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Camera } from '@capacitor/camera';
import { App } from '@capacitor/app';

export { Capacitor, Preferences, Camera, App };

// Helper to check if running on native platform
export const isNative = Capacitor.isNativePlatform();

// Helper to get platform name
export const platform = Capacitor.getPlatform();

