import { TestBed } from '@angular/core/testing';
import { BookComponent } from './book';
import { Book } from '../../core/models/book.model';

const example: Book = {
  id: 17, title: 'Lesen', authors: ['Autor'], year: null, language: 'de',
  cover_url: null, score: null, isbn13: null, publisher: null, pages: null,
  description: 'Eine Beschreibung', description_basis: 'source_backed',
};

describe('Book details', () => {
  it('displays a verified catalogue description', () => {
    const fixture = TestBed.createComponent(BookComponent);
    fixture.componentRef.setInput('book', example);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain(example.title);
    expect(fixture.nativeElement.textContent).toContain(example.description);
  });

  it('keeps unreviewed annotations out of the public page', () => {
    const fixture = TestBed.createComponent(BookComponent);
    fixture.componentRef.setInput('book', { ...example, description_needs_review: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(example.description);
  });
});
