import { configuredDataSource } from '@/config/dataSource'
import { apiAdapter } from './apiAdapter'
import { mockAdapter } from './mockAdapter'
import { pagesDemoAdapter } from './pagesDemoAdapter'
import { processedAdapter } from './processedAdapter'

/** 数据源选择只发生在组合根；业务页面无需判断 mock、processed 或 API。 */
export const dataAdapter =
  import.meta.env.MODE === 'pages-demo'
    ? pagesDemoAdapter
    : configuredDataSource === 'api'
      ? apiAdapter
      : configuredDataSource === 'mock'
        ? mockAdapter
        : processedAdapter

export { apiAdapter, createApiAdapter } from './apiAdapter'
export { mockAdapter } from './mockAdapter'
export { pagesDemoAdapter } from './pagesDemoAdapter'
export { processedAdapter } from './processedAdapter'
export type {
  AdapterEmptyResult,
  AdapterOfflineResult,
  AdapterReadyResult,
  AdapterResult,
  DataAdapter,
} from './dataAdapter'
