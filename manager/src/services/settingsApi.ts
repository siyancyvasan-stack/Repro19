import { apiRequest } from './apiClient';

export type WorkingDay = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface TenantSettings {
  gpsTrackingEnabled: boolean;
  gpsUpdateIntervalSeconds: number;
  gpsAccuracyThresholdMeters: number;
  attendanceRequireGps: boolean;
  attendanceLateGraceMinutes: number;
  attendanceAllowManualEdits: boolean;
  workingStart: string;
  workingEnd: string;
  timezone: 'Asia/Colombo' | 'UTC';
  workingDays: WorkingDay[];
  geofenceEnabled: boolean;
  geofenceRadiusMeters: number;
  geofenceBlockOutside: boolean;
  commissionEnabled: boolean;
  commissionRatePercent: number;
  commissionMinimumRevenueLkr: number;
  sessionTimeoutMinutes: number;
  requirePasskeyForManagers: boolean;
  notifyLateArrival: boolean;
  notifyGeofenceViolation: boolean;
  notifyDailySummary: boolean;
  emailNotificationsEnabled: boolean;
  mapProvider: 'OPENSTREETMAP' | 'GOOGLE_MAPS';
  routingProvider: 'OSRM' | 'GOOGLE_DIRECTIONS';
  webhookEnabled: boolean;
  webhookUrl: string;
  playStoreUrl?: string;
  appStoreUrl?: string;
  appGalleryUrl?: string;
  mobileAppEnabled?: boolean;
  androidApkUrl?: string;
}

export interface MobileStoreLinks {
  playStoreUrl: string;
  appStoreUrl: string;
  appGalleryUrl?: string;
  mobileAppEnabled?: boolean;
  androidApkUrl?: string;
}

export interface CompanySettings {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyWhatsapp: string;
  companyEmail: string;
}

export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  branchCode?: string;
}

export const loadMobileStoreLinks = () =>
  apiRequest<MobileStoreLinks>('/api/v1/settings/public/store-links');

export const loadTenantSettings = () => apiRequest<TenantSettings>('/api/v1/settings');

export const saveTenantSettings = (settings: TenantSettings) =>
  apiRequest<TenantSettings>('/api/v1/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });

export const loadCompanySettings = () =>
  apiRequest<CompanySettings>('/api/v1/settings/company');

export const saveCompanySettings = (settings: CompanySettings) =>
  apiRequest<CompanySettings>('/api/v1/settings/company', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });

export const loadBankDetails = () =>
  apiRequest<BankDetails>('/api/v1/settings/bank-details');

export const saveBankDetails = (details: BankDetails) =>
  apiRequest<BankDetails>('/api/v1/settings/bank-details', {
    method: 'PUT',
    body: JSON.stringify(details),
  });

export interface DirectoryContact {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  phone: string;
  whatsapp?: string;
}

export const loadDirectoryContacts = async (): Promise<DirectoryContact[]> => {
  try {
    const res = await apiRequest<{ contacts?: DirectoryContact[] } | DirectoryContact[]>('/api/v1/settings/directory');
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.contacts)) return res.contacts;
    return [];
  } catch {
    return [];
  }
};

export const saveDirectoryContacts = async (contacts: DirectoryContact[]): Promise<DirectoryContact[]> => {
  const res = await apiRequest<{ contacts?: DirectoryContact[] } | DirectoryContact[]>('/api/v1/settings/directory', {
    method: 'PUT',
    body: JSON.stringify({ contacts }),
  });
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.contacts)) return res.contacts;
  return contacts;
};
