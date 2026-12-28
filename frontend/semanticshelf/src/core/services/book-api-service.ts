import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Book } from '../models/book.model';
import { BookListResponse } from '../models/book-list-response';

@Injectable({ providedIn: 'root' })
export class BookApiService {
  private readonly http = inject(HttpClient);
  private readonly books = '/api/books';

  searchBook(query: string, offset = 0, limit = 12) {
    return this.http.get<BookListResponse>(this.books + '/search', {
      params: { q: query, offset, limit },
    });
  }

  getBookById(id: number) {
    return this.http.get<Book>(this.books + '/' + id);
  }

  getBookByIdRelevant(id: number) {
    return this.http.get<BookListResponse>(this.books + '/' + id + '/relevant');
  }

  postBooksRelevant(bookIds: number[], offset = 0, limit = 12) {
    return this.http.post<BookListResponse>(this.books + '/relevant', {
      book_ids: bookIds,
      offset,
      limit,
    });
  }
}
