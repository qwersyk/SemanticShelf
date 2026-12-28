import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { BookSite } from './book-site';
import { NotFound } from '../not-found/not-found';

describe('BookSite', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'book/:id', component: BookSite }, { path: '404', component: NotFound }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify();
  });

  it('cancels stale requests and keeps book details if recommendations fail', async () => {
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/book/1');
    const first = http.expectOne('/api/books/1');
    const component = await harness.navigateByUrl('/book/2', BookSite);
    expect(first.cancelled).toBe(true);
    http.expectOne('/api/books/2').flush({ id: 2, title: 'Lesen', authors: [] });
    const details = http.expectOne('/api/books/relevant');
    expect(details.request.body.book_ids).toEqual([2]);
    details.flush({}, { status: 503, statusText: 'Unavailable' });
    expect(component.book()?.id).toBe(2);
    expect(component.isLoading()).toBe(false);
    expect(component.error()).toContain('Empfehlungen');
  });

  it('does not send a temporary failure to the missing book route', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/book/3', BookSite);
    TestBed.inject(HttpTestingController).expectOne('/api/books/3')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    expect(component.error()).toContain('Buch');
    expect(TestBed.inject(Router).url).toBe('/book/3');
  });
});
