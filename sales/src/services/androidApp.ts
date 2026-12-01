import { publicApiRequest } from './apiClient';

export interface PublicStoreLinks {
  mobileAppEnabled: boolean;
  androidApkUrl?: string;
  playStoreUrl?: string;
  appStoreUrl?: string;
  appGalleryUrl?: string;
}

export type AndroidApkConfig =
  | { available: true; url: string; enabled: boolean }
  | { available: false; reason: string; enabled: boolean };

export const fetchStoreLinks = async (): Promise<PublicStoreLinks> => {
  try {
    return await publicApiRequest<PublicStoreLinks>('/api/v1/settings/public/store-links');
  } catch {
    return {
      mobileAppEnabled: true,
      androidApkUrl: import.meta.env.VITE_ANDROID_APK_URL || 'https://reproutes.com/downloads/reproutes-sales.apk',
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.reproutes.salesapp',
      appStoreUrl: 'https://apps.apple.com/app/reproutes-sales/id6470000000',
      appGalleryUrl: 'https://appgallery.huawei.com/app/C109000000',
    };
  }
};

export const getAndroidApkConfig = (configuredUrl?: string, enabled: boolean = true): AndroidApkConfig => {
  if (!enabled) {
    return { available: false, reason: 'Mobile app download is disabled by administrator.', enabled: false };
  }
  const value = configuredUrl?.trim() || import.meta.env.VITE_ANDROID_APK_URL?.trim();
  if (!value) {
    return { available: true, url: 'https://play.google.com/store/apps/details?id=com.reproutes.salesapp', enabled: true };
  }

  try {
    if (value.startsWith('/')) {
      return { available: true, url: value, enabled: true };
    }
    const url = new URL(value);
    return { available: true, url: url.toString(), enabled: true };
  } catch {
    return { available: false, reason: 'The download URL is invalid.', enabled: true };
  }
};
