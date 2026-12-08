import React from 'react';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'floating';
  appName?: string;
  langOverride?: string;
  alwaysShow?: boolean;
  hasMobileBottomNav?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = () => null;

export default PWAInstallButton;
