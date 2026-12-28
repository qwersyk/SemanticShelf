import { PreviewBook } from './preview-book';

export interface BookListResponse {
  items: PreviewBook[];
  limit: number;
  offset: number;
  total: number | null;
}
