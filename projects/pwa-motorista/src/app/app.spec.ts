import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('PWA Motorista App', () => {
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    localStorage.clear();
    spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
    );

    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
  });

  afterEach(() => {
    fixture?.destroy();
    localStorage.clear();
  });

  it('should create the motorista root component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render login state cleanly when unauthenticated', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBeTruthy();
  });
});
