import { Types } from '@ohif/core';

import { id } from './id';
import getPanelModule from './getPanelModule';
import getCustomizationModule from './getCustomizationModule';
import getLayoutTemplateModule from './getLayoutTemplateModule';

export * from './dashboard/models';
export * from './dashboard/services';

const mswnhPacsExtension: Types.Extensions.Extension & {
  getLayoutTemplateModule: typeof getLayoutTemplateModule;
} = {
  id,

  getPanelModule,
  getCustomizationModule,
  getLayoutTemplateModule,
};

export default mswnhPacsExtension;
