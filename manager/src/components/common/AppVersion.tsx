import React from 'react';
import { publicApiRequest } from '../../services/apiClient';

interface AppVersionResponse {
  version?: string;
  MOBILE_APP_VERSION?: string;
  manager?: { version?: string };
  factory?: { version?: string };
  sales?: { version?: string };
  mobile?: { version?: string };
}

const getStorageKey = (portal: string) => `reproutes_app_version_${portal}`;

export const AppVersion: React.FC<{ className?: string; portal?: string }> = ({
  className = '',
  portal = 'manager',
}) => {
  const [runtimeVersion, setRuntimeVersion] = React.useState<string>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return (
          localStorage.getItem(getStorageKey(portal)) ||
          localStorage.getItem('reproutes_app_version') ||
          ''
        );
      }
    } catch {
      // Fallback if localStorage is inaccessible
    }
    return '';
  });

  React.useEffect(() => {
    let active = true;
    void publicApiRequest<AppVersionResponse>('/api/v1/config/app-version')
      .then((config) => {
        if (!active || !config) return;
        const ver =
          (portal === 'manager'
            ? config.manager?.version
            : portal === 'factory'
            ? config.factory?.version
            : portal === 'sales'
            ? config.sales?.version
            : undefined) ||
          config.version ||
          '';

        if (ver) {
          const cleaned = ver.trim().replace(/^[vV]/, '');
          setRuntimeVersion(cleaned);
          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              localStorage.setItem(getStorageKey(portal), cleaned);
              localStorage.setItem('reproutes_app_version', cleaned);
            }
          } catch {
            // Ignore storage errors
          }
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [portal]);

  const portalVersion =
    portal === 'manager'
      ? import.meta.env.VITE_MANAGER_APP_VERSION
      : portal === 'factory'
      ? import.meta.env.VITE_FACTORY_APP_VERSION
      : portal === 'sales'
      ? import.meta.env.VITE_SALES_APP_VERSION
      : '';

  const raw =
    runtimeVersion ||
    portalVersion ||
    import.meta.env.VITE_APP_VERSION ||
    import.meta.env.APP_VERSION ||
    '19';

  const versionNumber =
    typeof raw === 'string'
      ? raw.trim().replace(/^[vV]/, '')
      : String(raw || '19').trim().replace(/^[vV]/, '');

  return (
    <span className={`inline-block font-bold tracking-tight ${className}`}>
      Version - {versionNumber || '19'}
    </span>
  );
};
