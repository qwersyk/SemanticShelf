import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs';
import { PreviewBook } from '../../core/models/preview-book';
import { Book } from '../../core/models/book.model';
import { BookComponent } from '../book/book';
import { BookApiService } from '../../core/services/book-api-service';
import { PreviewBookComponent } from '../preview-book/preview-book';

@Component({
  selector: 'app-book-site',
  imports: [BookComponent, PreviewBookComponent],
  templateUrl: './book-site.html',
  styleUrl: './book-site.scss',
})
export class BookSite {
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly book = signal<Book | null>(null);
  readonly recommendedBooks = signal<PreviewBook[]>([]);
  private readonly router = inject(Router);
  private readonly api = inject(BookApiService);

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(
      map(params => params.get('id')),
      distinctUntilChanged(),
      switchMap(value => {
        if (!value || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
          void this.router.navigate(['/404'], { replaceUrl: true });
          return EMPTY;
        }
        const id = Number(value);
        this.book.set(null);
        this.recommendedBooks.set([]);
        this.isLoading.set(true);
        this.error.set('');
        window.scrollTo(0, 0);
        return this.api.getBookById(id).pipe(
          tap(book => this.book.set(book)),
          switchMap(() => this.api.postBooksRelevant([id])),
          catchError(err => {
            this.isLoading.set(false);
            if (!this.book() && err.status === 404) {
              void this.router.navigate(['/404'], { replaceUrl: true });
            } else {
              this.error.set(this.book()
                ? 'Die Empfehlungen konnten nicht geladen werden.'
                : 'Das Buch konnte nicht geladen werden. Bitte versuche es erneut.');
            }
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(page => {
      this.recommendedBooks.set(page.items);
      this.isLoading.set(false);
    });
  }

  back() {
    void this.router.navigate(['/']);
  }
}
