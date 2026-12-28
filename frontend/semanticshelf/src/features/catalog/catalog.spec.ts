import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Catalog } from './catalog';

describe('Catalog', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '', component: Catalog }, { path: 'search/:q', component: Catalog }]),
      ],
    });
  });

  it('requests the homepage immediately and searches once per navigation', async () => {
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/');
    const page = { items: [], limit: 12, offset: 0, total: null };
    http.expectOne({ method: 'POST', url: '/api/books/relevant' }).flush(page);
    const catalog = await harness.navigateByUrl('/search/B%C3%BCcher', Catalog);
    expect(catalog.query()).toBe('Bücher');
    const previous = http.expectOne(r => r.params.get('q') === 'Bücher');
    await harness.navigateByUrl('/search/Roman', Catalog);
    expect(previous.cancelled).toBe(true);
    http.expectOne(r => r.params.get('q') === 'Roman').flush({ ...page, total: 0 });
    expect(catalog.isLoading()).toBe(false);
    expect(catalog.hasMore()).toBe(false);
    http.verify();
  });
});
