/**
 * Business Decode — Video 03: Costco Documentary
 * Verified FY 2024 Form 10-K Data & 13-Chapter Scene Architecture Contract.
 */

export interface VerifiedCostcoMetrics {
  reportingYear: string;
  fiscalYearEnd: string;
  source: string;
  netSalesMillions: number;
  membershipFeesMillions: number;
  totalRevenueMillions: number;
  merchandiseCostsMillions: number;
  sgaExpensesMillions: number;
  operatingIncomeMillions: number;
  netIncomeMillions: number;
  paidHouseholdMembersMillions: number;
  householdCardsMillions: number;
  totalCardholdersMillions: number;
  renewalRateUsCanadaPct: number;
  renewalRateWorldwidePct: number;
  warehousesTotal: number;
  warehousesUsPr: number;
  warehousesCanada: number;
  warehousesInternational: number;
  approximateSkuCount: number;
  goldStarFeeUsdSept2024: number;
  executiveFeeUsdSept2024: number;
}

export const VERIFIED_COSTCO_FY2024: VerifiedCostcoMetrics = {
  reportingYear: 'FY 2024',
  fiscalYearEnd: 'September 1, 2024 (52-week fiscal year)',
  source: 'Costco Wholesale Corporation Form 10-K (FY 2024, SEC Filing)',
  netSalesMillions: 249625,
  membershipFeesMillions: 4828,
  totalRevenueMillions: 254453,
  merchandiseCostsMillions: 222358,
  sgaExpensesMillions: 22810,
  operatingIncomeMillions: 9285,
  netIncomeMillions: 7367,
  paidHouseholdMembersMillions: 76.2,
  householdCardsMillions: 60.6,
  totalCardholdersMillions: 136.8,
  renewalRateUsCanadaPct: 92.9,
  renewalRateWorldwidePct: 90.5,
  warehousesTotal: 890,
  warehousesUsPr: 614,
  warehousesCanada: 108,
  warehousesInternational: 168,
  approximateSkuCount: 4000,
  goldStarFeeUsdSept2024: 65,
  executiveFeeUsdSept2024: 130,
};

export interface CostcoSectionSpec {
  sectionNumber: number;
  id: string;
  title: string;
  targetStartSec: number;
  targetEndSec: number;
  musicMood: string;
  visualWorld: string;
  kineticKeywords: string[];
}

export const COSTCO_13_SECTIONS: CostcoSectionSpec[] = [
  {
    sectionNumber: 1,
    id: 'scene_01',
    title: 'The Shocking Business Secret',
    targetStartSec: 0,
    targetEndSec: 20,
    musicMood: 'suspense_opening',
    visualWorld: 'warehouse_entrance_reveal',
    kineticKeywords: ['PAY TO SHOP?', 'ANNUAL MEMBERSHIP', 'THE BUSINESS SECRET'],
  },
  {
    sectionNumber: 2,
    id: 'scene_02',
    title: 'The Origin of Costco',
    targetStartSec: 20,
    targetEndSec: 70,
    musicMood: 'historical_storytelling',
    visualWorld: 'historical_timeline_map',
    kineticKeywords: ['THE BEGINNING', 'WAREHOUSE RETAIL', 'A DIFFERENT BUSINESS MODEL'],
  },
  {
    sectionNumber: 3,
    id: 'scene_03',
    title: 'Why Costco Charges Membership Fees',
    targetStartSec: 70,
    targetEndSec: 120,
    musicMood: 'curious_rhythmic',
    visualWorld: 'two_revenue_streams',
    kineticKeywords: ['TWO REVENUE STREAMS', 'MEMBERSHIP FEES', 'MERCHANDISE SALES'],
  },
  {
    sectionNumber: 4,
    id: 'scene_04',
    title: 'The Low-Markup Strategy',
    targetStartSec: 120,
    targetEndSec: 175,
    musicMood: 'analytical_pulse',
    visualWorld: 'split_screen_markup',
    kineticKeywords: ['LOW MARKUP', 'HIGH VALUE', 'ILLUSTRATIVE EXAMPLE'],
  },
  {
    sectionNumber: 5,
    id: 'scene_05',
    title: 'The Power of High Sales Volume',
    targetStartSec: 175,
    targetEndSec: 230,
    musicMood: 'energetic_operations',
    visualWorld: 'supply_chain_volume',
    kineticKeywords: ['LESS THAN 4,000 SKUS', 'MASSIVE VOLUME', 'PALLET TO CART'],
  },
  {
    sectionNumber: 6,
    id: 'scene_06',
    title: 'The Membership Revenue Reveal',
    targetStartSec: 230,
    targetEndSec: 290,
    musicMood: 'financial_reveal_tension',
    visualWorld: 'dark_spotlight_dashboard',
    kineticKeywords: ['$4.83B MEMBERSHIP FEES', '92.9% RENEWAL', 'FY 2024 FORM 10-K'],
  },
  {
    sectionNumber: 7,
    id: 'scene_07',
    title: 'The Customer Psychology',
    targetStartSec: 290,
    targetEndSec: 340,
    musicMood: 'warm_human_psychology',
    visualWorld: 'family_calendar_receipt',
    kineticKeywords: ['SUNK-COST ANCHOR', 'TREASURE HUNT', 'LOYALTY LOOP'],
  },
  {
    sectionNumber: 8,
    id: 'scene_08',
    title: 'The Costco Flywheel',
    targetStartSec: 340,
    targetEndSec: 390,
    musicMood: 'flywheel_momentum',
    visualWorld: 'eight_node_flywheel',
    kineticKeywords: ['THE FLYWHEEL', 'COMPOUNDING ADVANTAGE', 'SELF-REINFORCING'],
  },
  {
    sectionNumber: 9,
    id: 'scene_09',
    title: 'Where the Money Actually Goes',
    targetStartSec: 390,
    targetEndSec: 440,
    musicMood: 'focused_financial_analysis',
    visualWorld: 'receipt_to_waterfall',
    kineticKeywords: ['REVENUE IS NOT PROFIT', '$254.45B TO $7.37B', '2.9% NET MARGIN'],
  },
  {
    sectionNumber: 10,
    id: 'scene_10',
    title: 'Why Competitors Cannot Easily Copy Costco',
    targetStartSec: 440,
    targetEndSec: 490,
    musicMood: 'strategic_competitive',
    visualWorld: 'competitive_moat_matrix',
    kineticKeywords: ['KIRKLAND SIGNATURE', 'BUYER LEVERAGE', '$1.50 TRUST ANCHOR'],
  },
  {
    sectionNumber: 11,
    id: 'scene_11',
    title: 'The Risks and Challenges',
    targetStartSec: 490,
    targetEndSec: 540,
    musicMood: 'risk_tension',
    visualWorld: 'risk_dashboard_scenario',
    kineticKeywords: ['THIN MARGIN RISK', 'RENEWAL SENSITIVITY', 'HYPOTHETICAL STRESS TEST'],
  },
  {
    sectionNumber: 12,
    id: 'scene_12',
    title: 'The Final Business Lesson',
    targetStartSec: 540,
    targetEndSec: 580,
    musicMood: 'uplifting_takeaway',
    visualWorld: 'five_lesson_cards',
    kineticKeywords: ['DESIGN THE MODEL', 'ALIGN INCENTIVES', 'EARN RENEWALS'],
  },
  {
    sectionNumber: 13,
    id: 'scene_13',
    title: 'Business Decode Outro',
    targetStartSec: 580,
    targetEndSec: 600,
    musicMood: 'confident_conclusion',
    visualWorld: 'flywheel_to_bd_outro',
    kineticKeywords: ['BUSINESS DECODE', 'SUBSCRIBE', 'NEXT EPISODE'],
  },
];

export const COSTCO_FLYWHEEL_NODES = [
  'Low Prices',
  'Customer Value',
  'More Shopping Visits',
  'High Sales Volume',
  'Operational Efficiency',
  'Stronger Membership Value',
  'Membership Renewals',
  'Sustainable Business Model',
];
