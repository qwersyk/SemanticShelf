import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreviewBookComponent } from './preview-book';

describe('PreviewBookComponent', () => {
  let component: PreviewBookComponent;
  let fixture: ComponentFixture<PreviewBookComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
      imports: [PreviewBookComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PreviewBookComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('book', {
      id: 17, title: 'Lesen', authors: [], year: null,
      language: null, cover_url: null, score: null,
    });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
