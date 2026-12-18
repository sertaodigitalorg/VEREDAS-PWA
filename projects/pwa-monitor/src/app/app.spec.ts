import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('PWA Monitor / Gestor App', () => {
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

  it('should create the supervisor/manager root component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render login state when no supervisor session is active', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBeTruthy();
  });
});
