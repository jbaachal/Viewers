import React from 'react';
import { IntegratedViewer } from './viewer/IntegratedViewer';

export default function getLayoutTemplateModule({ servicesManager, extensionManager }: any) {
  return [{
    name: 'integratedViewer',
    id: 'integratedViewer',
    component: (props: any) => {
      const DefaultLayout = extensionManager.getModuleEntry(
        '@ohif/extension-default.layoutTemplateModule.viewerLayout'
      )?.component;
      if (!DefaultLayout) throw new Error('The OHIF viewer layout is not available.');
      return <IntegratedViewer servicesManager={servicesManager}>
        <DefaultLayout {...props} />
      </IntegratedViewer>;
    },
  }];
}
