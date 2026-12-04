import { httpApi, type AdminApi } from './client';
import { mockApi } from './mock';

export const apiMode = import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock';

export const api: AdminApi = apiMode === 'http' ? httpApi : mockApi;

export * from './types';
export { ApiError, type TradeFilter } from './client';
