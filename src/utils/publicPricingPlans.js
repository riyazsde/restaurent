// The public endpoint currently exposes this test record without a publication status.
const QUARANTINED_PUBLIC_PLAN_IDS = new Set(['16']);

export const filterPublicPricingPlans = (plans) => {
  if (!Array.isArray(plans)) return [];

  return plans.filter((plan) => {
    const planId = plan?.Admin_Plan_id ?? plan?.admin_plan_id ?? plan?.id;
    return planId == null || !QUARANTINED_PUBLIC_PLAN_IDS.has(String(planId));
  });
};
