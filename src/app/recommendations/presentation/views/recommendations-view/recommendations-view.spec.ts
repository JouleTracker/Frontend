import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { RecommendationsViewComponent } from './recommendations-view';
import { RecommendationsStore } from '../../../application/recommendations.store';
import { IamStore } from '../../../../iam/application/iam.store';

describe('RecommendationsViewComponent', () => {
  let component: RecommendationsViewComponent;
  let fixture: ComponentFixture<RecommendationsViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecommendationsViewComponent],
      providers: [
        provideTranslateService(),
        {
          provide: RecommendationsStore,
          useValue: {
            loadAll: () => {},
            setCategory: () => {},
            setImpact: () => {},
            setSort: () => {},
            toggleCompleted: () => {},
            selectedCategory: signal('Todas'),
            selectedImpact: signal<'all' | 'high' | 'medium' | 'low'>('all'),
            availableCategories: signal(['Todas']),
            filteredRecommendations: signal([]),
            metrics: signal({
              potentialSavings: 'S/ 0.00',
              estimatedReduction: '0%',
              co2Avoided: '0 Kg',
              activeCount: 0,
            }),
            isLoading: signal(false),
            errorMessage: signal(null),
          },
        },
        {
          provide: IamStore,
          useValue: {
            hasPlusAccess: signal(true),
            currentPlan: signal('plus'),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RecommendationsViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
