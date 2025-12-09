import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

// Storage utility that uses Capacitor Preferences on native, localStorage on web
class StorageService {
  private isNative = Capacitor.isNativePlatform();
  private migrationDone = false;

  async get(key: string): Promise<string | null> {
    if (this.isNative) {
      const { value } = await Preferences.get({ key });
      return value;
    } else {
      return localStorage.getItem(key);
    }
  }

  async set(key: string, value: string): Promise<void> {
    if (this.isNative) {
      await Preferences.set({ key, value });
    } else {
      localStorage.setItem(key, value);
    }
  }

  async remove(key: string): Promise<void> {
    if (this.isNative) {
      await Preferences.remove({ key });
    } else {
      localStorage.removeItem(key);
    }
  }

  async migrateFromLocalStorage(): Promise<void> {
    // Only migrate once, and only on native platform
    if (this.migrationDone || !this.isNative) {
      return;
    }

    try {
      // Check if we've already migrated
      const { value: migrated } = await Preferences.get({ key: '_migrated_from_localstorage' });
      if (migrated === 'true') {
        this.migrationDone = true;
        return;
      }

      // Migrate data from localStorage (if running in browser before native)
      const keysToMigrate = ['products', 'sales', 'customers'];
      
      for (const key of keysToMigrate) {
        const value = localStorage.getItem(key);
        if (value) {
          await Preferences.set({ key, value });
        }
      }

      // Mark migration as done
      await Preferences.set({ key: '_migrated_from_localstorage', value: 'true' });
      this.migrationDone = true;
    } catch (error) {
      console.error('Migration error:', error);
    }
  }
}

export const storage = new StorageService();

