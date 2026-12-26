import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fakeBaseQuery(),
  tagTypes: [
    'Profile',
    'Taxonomy',
    'Questions',
    'Imports',
    'Duplicates',
    'Practice',
    'Bookmarks',
    'DailyTask',
    'StudyPlan',
    'Tests',
    'Articles',
    'ArticleBookmarks',
    'Progress',
    'Reports',
    'Feedback',
  ],
  endpoints: () => ({}),
});
