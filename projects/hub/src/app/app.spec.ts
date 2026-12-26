import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('Hub App', () => {
  let fixture: ComponentFixture<App>;

  beforeEach(async () => {
    spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ ok: false }), { status: 503 })
    );

    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
  });

  it('should create the hub root component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should finish loading cleanly when hub status fails offline', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toBeTruthy();
  });
});
