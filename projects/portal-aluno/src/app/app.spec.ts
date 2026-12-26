import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('Portal Aluno App', () => {
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ error: 'offline' }), { status: 503 })
    );

    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
  });

  it('should create the portal-aluno root component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should handle offline context resolution without crashing', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBeTruthy();
  });
});
