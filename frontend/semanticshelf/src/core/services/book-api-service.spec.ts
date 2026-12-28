import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookApiService } from './book-api-service';

describe('BookApiService', () => {
  let api: BookApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(BookApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the same origin and preserves the exact search and page', () => {
    api.searchBook('Licht & Bücher', 24, 6).subscribe();
    const request = http.expectOne(r => r.url === '/api/books/search');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('q')).toBe('Licht & Bücher');
    expect(request.request.params.get('offset')).toBe('24');
    expect(request.request.params.get('limit')).toBe('6');
    request.flush({ items: [], total: 0, offset: 24, limit: 6 });
  });

  it('loads details and the paged recommendations under /api', () => {
    api.getBookById(17).subscribe();
    http.expectOne({ method: 'GET', url: '/api/books/17' }).flush({ id: 17 });
    api.getBookByIdRelevant(17).subscribe(page => expect(page.total).toBeNull());
    http.expectOne({ method: 'GET', url: '/api/books/17/relevant' })
      .flush({ items: [], total: null, offset: 0, limit: 10 });
  });

  it('passes history in the POST body', () => {
    api.postBooksRelevant([1, 2]).subscribe();
    const request = http.expectOne({ method: 'POST', url: '/api/books/relevant' });
    expect(request.request.body).toEqual({ book_ids: [1, 2], offset: 0, limit: 12 });
    request.flush({ items: [], limit: 12, offset: 0, total: null });
  });
});
