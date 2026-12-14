import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fakeBaseQuery(),
  tagTypes: ['Profile', 'Taxonomy', 'Questions', 'Imports', 'DailyTask', 'StudyPlan', 'Tests', 'Articles'],
  endpoints: () => ({}),
});
