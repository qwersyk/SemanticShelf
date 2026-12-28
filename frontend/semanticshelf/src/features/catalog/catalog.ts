import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, map, Subscription } from 'rxjs';
import { BookApiService } from '../../core/services/book-api-service';
import { PreviewBook } from '../../core/models/preview-book';
import { PreviewBookComponent } from '../preview-book/preview-book';
import { HistoryService } from '../../core/services/history';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [PreviewBookComponent],
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
})
export class Catalog {
  private readonly api = inject(BookApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly history = inject(HistoryService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  private activeQuery = '';

  readonly books = signal<PreviewBook[]>([]);
  readonly isLoading = signal(false);
  readonly isSearchPage = signal(false);
  readonly hasMore = signal(false);
  readonly error = signal('');
  readonly query = signal('');

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('q')?.trim() ?? ''),
      distinctUntilChanged(),
      takeUntilDestroyed(),
    ).subscribe(query => {
      this.query.set(query);
      this.activeQuery = query;
      this.isSearchPage.set(Boolean(query));
      this.books.set([]);
      this.hasMore.set(false);
      this.load(0);
    });
  }

  private load(offset: number) {
    this.request?.unsubscribe();
    this.error.set('');
    this.isLoading.set(true);
    const response = this.activeQuery
      ? this.api.searchBook(this.activeQuery, offset)
      : this.api.postBooksRelevant(this.history.getBooks());
    this.request = response.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => {
        this.books.update(current => offset ? [...current, ...page.items] : page.items);
        this.hasMore.set(page.total !== null && page.items.length > 0 && this.books().length < page.total);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set('Die Bücher konnten nicht geladen werden. Bitte versuche es erneut.');
        this.isLoading.set(false);
      },
    });
  }

  goToSearch() {
    const query = this.query().trim();
    if (!query) return;
    if (query === this.activeQuery) {
      if (!this.isLoading()) this.load(0);
      return;
    }
    void this.router.navigate(['/search', query]);
  }

  loadMoreBooks() {
    if (this.hasMore() && !this.isLoading()) this.load(this.books().length);
  }

  back() {
    void this.router.navigate(['/']);
  }
}
