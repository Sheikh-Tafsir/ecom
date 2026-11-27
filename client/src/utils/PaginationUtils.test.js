import { describe, expect, it, vi } from 'vitest';
import {
  ALL_SELECTED,
  FIRST_PAGE,
  getQueryString,
  getSelectValue,
  normalizeQuery,
  redirectWhenInvalidPage,
  updateQueryWhenParamChange,
} from './PaginationUtils';

describe('PaginationUtils', () => {
  it('getQueryString strips empty/null/undefined values and builds query string', () => {
    expect(getQueryString({ page: 2, search: 'phone', empty: '', nil: null, undef: undefined })).toBe(
      '?page=2&search=phone'
    );
    expect(getQueryString({ empty: '', nil: null })).toBe('');
  });

  it('normalizeQuery clamps invalid page/size, falls back disallowed sort, and keeps extra filters', () => {
    const allowed = ['createdAt', 'price'];
    expect(normalizeQuery({ page: 0, size: 999, sort: 'hacked,ASC', search: 'shoe' }, allowed)).toEqual({
      page: 1,
      size: 24,
      sort: 'createdAt,DESC',
      search: 'shoe',
    });

    expect(normalizeQuery({ page: 3, size: 10, sort: 'price,ASC' }, allowed)).toEqual({
      page: 3,
      size: 10,
      sort: 'price,ASC',
    });
  });

  it('redirectWhenInvalidPage navigates back to first page only when page exceeds bounds', () => {
    const navigate = vi.fn();
    redirectWhenInvalidPage({
      page: 5,
      totalPages: 3,
      navigate,
      queryParams: { page: '5', search: 'hat' },
    });
    expect(navigate).toHaveBeenCalledWith(`?page=${FIRST_PAGE}&search=hat`, { replace: true });

    navigate.mockClear();
    redirectWhenInvalidPage({ page: 2, totalPages: 3, navigate, queryParams: { page: '2' } });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('updateQueryWhenParamChange resets to page 1 and drops ALL_SELECTED / empty params', () => {
    const navigate = vi.fn();
    updateQueryWhenParamChange({
      queryParams: { page: '4', category: 'books', search: 'react' },
      newParams: { category: ALL_SELECTED, search: '' },
      navigate,
    });
    expect(navigate).toHaveBeenCalledWith(`?page=${FIRST_PAGE}`, { replace: true });
  });

  it('getSelectValue defaults nullish to ALL_SELECTED', () => {
    expect(getSelectValue(null)).toBe(ALL_SELECTED);
    expect(getSelectValue(undefined)).toBe(ALL_SELECTED);
    expect(getSelectValue('books')).toBe('books');
  });
});
