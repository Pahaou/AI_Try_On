import { useSearchParams } from 'react-router-dom';

/** Bộ lọc nằm trên URL và trùng tên tham số của API, nên query chuyển thẳng sang API được. */
export function useUrlFilters(keys: string[]) {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams([...params].filter(([key, value]) => keys.includes(key) && value));

  /** Đổi bộ lọc thì về trang đầu. */
  const withParam = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    return next;
  };
  return { query, withParam, setFilter: (key: string, value: string) => setParams(withParam(key, value)) };
}

export type UrlFilters = ReturnType<typeof useUrlFilters>;
