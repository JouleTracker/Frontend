import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IamStore } from './iam.store';
import { environment } from '../../../environments/environment';

describe('IamStore session bootstrap', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should discard legacy json-server non-JWT session tokens on startup', () => {
    localStorage.setItem(
      'jouletracker_session',
      JSON.stringify({ id: 1, name: 'Juan', email: 'juan@gmail.com', token: 'token-1', role: 'homeowner' })
    );

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    const store = TestBed.inject(IamStore);
    expect(store.isSignedIn()).toBe(false);
    expect(localStorage.getItem('jouletracker_session')).toBeNull();
  });

  it('should clear active plan to null when cancelling subscription even if backend returns starter + CANCELED', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI3In0.sig';
    localStorage.setItem(
      'jouletracker_session',
      JSON.stringify({
        id: 7,
        name: 'Ana',
        email: 'ana@test.com',
        token: fakeJwt,
        role: 'homeowner',
        plan: 'plus'
      })
    );

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    const store = TestBed.inject(IamStore);
    const httpMock = TestBed.inject(HttpTestingController);

    // Flush bootstrap GET /users/7
    const userReq = httpMock.expectOne(`${environment.apiBaseUrl}${environment.usersEndpointPath}/7`);
    userReq.flush({ id: 7, email: 'ana@test.com', firstName: 'Ana', lastName: 'Perez', roles: ['ROLE_USER'] });

    // Flush bootstrap GET /subscriptions/me
    const subReq = httpMock.expectOne(`${environment.apiBaseUrl}${environment.subscriptionsEndpointPath}/me`);
    subReq.flush({
      userId: 7,
      plan: 'plus',
      planCode: 'PLUS',
      status: 'ACTIVE',
      currentPeriodStart: '2026-12-01T00:00:00Z',
      currentPeriodEnd: '2027-01-01T00:00:00Z'
    });

    expect(store.currentPlan()).toBe('plus');
    expect(store.hasActivePlan()).toBe(true);

    // Cancel plan
    store.cancelPlanSubscription().subscribe();
    const cancelReq = httpMock.expectOne(
      `${environment.apiBaseUrl}${environment.subscriptionsEndpointPath}/cancel`
    );
    expect(cancelReq.request.method).toBe('POST');
    cancelReq.flush({
      userId: 7,
      plan: 'starter',
      planCode: 'STARTER',
      status: 'CANCELED'
    });

    expect(store.currentPlan()).toBeNull();
    expect(store.hasActivePlan()).toBe(false);
    expect(store.isSubscriptionCancelled()).toBe(true);
    httpMock.verify();
  });

  it('should treat unbilled default STARTER from GET /subscriptions/me as no active plan for new users', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI3In0.sig';
    localStorage.setItem(
      'jouletracker_session',
      JSON.stringify({
        id: 9,
        name: 'Luis',
        email: 'luis@test.com',
        token: fakeJwt,
        role: 'homeowner',
        plan: null
      })
    );

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    const store = TestBed.inject(IamStore);
    const httpMock = TestBed.inject(HttpTestingController);

    const userReq = httpMock.expectOne(`${environment.apiBaseUrl}${environment.usersEndpointPath}/9`);
    userReq.flush({ id: 9, email: 'luis@test.com', firstName: 'Luis', lastName: 'Gomez', roles: ['ROLE_USER'] });

    const subReq = httpMock.expectOne(`${environment.apiBaseUrl}${environment.subscriptionsEndpointPath}/me`);
    subReq.flush({
      userId: 9,
      plan: 'starter',
      planCode: 'STARTER',
      status: 'ACTIVE',
      currentPeriodStart: null,
      currentPeriodEnd: null
    });

    expect(store.currentPlan()).toBeNull();
    expect(store.hasActivePlan()).toBe(false);
    httpMock.verify();
  });
});
