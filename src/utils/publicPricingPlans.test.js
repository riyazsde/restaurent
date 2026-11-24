import { filterPublicPricingPlans } from './publicPricingPlans';

describe('filterPublicPricingPlans', () => {
  test('hides the quarantined plan while preserving other public plans', () => {
    const plans = [
      { Admin_Plan_id: 16, PlanName: 'Test plan' },
      { Admin_Plan_id: 4, PlanName: 'Starter + HW' }
    ];

    expect(filterPublicPricingPlans(plans)).toEqual([plans[1]]);
  });

  test('handles alternate plan ID casing and non-array responses', () => {
    expect(filterPublicPricingPlans([{ admin_plan_id: '16' }])).toEqual([]);
    expect(filterPublicPricingPlans(null)).toEqual([]);
  });
});
