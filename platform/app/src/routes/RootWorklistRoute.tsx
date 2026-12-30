import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppConfig } from '@state';

import DataSourceWrapper from './DataSourceWrapper';
import { resolveLoginRedirect } from '../utils/resolveLoginRedirect';

/** Apply the configured landing page even when the user is already signed in. */
export default function RootWorklistRoute(props: withAppTypes) {
  const [config] = useAppConfig();
  const location = useLocation();
  const target = resolveLoginRedirect(location.pathname, location.search, config.defaultLoginRedirectPath);

  if (target.pathname !== location.pathname) {
    return <Navigate to={target} replace />;
  }

  return <DataSourceWrapper {...props} />;
}
