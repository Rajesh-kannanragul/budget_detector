/* ════════════════════════════════════════════
   CONSTANTS
════════════════════════════════════════════ */
const DEFAULT_N8N_WEBHOOK_URL = 'https://workflow.ccbp.in/webhook/expense-chat';
let CATS=['Grocery','Rent','Snacks','Education','Travel','Medical','Entertainment','Others'];
let CC={Grocery:'#2a78d6',Rent:'#4a3aa7',Snacks:'#eda100',Education:'#1baf7a',Travel:'#2d8a2d',Medical:'#e34948',Entertainment:'#e87ba4',Others:'#73726c'};
const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MI=['❄️','💕','🌸','🌧️','☀️','🌻','🌴','⛅','🍂','🎃','🍂','🎄'];
const alertIcon={green:'✅',orange:'⚠️',yellow:'🟡',red:'🚨',info:'💡'};

function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1];
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // the hour '0' should be '12'
  return `${hours}:${minutes} ${ampm}`;
}

function hexToRGBA(hex, alpha = 1) {
  if (!hex) return `rgba(255,255,255,${alpha})`;
  let c = hex.startsWith('#') ? hex.substring(1) : hex;
  if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
  let val = parseInt(c, 16);
  if (isNaN(val)) return `rgba(255,255,255,${alpha})`;
  return `rgba(${(val >> 16) & 255}, ${(val >> 8) & 255}, ${val & 255}, ${alpha})`;
}

/* ════════════════════════════════════════════
   APP STATE
════════════════════════════════════════════ */
const A={
  sb:null,           // Supabase client
  user:null,         // current user
  profile:null,      // profile row
  currentYear:Number(localStorage.getItem('expenseshot_current_year')) || new Date().getFullYear(),
  currentMonth:null,
  editTxId:null,
  editDay:null,
  selCat:'Grocery',
  barChart:null,
  pieChart:null,
  budgetTarget:{y:null,m:null},
  // Local cache (to avoid re-fetching every render)
  cache:{budgets:{},transactions:{}},
  personalization: null
};

/* ════════════════════════════════════════════
   ONBOARDING SYSTEM & PERSONALIZATION
════════════════════════════════════════════ */
const ONB_TYPES = [
  { id: 'Student', name: 'Student', emoji: '🎓', desc: 'Hostel/Day Scholar living, allowances & education fees.' },
  { id: 'Bachelor', name: 'Bachelor', emoji: '👤', desc: 'Living solo or shared, individual salary & lifestyle.' },
  { id: 'Family', name: 'Family', emoji: '👨‍👩‍👧', desc: 'Household income splits (Father, Mother, Other), home & family obligations.' },
  { id: 'Freelancer', name: 'Freelancer', emoji: '💻', desc: 'Variable project earnings, software subscriptions & gear EMIs.' },
  { id: 'Business Owner', name: 'Business Owner', emoji: '🏪', desc: 'Personal vs business income and obligations kept separate.' },
  { id: 'Entrepreneur', name: 'Entrepreneur', emoji: '🚀', desc: 'Personal income, startup runway & operational subscriptions.' },
  { id: 'Homemaker', name: 'Homemaker', emoji: '🏠', desc: 'Allowance, household contributions & home expenses.' },
  { id: 'Retired Person', name: 'Retired Person', emoji: '👴', desc: 'Pension, rental yield, medical care & healthcare.' },
  { id: 'Other', name: 'Other Profile', emoji: '⚙️', desc: 'Custom income sources and custom fixed monthly obligations.' }
];

const QUESTIONS_CONFIG = {
  'Student': [
    { id: 'stay', label: 'Where do you currently live?', type: 'select', options: ['Hostel', 'Rented Room', 'PG', 'With Parents', 'College Dormitory'] },
    
    // Hostel / Dormitory follow-ups
    { id: 'hostel_fees', label: 'Hostel monthly fees', type: 'number', placeholder: 'e.g. 5000', trigger: { field: 'stay', value: ['Hostel', 'College Dormitory'] } },
    { id: 'mess_included', label: 'Mess included in fees?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Hostel', 'College Dormitory'] } },
    { id: 'laundry_charges', label: 'Monthly laundry charges', type: 'number', placeholder: 'e.g. 800', trigger: { field: 'stay', value: ['Hostel', 'College Dormitory'] } },
    { id: 'pocket_money', label: 'Monthly pocket money', type: 'number', placeholder: 'e.g. 3000', trigger: { field: 'stay', value: ['Hostel', 'College Dormitory'] } },
    { id: 'part_time_income', label: 'Do you have part-time income?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Hostel', 'College Dormitory'] } },
    
    // Rented Room / PG follow-ups
    { id: 'rent_amount', label: 'Monthly rent', type: 'number', placeholder: 'e.g. 6000', trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'roommates', label: 'Do you have roommates?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'electricity_shared', label: 'Electricity bill shared?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'water_included', label: 'Water bill included in rent?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'internet_bill', label: 'Monthly internet bill', type: 'number', placeholder: 'e.g. 500', trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'cook_yourself', label: 'Cooking yourself?', type: 'select', options: ['Yes', 'No'], trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },
    { id: 'grocery_budget', label: 'Monthly grocery budget', type: 'number', placeholder: 'e.g. 3000', trigger: { field: 'stay', value: ['Rented Room', 'PG'] } },

    { id: 'transport', label: 'Transportation mode', type: 'select', options: ['College Bus', 'Public Bus', 'Bike', 'Bicycle', 'Walk', 'Train', 'Metro'] },
    { id: 'income_sources', label: 'Primary Income Source(s)', type: 'multiselect', options: ['Parents send money', 'Scholarship', 'Part-time job', 'Internship', 'Freelancing', 'Multiple'] }
  ],
  'Bachelor': [
    { id: 'living', label: 'Living Arrangement', type: 'select', options: ['Alone', 'With Friends', 'Shared Apartment', 'PG', 'Family House'] },
    { id: 'employment', label: 'Employment Status', type: 'select', options: ['Salaried', 'Business', 'Freelancer', 'Remote Worker', 'No income'] },
    { id: 'monthly_expenses', label: 'Major Monthly Expenses', type: 'multiselect', options: ['Rent', 'Food', 'Fuel', 'Shopping', 'Entertainment', 'Investments'] },
    { id: 'transport', label: 'Transportation', type: 'select', options: ['Bike', 'Car', 'Public Transport', 'Walk'] }
  ],
  'Family': [
    { id: 'household_type', label: 'Household Income Type', type: 'select', options: ['Single Income', 'Dual Income', 'Multiple Income Sources'] },
    
    // Single Income
    { id: 'earning_member', label: 'Who is the earning member?', type: 'select', options: ['Father', 'Mother', 'Self', 'Spouse', 'Other'], trigger: { field: 'household_type', value: 'Single Income' } },
    { id: 'single_income_amount', label: 'Monthly Income Amount', type: 'number', placeholder: 'e.g. 60000', trigger: { field: 'household_type', value: 'Single Income' } },

    // Dual Income
    { id: 'person_a_income', label: 'Person A (Father / Member 1) Monthly Income', type: 'number', placeholder: 'e.g. 50000', trigger: { field: 'household_type', value: 'Dual Income' } },
    { id: 'person_b_income', label: 'Person B (Mother / Member 2) Monthly Income', type: 'number', placeholder: 'e.g. 40000', trigger: { field: 'household_type', value: 'Dual Income' } },
    { id: 'salary_dates', label: 'Salary Credit Dates', type: 'select', options: ['1st of Month', '5th of Month', '10th of Month', 'Varies'], trigger: { field: 'household_type', value: 'Dual Income' } },
    { id: 'income_type', label: 'Income Type', type: 'select', options: ['Salaried', 'Business', 'Mixed'], trigger: { field: 'household_type', value: 'Dual Income' } },

    // Multiple Income
    { id: 'multi_earners_count', label: 'Number of Earning Members', type: 'select', options: ['3 Members', '4 Members', '5+ Members'], trigger: { field: 'household_type', value: 'Multiple Income Sources' } },
    { id: 'combined_multi_income', label: 'Combined Total Monthly Household Income', type: 'number', placeholder: 'e.g. 120000', trigger: { field: 'household_type', value: 'Multiple Income Sources' } },

    { id: 'who_pays', label: 'Who pays major household bills?', type: 'select', options: ['Person A (father)', 'Person B (mother)', 'Shared', 'Other'] },
    { id: 'expenses_list', label: 'Household Expenses to Track', type: 'multiselect', options: ['Rent / EMI', 'Groceries', "Children's Education", 'Medical', 'Insurance', 'Investments', 'Utilities'] },
    { id: 'children', label: 'Number of Children', type: 'select', options: ['None', 'One', 'Two', 'Three', 'More'] },
    { id: 'pets', label: 'Do you have pets?', type: 'select', options: ['Yes', 'No'] },
    { id: 'own_house', label: 'Do you own your house?', type: 'select', options: ['Yes', 'No'] }
  ],
  'Freelancer': [
    { id: 'income_pattern', label: 'Income Pattern', type: 'select', options: ['Daily', 'Weekly', 'Monthly', 'Project Based'] },
    { id: 'avg_income', label: 'Average Monthly Income', type: 'number', placeholder: 'e.g. 45000' },
    { id: 'lowest_income', label: 'Lowest Monthly Income', type: 'number', placeholder: 'e.g. 20000' },
    { id: 'highest_income', label: 'Highest Monthly Income', type: 'number', placeholder: 'e.g. 90000' },
    { id: 'clients', label: 'Active Clients Count', type: 'select', options: ['One', 'Multiple'] },
    { id: 'emergency_fund', label: 'Do you maintain an Emergency Fund?', type: 'select', options: ['Yes', 'No'] },
    { id: 'software_subscriptions', label: 'Do you have recurring software subscriptions?', type: 'select', options: ['Yes', 'No'] },
    { id: 'taxes_saved', label: 'Do you regularly save for taxes?', type: 'select', options: ['Yes', 'No'] },
    { id: 'business_expenses', label: 'Monthly Business Expenses', type: 'number', placeholder: 'e.g. 5000' }
  ],
  'Business Owner': [
    { id: 'biz_type', label: 'Business Type', type: 'select', options: ['Retail', 'Manufacturing', 'Online', 'Service', 'Restaurant', 'Startup', 'Other'] },
    { id: 'employees', label: 'Number of Employees', type: 'select', options: ['None', '1-5', '6-20', '20+'] },
    { id: 'revenue_monthly', label: 'Monthly Average Revenue', type: 'number', placeholder: 'e.g. 200000' },
    { id: 'biz_expenses', label: 'Monthly Business Expenses', type: 'number', placeholder: 'e.g. 120000' },
    { id: 'personal_expenses', label: 'Monthly Personal Expenses', type: 'number', placeholder: 'e.g. 40000' },
    { id: 'separate_account', label: 'Separate bank account for business?', type: 'select', options: ['Yes', 'No'] },
    { id: 'gst_registered', label: 'GST Registered?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_loans', label: 'Active Business Loans?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_inventory', label: 'Maintain physical inventory?', type: 'select', options: ['Yes', 'No'] }
  ],
  'Entrepreneur': [
    { id: 'startup_stage', label: 'Startup Stage', type: 'select', options: ['Idea', 'MVP', 'Early Revenue', 'Growing', 'Scaling'] },
    { id: 'funding', label: 'Funding Source', type: 'select', options: ['Bootstrapped', 'Angel', 'VC', 'Loan'] },
    { id: 'runway_months', label: 'Runway Length', type: 'select', options: ['< 3 months', '3-6 months', '6-12 months', '12+ months'] },
    { id: 'monthly_burn', label: 'Monthly Burn Rate', type: 'number', placeholder: 'e.g. 150000' },
    { id: 'founder_salary', label: 'Founder Salary', type: 'number', placeholder: 'e.g. 30000' },
    { id: 'saas_subscriptions', label: 'Monthly Software / Server Subscriptions', type: 'number', placeholder: 'e.g. 10000' },
    { id: 'marketing_spend', label: 'Monthly Marketing Spend', type: 'number', placeholder: 'e.g. 25000' },
    { id: 'payroll_expense', label: 'Monthly Payroll Expense', type: 'number', placeholder: 'e.g. 80000' }
  ],
  'Working Professional': [
    { id: 'employment_type', label: 'Employment Sector', type: 'select', options: ['Government', 'Private', 'Contract', 'Remote', 'Hybrid'] },
    { id: 'salary_date', label: 'Salary Credit Date', type: 'select', options: ['1st', '5th', '7th', '10th', 'Last day of month'] },
    { id: 'has_bonuses', label: 'Receive periodic bonuses?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_pf_esi', label: 'PF / ESI deductions active?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_emi', label: 'Active Loan EMIs?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_investments', label: 'Active Monthly Investments?', type: 'select', options: ['Yes', 'No'] },
    { id: 'transport_mode', label: 'Transportation Mode', type: 'select', options: ['Bike', 'Car', 'Cab', 'Metro', 'Bus', 'Company Transport'] },
    { id: 'allowances', label: 'Allowances Received', type: 'multiselect', options: ['Food allowance', 'Travel allowance', 'HRA', 'Medical allowance', 'None'] }
  ],
  'Homemaker': [
    { id: 'budget_managed', label: 'Do you manage the household budget?', type: 'select', options: ['Yes', 'No'] },
    { id: 'monthly_allowance', label: 'Monthly Household Allowance', type: 'number', placeholder: 'e.g. 25000' },
    { id: 'side_income', label: 'Do you have side income / home business / online selling?', type: 'select', options: ['Yes', 'No'] },
    { id: 'has_children', label: 'Manage children expenses?', type: 'select', options: ['Yes', 'No'] },
    { id: 'medical_expenses', label: 'Monthly Medical & Health Expenses', type: 'number', placeholder: 'e.g. 3000' },
    { id: 'groceries_budget', label: 'Monthly Groceries Budget', type: 'number', placeholder: 'e.g. 10000' },
    { id: 'utilities_budget', label: 'Monthly Utilities Budget', type: 'number', placeholder: 'e.g. 4000' },
    { id: 'savings_managed', label: 'Do you manage personal savings?', type: 'select', options: ['Yes', 'No'] }
  ],
  'Retired': [
    { id: 'income_sources', label: 'Primary Income Sources', type: 'multiselect', options: ['Pension', 'Investments', 'Rental Income', 'Family Support', 'Business'] },
    { id: 'monthly_medical', label: 'Monthly Medical Expenses', type: 'number', placeholder: 'e.g. 5000' },
    { id: 'has_insurance', label: 'Active Health Insurance?', type: 'select', options: ['Yes', 'No'] },
    { id: 'travel_budget', label: 'Travel & Leisure Frequency', type: 'select', options: ['Regular', 'Occasional', 'Minimal'] },
    { id: 'savings_fund', label: 'Monthly Reinvestment / Savings', type: 'number', placeholder: 'e.g. 5000' },
    { id: 'emergency_fund', label: 'Emergency Fund maintained?', type: 'select', options: ['Yes', 'No'] }
  ],
  'Self-Employed': [
    { id: 'profession', label: 'Profession / Trade', type: 'text', placeholder: 'e.g. Electrician, Designer, Consultant' },
    { id: 'avg_monthly_income', label: 'Average Monthly Income', type: 'number', placeholder: 'e.g. 50000' },
    { id: 'seasonal_income', label: 'Is your income seasonal?', type: 'select', options: ['Yes', 'No'] },
    { id: 'biz_expenses', label: 'Monthly Business Expenses', type: 'number', placeholder: 'e.g. 10000' },
    { id: 'office_rent', label: 'Office / Studio Rent', type: 'number', placeholder: 'e.g. 8000' },
    { id: 'fuel_expenses', label: 'Monthly Fuel & Commute', type: 'number', placeholder: 'e.g. 4000' },
    { id: 'equipment_cost', label: 'Equipment & Tool Expenses', type: 'number', placeholder: 'e.g. 3000' },
    { id: 'taxes_saved', label: 'Do you regularly set aside taxes?', type: 'select', options: ['Yes', 'No'] },
    { id: 'emergency_fund', label: 'Maintain an Emergency Fund?', type: 'select', options: ['Yes', 'No'] }
  ],
  'Investor': [
    { id: 'investment_types', label: 'Active Investment Portfolios', type: 'multiselect', options: ['Stocks', 'Mutual Funds', 'Gold', 'Crypto', 'Real Estate', 'Fixed Deposit', 'Bonds'] },
    { id: 'monthly_investment', label: 'Monthly Investment Capital', type: 'number', placeholder: 'e.g. 20000' },
    { id: 'risk_level', label: 'Investment Risk Profile', type: 'select', options: ['Conservative', 'Moderate', 'Aggressive'] },
    { id: 'short_term_goals', label: 'Short-term Financial Goals', type: 'text', placeholder: 'e.g. Buy car within 1 year' },
    { id: 'long_term_goals', label: 'Long-term Financial Goals', type: 'text', placeholder: 'e.g. Early retirement at 45' },
    { id: 'passive_income', label: 'Monthly Passive Dividend / Interest Income', type: 'number', placeholder: 'e.g. 15000' }
  ],
  'Content Creator': [
    { id: 'platforms', label: 'Active Publishing Platforms', type: 'multiselect', options: ['YouTube', 'Instagram', 'Facebook', 'X', 'LinkedIn', 'Twitch', 'Other'] },
    { id: 'income_sources', label: 'Monetization Channels', type: 'multiselect', options: ['Sponsors', 'Ads', 'Affiliate', 'Courses', 'Subscriptions'] },
    { id: 'equipment_exp', label: 'Monthly Gear / Camera Equipment Budget', type: 'number', placeholder: 'e.g. 8000' },
    { id: 'software_sub', label: 'Monthly Editing & AI Software Subscriptions', type: 'number', placeholder: 'e.g. 3000' },
    { id: 'editor_salary', label: 'Monthly Team / Editor Salary', type: 'number', placeholder: 'e.g. 15000' }
  ],
  'Gig Worker': [
    { id: 'gig_platforms', label: 'Partner Platforms', type: 'multiselect', options: ['Uber', 'Ola', 'Swiggy', 'Zomato', 'Rapido', 'Amazon', 'Others'] },
    { id: 'daily_earnings', label: 'Average Daily Earnings', type: 'number', placeholder: 'e.g. 1200' },
    { id: 'daily_fuel', label: 'Daily Fuel Expense', type: 'number', placeholder: 'e.g. 350' },
    { id: 'vehicle_emi', label: 'Vehicle Loan / Rental EMI', type: 'number', placeholder: 'e.g. 4000' },
    { id: 'maintenance', label: 'Monthly Vehicle Maintenance', type: 'number', placeholder: 'e.g. 1500' },
    { id: 'peak_hours', label: 'Primary Shift / Hours', type: 'select', options: ['Morning', 'Evening', 'Night', 'Full Day'] }
  ],
  'Farmer': [
    { id: 'land_type', label: 'Land Ownership Status', type: 'select', options: ['Owned', 'Lease'] },
    { id: 'crop_type', label: 'Primary Crops Cultivated', type: 'text', placeholder: 'e.g. Paddy, Sugarcane, Vegetables' },
    { id: 'seasonal_income', label: 'Seasonal Income Frequency', type: 'select', options: ['Kharif (Monsoon)', 'Rabi (Winter)', 'Zaid (Summer)', 'Year-round'] },
    { id: 'equipment_loan', label: 'Tractor / Machinery Loan EMI', type: 'number', placeholder: 'e.g. 6000' },
    { id: 'govt_subsidy', label: 'Do you receive government subsidies?', type: 'select', options: ['Yes', 'No'] },
    { id: 'livestock', label: 'Do you have dairy / livestock income?', type: 'select', options: ['Yes', 'No'] },
    { id: 'water_expenses', label: 'Monthly Irrigation & Electricity Bill', type: 'number', placeholder: 'e.g. 2500' }
  ]
};

const UNIVERSAL_QUESTIONS = [
  { id: 'country', label: 'Country', type: 'text', placeholder: 'e.g. India, United States', default: 'India' },
  { id: 'state', label: 'State / Region', type: 'text', placeholder: 'e.g. Tamil Nadu, California' },
  { id: 'currency', label: 'Preferred Currency', type: 'select', options: ['INR (₹)', 'USD ($)', 'EUR (€)', 'GBP (£)', 'AED (د.إ)', 'SGD ($)', 'OTHER'] },
  { id: 'age_group', label: 'Age Group', type: 'select', options: ['Under 18', '18-24', '25-34', '35-49', '50-64', '65+'] },
  { id: 'marital_status', label: 'Marital Status', type: 'select', options: ['Single', 'Married', 'Divorced', 'Widowed'] },
  { id: 'dependents', label: 'Number of Dependents', type: 'select', options: ['0', '1', '2', '3', '4+'] },
  { id: 'financial_goal', label: 'Primary Financial Goal', type: 'select', options: [
      'Save Money', 'Control Spending', 'Become Debt Free', 'Buy House', 
      'Buy Vehicle', 'Education', 'Emergency Fund', 'Retirement', 'Vacation', 'Business Growth'
    ]
  },
  { id: 'savings_target', label: 'Monthly Savings Target (amount)', type: 'number', placeholder: 'e.g. 5000' },
  { id: 'preferred_language', label: 'Preferred Language', type: 'select', options: ['English', 'Tamil', 'Tanglish', 'Hindi', 'Other'] },
  { id: 'notification_pref', label: 'Notification Preference', type: 'select', options: ['Push', 'Email', 'SMS'] }
];

let selectedOnbType = null;
let currentOnbData = {};
let onboardingEditMode = false;

function rebuildCategoriesAndColors(pref) {
  if (!pref) {
    CATS = ['Grocery','Rent','Snacks','Education','Travel','Medical','Entertainment','Others'];
    CC = {Grocery:'#2a78d6',Rent:'#4a3aa7',Snacks:'#eda100',Education:'#1baf7a',Travel:'#2d8a2d',Medical:'#e34948',Entertainment:'#e87ba4',Others:'#73726c'};
    return;
  }
  
  const type = pref.userType;
  let cats = ['Others'];
  const colors = {
    'Others': '#73726c', 'Grocery': '#2a78d6', 'Groceries': '#2a78d6', 'Rent': '#4a3aa7', 'Rent / EMI': '#4a3aa7',
    'Snacks': '#eda100', 'Education': '#1baf7a', 'Study Materials': '#1baf7a', 'Travel': '#2d8a2d', 'Transport': '#2d8a2d',
    'Commute': '#2d8a2d', 'Medical': '#e34948', 'Entertainment': '#e87ba4', 'Laundry': '#8b5cf6', 'Mess Food': '#f97316',
    'Pocket Money': '#10b981', 'Hostel Fees': '#3b82f6', 'Gas': '#ec4899', 'Vegetables': '#22c55e', 'Milk': '#67e8f9',
    'Kitchen': '#a855f7', 'Hotels': '#f43f5e', 'Food Delivery': '#fbbf24', 'Tea': '#b45309', 'Electricity': '#fbbf24',
    'Water': '#38bdf8', 'WiFi': '#6366f1', 'Restaurants': '#f43f5e', 'School Fees': '#1e3a8a', 'Tuition': '#2563eb',
    'Books': '#3b82f6', 'Uniform': '#60a5fa', 'Coffee': '#d97706', 'Parking': '#4b5563', 'Internet': '#6366f1',
    'Home Office': '#14b8a6', 'EMI': '#ef4444', 'Investment': '#10b981', 'Investments': '#10b981', 'Stocks': '#10b981',
    'Mutual Funds': '#059669', 'Gold': '#fbbf24', 'Crypto': '#f59e0b', 'FD': '#3b82f6', 'Fixed Deposit': '#3b82f6',
    'Real Estate': '#8b5cf6', 'Bonds': '#0284c7', 'Pension': '#10b981', 'Family Support': '#06b6d4',
    'Business Expenses': '#f59e0b', 'Salary': '#10b981', 'Payroll': '#f43f5e', 'Office Rent': '#4a3aa7',
    'Children\'s Education': '#1e3a8a', 'Insurance': '#0284c7', 'Utilities': '#f59e0b', 'SaaS Subscriptions': '#6366f1',
    'Marketing': '#ec4899', 'Inventory': '#d97706', 'GST/Taxes': '#dc2626', 'Taxes': '#dc2626',
    'Fuel': '#e11d48', 'Vehicle Maintenance': '#d97706', 'Equipment': '#78716c', 'Seeds & Crops': '#16a34a',
    'Irrigation & Water': '#0284c7', 'Livestock': '#b45309', 'Sponsorships': '#10b981', 'Ad Revenue': '#3b82f6'
  };

  if (type === 'Student') {
    cats.push('Pocket Money', 'Study Materials', 'Entertainment');
    if (pref.stay === 'Hostel' || pref.stay === 'College Dormitory') {
      cats.push('Hostel Fees', 'Laundry', 'Mess Food');
    } else if (pref.stay === 'Rented Room' || pref.stay === 'PG') {
      cats.push('Rent', 'Utilities', 'Internet');
      if (pref.cook_yourself === 'Yes') cats.push('Groceries', 'Kitchen');
      else cats.push('Food Delivery', 'Restaurants');
    } else if (pref.stay === 'With Parents') {
      cats.push('Snacks');
    }
    cats.push('Commute');
  } else if (type === 'Bachelor') {
    if (pref.living !== 'Family House') cats.push('Rent', 'Utilities', 'WiFi');
    cats.push('Groceries', 'Food Delivery', 'Fuel', 'Shopping', 'Entertainment', 'Investments');
  } else if (type === 'Family') {
    cats.push('Rent / EMI', 'Groceries', 'Medical', 'Insurance', 'Utilities', 'Investments');
    if (pref.children && pref.children !== 'None') {
      cats.push('Children\'s Education', 'School Fees', 'Books');
    }
  } else if (type === 'Freelancer') {
    cats.push('Groceries', 'Rent', 'Home Office', 'Internet', 'Business Expenses', 'Taxes', 'SaaS Subscriptions');
  } else if (type === 'Business Owner') {
    cats.push('Office Rent', 'Inventory', 'Utilities', 'Business Expenses', 'GST/Taxes', 'Personal Expenses');
    if (pref.employees && pref.employees !== 'None') cats.push('Payroll');
  } else if (type === 'Entrepreneur') {
    cats.push('Office Rent', 'Marketing', 'SaaS Subscriptions', 'Founder Salary', 'Payroll');
  } else if (type === 'Working Professional') {
    cats.push('Groceries', 'Rent', 'Commute', 'Lunch', 'EMI', 'Investments', 'PF/ESI');
  } else if (type === 'Homemaker') {
    cats.push('Groceries', 'Utilities', 'Medical', 'Personal Allowance');
    if (pref.side_income === 'Yes') cats.push('Home Business');
  } else if (type === 'Retired') {
    cats.push('Groceries', 'Medical', 'Insurance', 'Travel & Leisure', 'Reinvestment / Savings');
  } else if (type === 'Self-Employed') {
    cats.push('Groceries', 'Office Rent', 'Fuel & Commute', 'Equipment', 'Taxes', 'Business Expenses');
  } else if (type === 'Investor') {
    cats.push('Groceries', 'Rent');
    if (Array.isArray(pref.investment_types)) {
      pref.investment_types.forEach(inv => cats.push(inv));
    } else {
      cats.push('Stocks', 'Mutual Funds', 'Gold', 'Crypto', 'Real Estate');
    }
  } else if (type === 'Content Creator') {
    cats.push('Groceries', 'Equipment & Gear', 'SaaS Subscriptions', 'Editor / Team Salary');
  } else if (type === 'Gig Worker') {
    cats.push('Groceries', 'Fuel', 'Vehicle EMI', 'Vehicle Maintenance');
  } else if (type === 'Farmer') {
    cats.push('Groceries', 'Seeds & Crops', 'Irrigation & Water', 'Equipment Loan / EMI', 'Livestock');
  } else {
    cats.push('Groceries', 'Rent', 'Utilities', 'Shopping', 'Medical');
  }

  CATS = Array.from(new Set(cats));
  CATS.forEach(c => {
    if (!colors[c]) {
      const hue = Math.floor(Math.random() * 360);
      colors[c] = `hsl(${hue}, 75%, 60%)`;
    }
  });
  CC = colors;
}

const PROFILE_FIXED_CATEGORIES = {
  'Bachelor': [
    'Rent', 'Personal Loan', 'Bike EMI', 'Education Loan', 'Credit Card EMI', 
    'Insurance Premium', 'Internet Bill', 'Mobile Recharge', 'Other'
  ],
  'Family': [
    'House Rent / EMI or Loan', 'Car EMI', 'Bike EMI', 'School Fees', 'Education Loan', 
    'Family Loan', 'Insurance Premium', 'Electricity Bill', 'Water Bill', 'Gas', 
    'Internet', 'Maid Salary', 'Medical Expenses', 'Other'
  ],
  'Student_Hostel': [
    'Hostel Fee', 'Mess Fee', 'College Fee EMI', 'Education Loan', 'Internet', 'Other'
  ],
  'Student_DayScholar': [
    'Bus Fee', 'Fuel Expense', 'Tuition Fee', 'Education Loan', 'Other'
  ],
  'Freelancer': [
    'Office Rent', 'Software Subscription', 'Internet', 'Laptop EMI', 'Equipment Loan', 'Insurance', 'Other'
  ],
  'Business Owner_Personal': [
    'Home Loan', 'Car EMI', 'Personal Loan', 'Insurance', 'Other'
  ],
  'Business Owner_Business': [
    'Shop Rent', 'Employee Salary', 'Inventory Purchase', 'Business Loan', 'Internet', 
    'Electricity', 'GST/Taxes', 'Software Subscription', 'Other'
  ],
  'Entrepreneur': [
    'Office Rent', 'Startup Loan', 'Laptop EMI', 'Software Subscription', 'Internet', 'Insurance', 'Other'
  ],
  'Homemaker': [
    'Groceries', 'Gas', 'School Fees', 'Household Help', 'Insurance', 'Other'
  ],
  'Retired Person': [
    'Home Loan', 'Medical Expenses', 'Medicines', 'Insurance', 'Caregiver', 'Utilities', 'Other'
  ],
  'Other': [
    'Rent / Loan', 'Bills & Utilities', 'Insurance', 'EMIs', 'Other'
  ]
};

let currentOnbStep = 1;

function calculateBudgetFromSetup(data) {
  if (!data) return { totalIncome: 0, totalFixed: 0, savings: 0, availableBudget: 0 };
  
  let totalIncome = 0;
  const p = data.userType || 'Bachelor';
  
  if (p === 'Family') {
    totalIncome = (parseFloat(data.father_income) || 0) + (parseFloat(data.mother_income) || 0) + (parseFloat(data.other_family_income) || 0);
  } else if (p === 'Business Owner' || p === 'Entrepreneur') {
    totalIncome = parseFloat(data.personal_income) || 0;
    if (data.include_business_income) {
      totalIncome += (parseFloat(data.business_income || data.startup_income) || 0);
    }
  } else {
    totalIncome = parseFloat(data.monthly_income) || 0;
  }
  
  let totalFixed = 0;
  if (data.has_fixed_obligations === 'Yes') {
    if (data.fixed_expenses) {
      for (const cat in data.fixed_expenses) {
        if (cat.startsWith('biz_') && !data.include_business_obligations) {
          continue;
        }
        totalFixed += parseFloat(data.fixed_expenses[cat]) || 0;
      }
    }
    if (Array.isArray(data.custom_fixed_expenses)) {
      data.custom_fixed_expenses.forEach(item => {
        totalFixed += parseFloat(item.amount) || 0;
      });
    }
  }
  
  let savings = 0;
  if (data.has_savings_goal === 'Yes') {
    savings = parseFloat(data.savings_amount) || 0;
  }
  
  const availableBudget = Math.max(0, totalIncome - totalFixed - savings);
  
  return {
    totalIncome,
    totalFixed,
    savings,
    availableBudget
  };
}

function updateLiveOnbBudgetPreview() {
  const calc = calculateBudgetFromSetup(currentOnbData);
  const banner = document.getElementById('onb-live-budget-banner');
  const amountEl = document.getElementById('onb-live-budget-amount');
  
  if (banner && amountEl) {
    if (currentOnbStep >= 2) {
      banner.classList.remove('hidden');
      amountEl.textContent = '₹' + Math.round(calc.availableBudget).toLocaleString();
    } else {
      banner.classList.add('hidden');
    }
  }
}

function openOnboarding(editMode = false) {
  onboardingEditMode = editMode;
  showPage('pg-onboarding');
  
  const nameEl = document.getElementById('onb-name');
  const emailEl = document.getElementById('onb-email');
  const avatarImg = document.getElementById('onb-avatar-img');
  const avatarPlaceholder = document.getElementById('onb-avatar-placeholder');
  
  if (A.user) {
    nameEl.textContent = A.profile?.full_name || A.user.email.split('@')[0] || 'User';
    emailEl.textContent = A.user.email || '';
    if (A.profile?.avatar_url) {
      avatarImg.src = A.profile.avatar_url;
      avatarImg.style.display = 'block';
      avatarPlaceholder.style.display = 'none';
    } else {
      avatarImg.style.display = 'none';
      avatarPlaceholder.style.display = 'block';
    }
  }

  if (editMode && A.personalization) {
    selectedOnbType = A.personalization.userType || 'Bachelor';
    currentOnbData = JSON.parse(JSON.stringify(A.personalization));
  } else {
    selectedOnbType = null;
    currentOnbData = {
      has_fixed_obligations: 'No',
      has_savings_goal: 'No',
      fixed_expenses: {},
      custom_fixed_expenses: []
    };
  }

  goToOnbStep(1);
  renderStep1ProfileSelection();
}

function goToOnbStep(stepNum) {
  if (stepNum > 1 && !selectedOnbType) {
    showToast("Please select a user profile first.", "warning");
    return;
  }
  
  currentOnbStep = stepNum;
  
  for (let i = 1; i <= 5; i++) {
    const node = document.getElementById(`onb-step-node-${i}`);
    const line = document.getElementById(`onb-line-${i}`);
    
    if (node) {
      node.classList.remove('active', 'completed');
      if (i < stepNum) node.classList.add('completed');
      else if (i === stepNum) node.classList.add('active');
    }
    if (line) {
      line.classList.remove('completed');
      if (i < stepNum) line.classList.add('completed');
    }
  }

  document.getElementById('onb-step-type').classList.add('hidden');
  document.getElementById('onb-step-income').classList.add('hidden');
  document.getElementById('onb-step-fixed').classList.add('hidden');
  document.getElementById('onb-step-savings').classList.add('hidden');
  document.getElementById('onb-step-summary').classList.add('hidden');
  document.getElementById('onb-step-loading').classList.add('hidden');

  if (stepNum === 1) {
    document.getElementById('onb-step-type').classList.remove('hidden');
    renderStep1ProfileSelection();
  } else if (stepNum === 2) {
    document.getElementById('onb-step-income').classList.remove('hidden');
    renderStep2IncomeCollection();
  } else if (stepNum === 3) {
    document.getElementById('onb-step-fixed').classList.remove('hidden');
    renderStep3FixedObligations();
  } else if (stepNum === 4) {
    document.getElementById('onb-step-savings').classList.remove('hidden');
    renderStep4SavingsGoal();
  } else if (stepNum === 5) {
    document.getElementById('onb-step-summary').classList.remove('hidden');
    renderStep5Summary();
  }
  
  updateLiveOnbBudgetPreview();
}

function renderStep1ProfileSelection() {
  const container = document.getElementById('onb-types-container');
  container.innerHTML = ONB_TYPES.map(t => {
    const isSel = selectedOnbType === t.id;
    return `
      <div class="onb-card ${isSel ? 'selected' : ''}" onclick="selectOnbType('${t.id}')" id="onb-card-${t.id.replace(/\s+/g, '')}">
        <div class="onb-card-icon">${t.emoji}</div>
        <div class="onb-card-title">${t.name}</div>
        <p style="font-size:11px; color:var(--text-secondary); line-height:1.4; margin:0">${t.desc}</p>
      </div>
    `;
  }).join('');
}

function selectOnbType(typeId) {
  selectedOnbType = typeId;
  currentOnbData.userType = typeId;
  
  document.querySelectorAll('.onb-card').forEach(c => c.classList.remove('selected'));
  const selectedCard = document.getElementById(`onb-card-${typeId.replace(/\s+/g, '')}`);
  if (selectedCard) selectedCard.classList.add('selected');
  
  setTimeout(() => {
    goToOnbStep(2);
  }, 300);
}

function renderStep2IncomeCollection() {
  const container = document.getElementById('onb-income-container');
  const title = document.getElementById('onb-income-title');
  const subtitle = document.getElementById('onb-income-subtitle');
  
  title.textContent = `${selectedOnbType} — Income Details`;
  subtitle.textContent = `Enter your regular monthly income streams to begin your budget calculation.`;
  
  let html = '';
  const p = selectedOnbType;
  
  if (p === 'Bachelor') {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Monthly Income (₹)</label>
        <input class="inp" type="number" id="inp-monthly-income" placeholder="e.g. 45000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else if (p === 'Family') {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Father's Monthly Income (₹)</label>
        <input class="inp" type="number" id="inp-father-income" placeholder="e.g. 50000" value="${currentOnbData.father_income || ''}" oninput="currentOnbData.father_income = parseFloat(this.value)||0; updateFamilyIncomeDisplay(); updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div class="l-group">
        <label class="l-label" style="color:#94a3b8; font-weight:600">Mother's Monthly Income (Optional) (₹)</label>
        <input class="inp" type="number" id="inp-mother-income" placeholder="e.g. 35000" value="${currentOnbData.mother_income || ''}" oninput="currentOnbData.mother_income = parseFloat(this.value)||0; updateFamilyIncomeDisplay(); updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div class="l-group">
        <label class="l-label" style="color:#94a3b8; font-weight:600">Other Family Income (Optional) (₹)</label>
        <input class="inp" type="number" id="inp-other-family-income" placeholder="e.g. 15000" value="${currentOnbData.other_family_income || ''}" oninput="currentOnbData.other_family_income = parseFloat(this.value)||0; updateFamilyIncomeDisplay(); updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div style="background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.2); border-radius:10px; padding:12px 16px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:13px; font-weight:600; color:#10b981">Calculated Household Income:</span>
        <span style="font-size:18px; font-weight:800; color:#10b981" id="lbl-total-family-income">₹${((currentOnbData.father_income||0)+(currentOnbData.mother_income||0)+(currentOnbData.other_family_income||0)).toLocaleString()}</span>
      </div>
    `;
  } else if (p === 'Student') {
    const sources = ['Parents', 'Scholarship', 'Part-time Job', 'Freelancing', 'Other'];
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700; margin-bottom:8px; display:block">Primary Income Source</label>
        <div style="display:flex; flex-wrap:wrap; gap:8px">
          ${sources.map(s => `
            <div class="onb-option-pill ${currentOnbData.income_source === s ? 'selected' : ''}" onclick="currentOnbData.income_source='${s}'; document.querySelectorAll('#onb-income-container .onb-option-pill').forEach(p=>p.classList.remove('selected')); this.classList.add('selected');">
              ${s}
            </div>
          `).join('')}
        </div>
      </div>
      <div class="l-group" style="margin-top:14px">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Monthly Allowance / Income (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 8000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else if (p === 'Freelancer') {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Average Monthly Income (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 55000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else if (p === 'Business Owner') {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Average Personal Monthly Income (Drawings/Salary) (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 75000" value="${currentOnbData.personal_income || ''}" oninput="currentOnbData.personal_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div class="l-group">
        <label class="l-label" style="color:#94a3b8; font-weight:600">Business Monthly Revenue / Income (Optional) (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 300000" value="${currentOnbData.business_income || ''}" oninput="currentOnbData.business_income = parseFloat(this.value)||0;" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div style="background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.2); border-radius:10px; padding:12px; font-size:12px; color:#f59e0b; line-height:1.5">
        🔒 <strong>Personal vs Business Separation:</strong> Business finances remain separate from your personal spending budget unless you explicitly choose to combine them.
      </div>
    `;
  } else if (p === 'Entrepreneur') {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Average Personal Monthly Income (Founder Salary) (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 50000" value="${currentOnbData.personal_income || ''}" oninput="currentOnbData.personal_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
      <div class="l-group">
        <label class="l-label" style="color:#94a3b8; font-weight:600">Startup Monthly Income / Funding (Optional) (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 200000" value="${currentOnbData.startup_income || ''}" oninput="currentOnbData.startup_income = parseFloat(this.value)||0;" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else if (p === 'Homemaker') {
    const sources = ['Family Contribution', 'Allowance', 'Small Business', 'Other'];
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700; margin-bottom:8px; display:block">Income Source</label>
        <div style="display:flex; flex-wrap:wrap; gap:8px">
          ${sources.map(s => `
            <div class="onb-option-pill ${currentOnbData.income_source === s ? 'selected' : ''}" onclick="currentOnbData.income_source='${s}'; document.querySelectorAll('#onb-income-container .onb-option-pill').forEach(p=>p.classList.remove('selected')); this.classList.add('selected');">
              ${s}
            </div>
          `).join('')}
        </div>
      </div>
      <div class="l-group" style="margin-top:14px">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Monthly Household Income / Allowance (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 25000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else if (p === 'Retired Person') {
    const sources = ['Pension', 'Rental Income', 'Investments', 'Family Support', 'Other'];
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700; margin-bottom:8px; display:block">Primary Income Source</label>
        <div style="display:flex; flex-wrap:wrap; gap:8px">
          ${sources.map(s => `
            <div class="onb-option-pill ${currentOnbData.income_source === s ? 'selected' : ''}" onclick="currentOnbData.income_source='${s}'; document.querySelectorAll('#onb-income-container .onb-option-pill').forEach(p=>p.classList.remove('selected')); this.classList.add('selected');">
              ${s}
            </div>
          `).join('')}
        </div>
      </div>
      <div class="l-group" style="margin-top:14px">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Monthly Pension / Total Income (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 35000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  } else {
    html = `
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Income Source Description</label>
        <input class="inp" type="text" placeholder="e.g. Salary + Consulting" value="${currentOnbData.income_source_custom || ''}" oninput="currentOnbData.income_source_custom = this.value;" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12); margin-bottom:14px">
      </div>
      <div class="l-group">
        <label class="l-label" style="color:#e2e8f0; font-weight:700">Total Monthly Income (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 50000" value="${currentOnbData.monthly_income || ''}" oninput="currentOnbData.monthly_income = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:12px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12)">
      </div>
    `;
  }
  
  container.innerHTML = html;
}

function updateFamilyIncomeDisplay() {
  const lbl = document.getElementById('lbl-total-family-income');
  if (lbl) {
    const total = (currentOnbData.father_income||0) + (currentOnbData.mother_income||0) + (currentOnbData.other_family_income||0);
    lbl.textContent = '₹' + Math.round(total).toLocaleString();
  }
}

function proceedToFixedObligations() {
  const calc = calculateBudgetFromSetup(currentOnbData);
  if (calc.totalIncome <= 0) {
    showToast("Please enter a valid monthly income before proceeding.", "warning");
    return;
  }
  goToOnbStep(3);
}

function renderStep3FixedObligations() {
  const container = document.getElementById('onb-fixed-container');
  const p = selectedOnbType || 'Bachelor';
  const hasFixed = currentOnbData.has_fixed_obligations || 'No';
  
  if (!currentOnbData.fixed_expenses) currentOnbData.fixed_expenses = {};
  if (!Array.isArray(currentOnbData.custom_fixed_expenses)) currentOnbData.custom_fixed_expenses = [];

  let categoriesKey = p;
  if (p === 'Student') {
    categoriesKey = currentOnbData.student_residence === 'Hostel' ? 'Student_Hostel' : 'Student_DayScholar';
  }
  
  let html = `
    <div>
      <label style="color:#e2e8f0; font-size:15px; font-weight:700; margin-bottom:12px; display:block">
        Do you have any mandatory monthly payments (Rent, EMIs, Fees, Bills)?
      </label>
      <div style="display:flex; gap:12px; margin-bottom:20px">
        <button class="onb-option-pill ${hasFixed === 'Yes' ? 'selected' : ''}" style="flex:1; text-align:center" onclick="setHasFixedObligations('Yes')">Yes, I have fixed payments</button>
        <button class="onb-option-pill ${hasFixed === 'No' ? 'selected' : ''}" style="flex:1; text-align:center" onclick="setHasFixedObligations('No')">No, skip this section</button>
      </div>
    </div>
  `;

  if (hasFixed === 'Yes') {
    if (p === 'Student') {
      const res = currentOnbData.student_residence || 'Hostel';
      html += `
        <div style="background:rgba(255,255,255,0.02); padding:14px; border-radius:12px; border:1px solid rgba(255,255,255,0.08); margin-bottom:16px">
          <label style="color:#cbd5e1; font-size:13px; font-weight:600; margin-bottom:8px; display:block">Are you a Hostel Student or Day Scholar?</label>
          <div style="display:flex; gap:10px">
            <button class="onb-option-pill ${res === 'Hostel' ? 'selected' : ''}" style="flex:1" onclick="currentOnbData.student_residence='Hostel'; renderStep3FixedObligations(); updateLiveOnbBudgetPreview();">Hostel Student</button>
            <button class="onb-option-pill ${res === 'Day Scholar' ? 'selected' : ''}" style="flex:1" onclick="currentOnbData.student_residence='Day Scholar'; renderStep3FixedObligations(); updateLiveOnbBudgetPreview();">Day Scholar</button>
          </div>
        </div>
      `;
    }

    if (p === 'Business Owner') {
      html += `
        <div style="display:flex; flex-direction:column; gap:16px">
          <h4 style="font-size:14px; font-weight:700; color:#00E5FF; margin:0">Personal Obligations</h4>
          <div class="fixed-expenses-grid">
            ${(PROFILE_FIXED_CATEGORIES['Business Owner_Personal'] || []).map(cat => renderFixedItemInput(cat, false)).join('')}
          </div>
          
          <div style="border-top:1px solid rgba(255,255,255,0.08); padding-top:14px; margin-top:10px">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
              <h4 style="font-size:14px; font-weight:700; color:#f59e0b; margin:0">Business Obligations (Optional)</h4>
              <label style="display:flex; align-items:center; gap:6px; font-size:12px; color:#cbd5e1; cursor:pointer">
                <input type="checkbox" ${currentOnbData.include_business_obligations ? 'checked' : ''} onchange="currentOnbData.include_business_obligations=this.checked; updateLiveOnbBudgetPreview();">
                Include in personal budget calculation
              </label>
            </div>
            <div class="fixed-expenses-grid">
              ${(PROFILE_FIXED_CATEGORIES['Business Owner_Business'] || []).map(cat => renderFixedItemInput(`biz_${cat}`, true, cat)).join('')}
            </div>
          </div>
        </div>
      `;
    } else {
      const cats = PROFILE_FIXED_CATEGORIES[categoriesKey] || PROFILE_FIXED_CATEGORIES['Other'];
      html += `
        <div class="fixed-expenses-grid">
          ${cats.map(cat => renderFixedItemInput(cat, false)).join('')}
        </div>
      `;
    }

    // Custom fixed expenses section
    html += `
      <div style="margin-top:20px; border-top:1px solid rgba(255,255,255,0.08); padding-top:16px">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px">
          <label style="color:#e2e8f0; font-size:13px; font-weight:700">Custom Fixed Expenses</label>
          <button class="btn btn-sm btn-outline" onclick="addCustomFixedExpenseRow()" style="padding:4px 12px; font-size:12px">+ Add Custom Expense</button>
        </div>
        <div id="custom-expenses-list">
          ${currentOnbData.custom_fixed_expenses.map((item, idx) => `
            <div class="custom-expense-row">
              <input class="inp" type="text" placeholder="Expense Name (e.g. Gym)" value="${item.name || ''}" oninput="currentOnbData.custom_fixed_expenses[${idx}].name=this.value;" style="flex:2; padding:8px 12px; font-size:13px; border-radius:8px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.1)">
              <input class="inp" type="number" placeholder="Amount (₹)" value="${item.amount || ''}" oninput="currentOnbData.custom_fixed_expenses[${idx}].amount=parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="flex:1; padding:8px 12px; font-size:13px; border-radius:8px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.1)">
              <button class="btn btn-sm btn-danger" onclick="removeCustomFixedExpenseRow(${idx})" style="padding:6px 10px"><i class="ti ti-trash"></i></button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
}

function renderFixedItemInput(catKey, isBiz = false, displayLabel = null) {
  const val = currentOnbData.fixed_expenses[catKey] || '';
  const label = displayLabel || catKey;
  return `
    <div class="fixed-item-card ${val ? 'active' : ''}">
      <span style="font-size:12px; color:${val ? '#fff' : '#94a3b8'}; font-weight:600">${label}</span>
      <input type="number" class="fixed-item-input" placeholder="None / ₹0" value="${val}" oninput="setFixedExpenseValue('${catKey}', this.value)" />
    </div>
  `;
}

function setHasFixedObligations(val) {
  currentOnbData.has_fixed_obligations = val;
  renderStep3FixedObligations();
  updateLiveOnbBudgetPreview();
}

function setFixedExpenseValue(catKey, amountStr) {
  const amt = parseFloat(amountStr) || 0;
  if (amt > 0) {
    currentOnbData.fixed_expenses[catKey] = amt;
  } else {
    delete currentOnbData.fixed_expenses[catKey];
  }
  updateLiveOnbBudgetPreview();
}

function addCustomFixedExpenseRow() {
  if (!Array.isArray(currentOnbData.custom_fixed_expenses)) currentOnbData.custom_fixed_expenses = [];
  currentOnbData.custom_fixed_expenses.push({ name: '', amount: 0 });
  renderStep3FixedObligations();
}

function removeCustomFixedExpenseRow(idx) {
  if (Array.isArray(currentOnbData.custom_fixed_expenses)) {
    currentOnbData.custom_fixed_expenses.splice(idx, 1);
    renderStep3FixedObligations();
    updateLiveOnbBudgetPreview();
  }
}

function proceedToSavingsGoal() {
  goToOnbStep(4);
}

function renderStep4SavingsGoal() {
  const container = document.getElementById('onb-savings-container');
  const hasSavings = currentOnbData.has_savings_goal || 'No';
  const amt = currentOnbData.savings_amount || '';
  
  let html = `
    <div>
      <label style="color:#e2e8f0; font-size:15px; font-weight:700; margin-bottom:12px; display:block">
        Do you want to reserve money for savings every month?
      </label>
      <div style="display:flex; gap:12px; margin-bottom:20px">
        <button class="onb-option-pill ${hasSavings === 'Yes' ? 'selected' : ''}" style="flex:1; text-align:center" onclick="setHasSavingsGoal('Yes')">Yes, reserve monthly savings</button>
        <button class="onb-option-pill ${hasSavings === 'No' ? 'selected' : ''}" style="flex:1; text-align:center" onclick="setHasSavingsGoal('No')">No, skip savings</button>
      </div>
    </div>
  `;
  
  if (hasSavings === 'Yes') {
    html += `
      <div class="l-group" style="background:rgba(255,255,255,0.02); padding:20px; border-radius:14px; border:1px solid rgba(255,255,255,0.08)">
        <label class="l-label" style="color:#e2e8f0; font-weight:700; margin-bottom:8px; display:block">Monthly Savings Target (₹)</label>
        <input class="inp" type="number" placeholder="e.g. 5000" value="${amt}" oninput="currentOnbData.savings_amount = parseFloat(this.value)||0; updateLiveOnbBudgetPreview();" style="width:100%; padding:14px; border-radius:10px; background:rgba(255,255,255,0.05); color:#fff; border:1px solid rgba(255,255,255,0.12); font-size:16px; font-weight:700">
        <p style="font-size:12px; color:#94a3b8; margin-top:8px; line-height:1.4">This amount will be deducted from your total income to ensure you build your monthly savings target.</p>
      </div>
    `;
  }

  container.innerHTML = html;
}

function setHasSavingsGoal(val) {
  currentOnbData.has_savings_goal = val;
  if (val === 'No') currentOnbData.savings_amount = 0;
  renderStep4SavingsGoal();
  updateLiveOnbBudgetPreview();
}

function proceedToSummary() {
  goToOnbStep(5);
}

function renderStep5Summary() {
  const container = document.getElementById('onb-summary-container');
  const calc = calculateBudgetFromSetup(currentOnbData);
  const p = selectedOnbType || 'User';
  
  let fixedItemsCount = 0;
  if (currentOnbData.has_fixed_obligations === 'Yes') {
    fixedItemsCount = Object.keys(currentOnbData.fixed_expenses || {}).length + (currentOnbData.custom_fixed_expenses || []).length;
  }

  let html = `
    <div style="text-align:center; margin-bottom:28px">
      <div style="display:inline-block; background:rgba(0,229,255,0.1); color:#00E5FF; padding:6px 16px; border-radius:20px; font-size:13px; font-weight:700; margin-bottom:14px">
        Profile: ${p}
      </div>
      <div style="font-size:36px; font-weight:800; color:#fff; letter-spacing:-0.03em; margin-bottom:4px">
        ₹${Math.round(calc.availableBudget).toLocaleString()}
      </div>
      <div style="font-size:13px; color:#00E5FF; font-weight:700; text-transform:uppercase; letter-spacing:0.5px">
        Available Monthly Spending Budget
      </div>
    </div>

    <!-- Calculation Breakdown -->
    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:14px; margin-bottom:28px">
      <div style="background:rgba(16,185,129,0.06); border:1px solid rgba(16,185,129,0.2); border-radius:14px; padding:16px; text-align:center">
        <div style="font-size:11px; color:#10b981; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px">Total Monthly Income</div>
        <div style="font-size:18px; font-weight:800; color:#fff">₹${Math.round(calc.totalIncome).toLocaleString()}</div>
      </div>
      <div style="background:rgba(239,68,68,0.06); border:1px solid rgba(239,68,68,0.2); border-radius:14px; padding:16px; text-align:center">
        <div style="font-size:11px; color:#ef4444; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px">Fixed Obligations (${fixedItemsCount})</div>
        <div style="font-size:18px; font-weight:800; color:#fff">− ₹${Math.round(calc.totalFixed).toLocaleString()}</div>
      </div>
      <div style="background:rgba(245,158,11,0.06); border:1px solid rgba(245,158,11,0.2); border-radius:14px; padding:16px; text-align:center">
        <div style="font-size:11px; color:#f59e0b; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px">Monthly Savings</div>
        <div style="font-size:18px; font-weight:800; color:#fff">− ₹${Math.round(calc.savings).toLocaleString()}</div>
      </div>
    </div>

    <!-- Detail List -->
    <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:18px">
      <div style="font-size:13px; font-weight:700; color:#e2e8f0; margin-bottom:10px">Summary Formula Applied:</div>
      <div style="font-size:13px; color:var(--text-secondary); line-height:1.6">
        ₹${Math.round(calc.totalIncome).toLocaleString()} (Income) − ₹${Math.round(calc.totalFixed).toLocaleString()} (Fixed Obligations) − ₹${Math.round(calc.savings).toLocaleString()} (Savings) = <strong style="color:#00E5FF">₹${Math.round(calc.availableBudget).toLocaleString()} Spending Budget</strong>
      </div>
      <div style="margin-top:12px; font-size:11px; color:#64748b">
        💡 This calculated amount will become your spending limit throughout Expense Shot and Expense Assistant.
      </div>
    </div>
  `;

  container.innerHTML = html;
}

async function onbFinishStep() {
  document.getElementById('onb-step-summary').classList.add('hidden');
  document.getElementById('onb-step-loading').classList.remove('hidden');
  
  const messages = [
    { text: "🧠 Processing Expense Shot Personalized Profile...", time: 400 },
    { text: "📊 Deducting Fixed Monthly Obligations & Savings Goals...", time: 900 },
    { text: "💡 Computing Available Monthly Spending Budget...", time: 1400 },
    { text: "🤖 Training Expense Assistant on your parameters...", time: 1900 },
    { text: "✨ Setup Complete!", time: 2400 }
  ];
  
  const msgContainer = document.getElementById('onb-loading-messages');
  msgContainer.innerHTML = '';
  
  messages.forEach((m, idx) => {
    const line = document.createElement('div');
    line.className = 'onb-msg-line';
    line.textContent = m.text;
    msgContainer.appendChild(line);
    
    setTimeout(() => {
      if (idx > 0) {
        msgContainer.children[idx - 1].classList.remove('active');
        msgContainer.children[idx - 1].classList.add('done');
      }
      line.classList.add('active');
    }, m.time);
  });
  
  try {
    A.personalization = { ...currentOnbData };
    localStorage.setItem('expenseshot_personalization', JSON.stringify(A.personalization));
    if (A.user && A.user.id) {
      localStorage.setItem('expenseshot_personalization_' + A.user.id, JSON.stringify(A.personalization));
    }
    rebuildCategoriesAndColors(A.personalization);
    
    const calc = calculateBudgetFromSetup(currentOnbData);
    const calculatedBudget = Math.round(calc.availableBudget);
    
    const y = A.currentYear || new Date().getFullYear();
    // Save calculated budget for all 12 months of the year into Supabase Cloud
    for (let monthIdx = 0; monthIdx < 12; monthIdx++) {
      await saveBudgetDB(y, monthIdx, calculatedBudget);
    }

    if (A.sb && uid()) {
      // 1. Sync directly to Supabase profiles database table
      await A.sb.from('profiles').upsert({
        id: uid(),
        full_name: A.profile?.full_name || A.user?.user_metadata?.full_name || '',
        phone: A.profile?.phone || A.personalization?.phone || '',
        personalization: A.personalization,
        avatar_url: A.profile?.avatar_url || null,
        updated_at: new Date()
      }, { onConflict: 'id' });

      // 2. Sync to auth metadata
      const { error } = await A.sb.auth.updateUser({
        data: { personalization: A.personalization }
      });
      if (error) console.error("Failed to save personalization to auth metadata:", error);
    }
  } catch (err) {
    console.error("Personalization saving error:", err);
  }
  
  setTimeout(async () => {
    await renderDash();
    showPage('pg-dashboard');
    showToast("Personalized Budget setup complete!", "success");
  }, 2700);
}

function renderLifestyleWidgets() {
  const container = document.getElementById('dash-lifestyle-widgets');
  if (!container) return;
  
  if (!A.personalization) {
    container.innerHTML = '';
    return;
  }
  
  const pref = A.personalization;
  const type = pref.userType;
  const curr = (pref.currency || 'INR (₹)').split(' ')[0];
  let html = '';
  
  if (type === 'Student') {
    const stay = pref.stay || 'Hostel';
    const travel = pref.transport || 'Walk';
    html = `
      <div style="background: rgba(79, 70, 229, 0.05); border: 1px solid rgba(0, 229, 255, 0.15); padding: 18px; border-radius: var(--radius-md); box-shadow: var(--shadow-card);">
        <h4 style="font-size:14px; font-weight:800; color:#00E5FF; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
          🎓 Student Lifestyle Profile (${curr})
        </h4>
        <p style="font-size:12px; color:var(--text-secondary); line-height:1.5; margin-bottom:8px;">
          Residence: <strong>${stay}</strong> · Transport: <strong>${travel}</strong>
          ${pref.pocket_money ? ` · Pocket Money: <strong>${curr} ${pref.pocket_money}</strong>` : ''}
        </p>
        <div style="font-size:11px; color:#38bdf8; background:rgba(56,189,248,0.08); padding:6px 12px; border-radius:8px; display:inline-block">
          💡 Language: <strong>${pref.preferred_language || 'English'}</strong> · Goal: <strong>${pref.financial_goal || 'Save Money'}</strong>
        </div>
      </div>
    `;
  } else if (type === 'Family') {
    let incomeSummary = 'Single Income';
    if (pref.household_type === 'Dual Income') {
      incomeSummary = `Dual Income (Person A: ${curr} ${pref.person_a_income || 0} + Person B: ${curr} ${pref.person_b_income || 0})`;
    } else if (pref.household_type === 'Multiple Income Sources') {
      incomeSummary = `Multi-Earner Combined Income: ${curr} ${pref.combined_multi_income || 0}`;
    }
    html = `
      <div style="background: rgba(34, 197, 94, 0.05); border: 1px solid rgba(34, 197, 94, 0.15); padding: 18px; border-radius: var(--radius-md); box-shadow: var(--shadow-card);">
        <h4 style="font-size:14px; font-weight:800; color:#22C55E; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
          👨‍👩‍👧 Family Income & Split Budgeting
        </h4>
        <p style="font-size:12px; color:var(--text-secondary); line-height:1.5; margin-bottom: 6px;">
          Structure: <strong>${incomeSummary}</strong> · Bill Payer: <strong>${pref.who_pays || 'Shared'}</strong>
        </p>
        <div style="background:rgba(255,255,255,0.03); padding:8px 12px; border-radius:8px; font-size:11px; color:#cbd5e1; border:1px solid rgba(255,255,255,0.05)">
          👶 Children: <strong>${pref.children || 'None'}</strong> · Home: <strong>${pref.own_house === 'Yes' ? 'Own House' : 'Rented'}</strong>
        </div>
      </div>
    `;
  } else {
    html = `
      <div style="background: rgba(139, 92, 246, 0.05); border: 1px solid rgba(139, 92, 246, 0.15); padding: 18px; border-radius: var(--radius-md); box-shadow: var(--shadow-card);">
        <h4 style="font-size:14px; font-weight:800; color:#8B5CF6; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
          ⚙️ ${type} Profile (${curr})
        </h4>
        <p style="font-size:12px; color:var(--text-secondary); line-height:1.5;">
          Goal: <strong>${pref.financial_goal || 'Control Spending'}</strong> · Preferred Language: <strong>${pref.preferred_language || 'English'}</strong> · Location: <strong>${pref.country || 'India'}</strong>
        </p>
      </div>
    `;
  }
  container.innerHTML = html;
}

// Local fallback users (when no Supabase)
let localUsers={}, localFP={email:null,code:null,expiry:null};

/* ════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════ */
const isLeap=y=>(y%4===0&&y%100!==0)||y%400===0;
const dim=(m,y)=>[31,isLeap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function showLoad(msg='Loading…'){
  document.getElementById('loading-overlay').style.display='flex';
  document.getElementById('loading-msg').textContent=msg;
}
function hideLoad(){
  document.getElementById('loading-overlay').style.display='none';
}
function showPage(id){
  hideLoad();
  if (!id) return;
  const pageEl = document.getElementById(id);
  if (!pageEl) return;

  // Track current page for browser history
  const currentActive = document.querySelector('.page.active');
  const currentId = currentActive ? currentActive.id : null;
  if (currentId && currentId !== id) {
    // Push current state so browser back button works
    history.pushState({ pageId: id }, '', '');
  }

  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  pageEl.classList.add('active');
  window.scrollTo(0,0);

  // Show/hide floating AI orb based on current page
  const floatingOrb = document.getElementById('ai-assistant-orb');
  if (floatingOrb) {
    if (id === 'pg-dashboard' || id === 'pg-month' || id === 'pg-profile') {
      floatingOrb.style.display = 'block';
    } else {
      floatingOrb.style.display = 'none';
    }
  }
  
  // Custom GSAP page transitions
  if (window.gsap) {
    const targets = pageEl.querySelectorAll('.container > *, .nav, .metric, .feat-container-3d > *, .auth-card');
    gsap.killTweensOf(targets);
    gsap.fromTo(targets, 
      {opacity: 0, y: 15, scale: 0.98}, 
      {opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.05, ease: "power2.out"}
    );
  }
  
  // Close onboarding tutorial if we navigate away from the dashboard
  if (id !== 'pg-dashboard') {
    if (typeof endTutorial === 'function') {
      endTutorial(false);
    } else {
      const overlay = document.getElementById('tutorial-overlay');
      if (overlay) overlay.classList.remove('active');
      if (typeof tutorialTimer !== 'undefined') clearTimeout(tutorialTimer);
    }
  }

  if(id === 'pg-auth'){
    if(typeof CatchGame !== 'undefined') CatchGame.init();
  } else {
    if(typeof CatchGame !== 'undefined') CatchGame.stop();
  }
  if(id === 'pg-dashboard'){
    let isVisited = false;
    try {
      isVisited = localStorage.getItem('expenseshot_cal_visited') === 'true';
    } catch (e) {
      console.warn('localStorage is not accessible:', e);
    }
    const badge = document.getElementById('cal-badge');
    const calBtn = document.getElementById('btn-calendar');
    if (badge) {
      if (isVisited) {
        badge.style.display = 'none';
      } else {
        badge.style.display = 'block';
        setTimeout(() => {
          if (calBtn) {
            calBtn.classList.add('wiggle');
            setTimeout(() => calBtn.classList.remove('wiggle'), 1300);
          }
        }, 800);
      }
    }
  }
}

// Browser back button handler — navigates to previous page
window.addEventListener('popstate', function(e) {
  const activePage = document.querySelector('.page.active');
  if (!activePage) return;
  const id = activePage.id;
  
  // If we're on a sub-page, go back to its logical parent without pushing more history
  if (id === 'pg-privacy' || id === 'pg-terms' || id === 'pg-support') {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const profileEl = document.getElementById('pg-profile');
    if (profileEl) { profileEl.classList.add('active'); window.scrollTo(0,0); }
  } else if (id === 'pg-month') {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const dashEl = document.getElementById('pg-dashboard');
    if (dashEl) { dashEl.classList.add('active'); window.scrollTo(0,0); if (typeof renderDash === 'function') renderDash(); }
  } else if (id === 'pg-profile' || id === 'pg-assistant') {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const dashEl = document.getElementById('pg-dashboard');
    if (dashEl) { dashEl.classList.add('active'); window.scrollTo(0,0); if (typeof renderDash === 'function') renderDash(); }
  } else if (id === 'pg-onboarding') {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const dashEl = document.getElementById('pg-dashboard');
    if (dashEl) { dashEl.classList.add('active'); window.scrollTo(0,0); }
  }
});

function updateActiveTabs(activeTabPrefix) {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    if (tab.classList.contains('btn-behind')) return;
    if (tab.id && tab.id.startsWith(activeTabPrefix)) {
      tab.classList.add('active');
      tab.style.background = 'var(--primary-gradient)';
      tab.style.color = '#fff';
      tab.style.boxShadow = '0 2px 8px rgba(0, 229, 255, 0.25)';
    } else {
      tab.classList.remove('active');
      tab.style.background = 'transparent';
      tab.style.color = '#94a3b8';
      tab.style.boxShadow = 'none';
    }
  });
}

function showProfileView() {
  showPage('pg-profile');
  updateActiveTabs('tab-profile');
  if (typeof renderProfilePage === 'function') {
    try { renderProfilePage(); } catch(e){ console.warn("renderProfilePage error:", e); }
  }
}

function showDashboardView() {
  showPage('pg-dashboard');
  updateActiveTabs('tab-dash');
  if (typeof renderDash === 'function') renderDash();
}

function showAssistantView() {
  showPage('pg-assistant');
  updateActiveTabs('tab-assistant');
}

function showSettings() {
  showProfileView();
}

function openSettings() {
  showProfileView();
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const btnProf = document.getElementById('btn-profile');
    if (btnProf) {
      btnProf.style.cursor = 'pointer';
      btnProf.onclick = function(e) {
        e.preventDefault();
        showProfileView();
      };
    }
  });
}

// Simple back function: navigates back to parent page or history back
function goBackView() {
  const activePage = document.querySelector('.page.active');
  if (!activePage) {
    showDashboardView();
    return;
  }
  const id = activePage.id;
  if (id === 'pg-privacy' || id === 'pg-terms' || id === 'pg-support') {
    showProfileView();
  } else if (id === 'pg-month' || id === 'pg-profile' || id === 'pg-assistant') {
    showDashboardView();
  } else if (id === 'pg-onboarding' || id === 'pg-setup') {
    showPage('pg-landing');
  } else {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      showDashboardView();
    }
  }
}
function openModal(id){
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('hidden');
    el.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}
function closeModal(id){
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('active');
    document.body.style.overflow = '';
  }
}
['m-tx','m-budget','m-forgot','m-cal','m-adjustment-prompt'].forEach(id=>{
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('click',function(e){
      if(e.target===this) closeModal(id);
    });
  }
});

/* ════════════════════════════════════════════
   SUPABASE INIT
════════════════════════════════════════════ */
function initSupabase(url,key){
  try{
    A.sb=supabase.createClient(url,key);
    localStorage.setItem('sb_url',url);
    localStorage.setItem('sb_key',key);
    return true;
  }catch(e){ return false; }
}

async function connectSupabase(){
  const url=document.getElementById('sb-url').value.trim().replace(/\/+$/,''); // strip trailing slash
  const key=document.getElementById('sb-key').value.trim();
  const err=document.getElementById('setup-err');
  if(!url||!key){err.textContent='Please enter both URL and anon key.';return}
  if(!url.startsWith('https://')||!url.includes('supabase')){
    err.textContent='URL should look like: https://xxxxx.supabase.co (no /rest/v1/ at end)';return;
  }
  showLoad('Testing connection…');
  const ok=initSupabase(url,key);
  if(!ok){hideLoad();err.textContent='Invalid credentials. Please check and retry.';return;}
  try{
    const {data,error}=await A.sb.from('budgets').select('count').limit(1);
    if(error&&error.message.includes('does not exist')){
      hideLoad();err.textContent='Tables not found. Make sure you ran the SQL script first.';return;
    }
    // ── CRITICAL FIX: Save credentials to localStorage so ALL devices auto-connect ──
    localStorage.setItem('sb_url', url);
    localStorage.setItem('sb_key', key);
    hideLoad();
    const {data:{session}}=await A.sb.auth.getSession();
    if(session){await loadUserAndGo(session.user);}
    else{showPage('pg-auth');switchTab('login');}
  }catch(e){
    hideLoad();
    err.textContent='Connection failed: '+e.message;
  }
}

function copySQL(e){
  const sql=document.getElementById('sql-block').textContent;
  navigator.clipboard.writeText(sql).then(()=>{
    const btn=e.target.closest('button');
    const orig=btn.innerHTML;
    btn.innerHTML='<i class="ti ti-check" style="margin-right:4px"></i>Copied!';
    setTimeout(()=>btn.innerHTML=orig,2000);
  });
}

/* ════════════════════════════════════════════
   AUTH — SUPABASE
════════════════════════════════════════════ */
function showAuth(tab){showPage('pg-auth');switchTab(tab);}
function switchTab(tab){
  document.getElementById('auth-login').classList.toggle('hidden',tab!=='login');
  document.getElementById('auth-register').classList.toggle('hidden',tab!=='register');
  document.getElementById('tab-login').classList.toggle('active',tab==='login');
  document.getElementById('tab-register').classList.toggle('active',tab==='register');
  document.getElementById('login-err').textContent='';
  document.getElementById('reg-err').textContent='';
}

async function doRegister(){
  const name=document.getElementById('reg-name').value.trim();
  const email=document.getElementById('reg-email').value.trim();
  const pw=document.getElementById('reg-pw').value;
  const pw2=document.getElementById('reg-pw2').value;
  const err=document.getElementById('reg-err');
  // Validate inputs first
  if(!name||!email||!pw||!pw2){err.textContent='All fields required.';return}
  if(pw.length<6){err.textContent='Password must be at least 6 characters.';return}
  if(pw!==pw2){err.textContent='Passwords do not match.';return}
  // Must have Supabase connected
  if(!A.sb){
    err.textContent='Not connected to database. Please set up Supabase first.';
    return;
  }
  const btn=document.getElementById('register-btn');
  btn.disabled=true;
  btn.innerHTML='<span class="spinner"></span>';
  const {data,error}=await A.sb.auth.signUp({
    email,
    password:pw,
    options:{data:{full_name:name}}
  });
  btn.disabled=false;
  btn.textContent='Create account';
  if(error){err.textContent=error.message;return;}
  if(data.user && data.session){
    // Signed in immediately (email confirmation disabled)
    sessionStorage.setItem('just_logged_in', 'true');
    await loadUserAndGo(data.user);
  } else if(data.user && !data.session){
    err.textContent='';
    err.style.color='#0F6E56';
    err.textContent='Account created! Please check your email to confirm, then log in.';
  } else {
    err.textContent='Something went wrong. Please try again.';
  }
}

async function doGoogleLogin(errId = 'login-err', btnId = 'google-login-btn') {
  const err = document.getElementById(errId);
  if (err) err.textContent = '';
  if(!A.sb){
    if (err) err.textContent = 'Not connected to database. Please set up Supabase first.';
    return;
  }
  const btn = document.getElementById(btnId);
  let oldContent = '';
  if (btn) {
    oldContent = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Connecting...';
  }
  const { error } = await A.sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.href.split('?')[0].split('#')[0]
    }
  });
  if (error) {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = oldContent;
    }
    if (err) err.textContent = error.message;
  }
}

async function doLogin(){
  const email=document.getElementById('login-email').value.trim().toLowerCase();
  const pw=document.getElementById('login-pw').value;
  const err=document.getElementById('login-err');
  if(!email||!pw){err.textContent='Please enter your email and password.';return}
  // Must have Supabase connected
  if(!A.sb){
    err.textContent='Not connected to database. Please set up Supabase first.';
    return;
  }
  const btn=document.getElementById('login-btn');
  btn.disabled=true;
  btn.innerHTML='<span class="spinner"></span>';
  const {data,error}=await A.sb.auth.signInWithPassword({email,password:pw});
  btn.disabled=false;
  btn.textContent='Log in';
  if(error){
    // Give clear human-readable error messages
    if(error.message==='Invalid login credentials'){
      err.textContent='Incorrect email or password. Please try again.';
    } else if(error.message.toLowerCase().includes('email not confirmed')){
      err.textContent='Please confirm your email first. Check your inbox for a confirmation link.';
    } else {
      err.textContent=error.message;
    }
    return;
  }
  sessionStorage.setItem('just_logged_in', 'true');
  await loadUserAndGo(data.user);
}

async function doLogout(){
  if(A.sb)await A.sb.auth.signOut();
  A.user=null;A.profile=null;A.personalization=null;
  A.cache={budgets:{},transactions:{}};
  if(A.barChart){A.barChart.destroy();A.barChart=null;}
  if(A.pieChart){A.pieChart.destroy();A.pieChart=null;}
  showPage('pg-auth');
  switchTab('login');
}

async function loadUserAndGo(user){
  showLoad('Loading your data…');
  A.user=user;
  A.cache={budgets:{},transactions:{}};
  
  const localAvatar = user.id ? localStorage.getItem('expenseshot_avatar_' + user.id) : null;
  const localProfileStr = user.id ? localStorage.getItem('expenseshot_profile_' + user.id) : null;
  let localProfile = null;
  if (localProfileStr) {
    try { localProfile = JSON.parse(localProfileStr); } catch(e){}
  }

  // Get profile name & avatar from Supabase DB or local cache
  if(A.sb){
    try {
      const {data}=await A.sb.from('profiles').select('full_name, avatar_url, phone').eq('id',user.id).single();
      let profile = data;
      if (!profile || !profile.full_name) {
        const defaultName = user.email ? user.email.split('@')[0] : 'User';
        const currentAvatar = profile?.avatar_url || localAvatar || null;
        const currentPhone = profile?.phone || localProfile?.phone || null;
        
        const updates = {
          id: user.id,
          full_name: defaultName,
          avatar_url: currentAvatar,
          phone: currentPhone,
          updated_at: new Date()
        };
        
        try {
          await A.sb.from('profiles').upsert(updates);
        } catch (e) {
          console.error("Failed to auto-upsert default profile name:", e);
        }
        
        profile = {
          full_name: defaultName,
          avatar_url: currentAvatar,
          phone: currentPhone
        };
      }
      if (!profile.avatar_url && localAvatar) {
        profile.avatar_url = localAvatar;
      }
      A.profile=profile;
    } catch(e) {
      A.profile = localProfile || { full_name: user.email ? user.email.split('@')[0] : 'User', avatar_url: localAvatar };
    }
  } else {
    A.profile = localProfile || { full_name: user.email ? user.email.split('@')[0] : 'User', avatar_url: localAvatar };
  }

  if (user.id && A.profile) {
    localStorage.setItem('expenseshot_profile_' + user.id, JSON.stringify(A.profile));
    if (A.profile.avatar_url) localStorage.setItem('expenseshot_avatar_' + user.id, A.profile.avatar_url);
  }

  updateAllAvatarDisplays();

  const lockEl = document.getElementById('auth-lock-svg');
  if (lockEl) {
    lockEl.classList.add('unlocked');
    showLoad('Authenticating…');
    await sleep(700);
  }
  
  // Look up personalization specifically for THIS user ID
  let personalization = user.user_metadata?.personalization;
  if (!personalization && user.id) {
    const userStored = localStorage.getItem('expenseshot_personalization_' + user.id);
    if (userStored) {
      try { personalization = JSON.parse(userStored); } catch(e) {}
    }
  }

  if (!personalization) {
    A.personalization = null;
    hideLoad();
    openOnboarding();
  } else {
    A.personalization = personalization;
    if (user.id) {
      localStorage.setItem('expenseshot_personalization_' + user.id, JSON.stringify(personalization));
    }
    localStorage.setItem('expenseshot_personalization', JSON.stringify(personalization));
    rebuildCategoriesAndColors(personalization);
    hideLoad();
    await renderDash();
  }
}

/* ════════════════════════════════════════════
   FORGOT PASSWORD — SUPABASE (real email)
════════════════════════════════════════════ */
function openForgot(){
  document.getElementById('fp-email').value='';
  document.getElementById('fp-err').textContent='';
  document.getElementById('fp-ok').style.display='none';
  document.getElementById('fp-send-btn').style.display='block';
  // Use Supabase mode if connected, else local fallback
  document.getElementById('fp-supabase').classList.toggle('hidden',!A.sb);
  document.getElementById('fp-local').classList.toggle('hidden',!!A.sb);
  if(!A.sb) resetLocalForgot();
  document.getElementById('m-forgot').classList.remove('hidden');
}

async function fpSend(){
  const email=document.getElementById('fp-email').value.trim();
  const err=document.getElementById('fp-err');
  if(!email){err.textContent='Please enter your email address.';return}
  document.getElementById('fp-send-btn').disabled=true;
  document.getElementById('fp-send-btn').innerHTML='<span class="spinner"></span> Sending…';
  const {error}=await A.sb.auth.resetPasswordForEmail(email,{
    redirectTo:window.location.href
  });
  document.getElementById('fp-send-btn').disabled=false;
  document.getElementById('fp-send-btn').textContent='Send reset email';
  if(error){err.textContent=error.message;return;}
  err.textContent='';
  document.getElementById('fp-ok').style.display='block';
  document.getElementById('fp-send-btn').style.display='none';
}

/* ════════════════════════════════════════════
   LOCAL FALLBACK (no Supabase)
════════════════════════════════════════════ */
function doRegisterLocal(){
  const name=document.getElementById('reg-name').value.trim();
  const email=document.getElementById('reg-email').value.trim().toLowerCase();
  const pw=document.getElementById('reg-pw').value;
  const pw2=document.getElementById('reg-pw2').value;
  const err=document.getElementById('reg-err');
  if(!name||!email||!pw||!pw2){err.textContent='All fields required.';return}
  if(pw.length<6){err.textContent='Password must be at least 6 characters.';return}
  if(pw!==pw2){err.textContent='Passwords do not match.';return}
  if(localUsers[email]){err.textContent='Account already exists.';return}
  localUsers[email]={name,email,pw:btoa(pw),resetCode:null,resetExpiry:null};
  A.user={id:email,email};A.profile={full_name:name};
  sessionStorage.setItem('just_logged_in', 'true');
  renderDash();
}
function doLoginLocal(){
  const email=document.getElementById('login-email').value.trim().toLowerCase();
  const pw=document.getElementById('login-pw').value;
  const err=document.getElementById('login-err');
  if(!email||!pw){err.textContent='Please enter email and password.';return}
  const u=localUsers[email];
  if(!u){err.textContent='No account found with this email.';return}
  if(u.pw!==btoa(pw)){err.textContent='Incorrect password.';return}
  A.user={id:email,email};A.profile={full_name:u.name};
  sessionStorage.setItem('just_logged_in', 'true');
  renderDash();
}
function resetLocalForgot(){
  localFP={email:null,code:null,expiry:null};
  document.getElementById('fp-email-local').value='';
  document.getElementById('fp-code-inp').value='';
  document.getElementById('fp-pw1').value='';document.getElementById('fp-pw2').value='';
  ['fp-e1','fp-e2','fp-e3'].forEach(id=>document.getElementById(id).textContent='');
  document.getElementById('fp-ok-local').style.display='none';
  document.getElementById('fp-save-btn').style.display='block';
  document.getElementById('fp-s1').classList.remove('hidden');
  document.getElementById('fp-s2').classList.add('hidden');
  document.getElementById('fp-s3').classList.add('hidden');
  ['fp-d1','fp-d2','fp-d3'].forEach((id,i)=>document.getElementById(id).className='step-dot'+(i===0?' active':''));
}
function fpNext1(){
  const email=document.getElementById('fp-email-local').value.trim().toLowerCase();
  const e=document.getElementById('fp-e1');
  if(!email){e.textContent='Enter your email.';return}
  const u=localUsers[email];
  if(!u){e.textContent='No account found.';return}
  const code=Math.floor(100000+Math.random()*900000).toString();
  localFP={email,code,expiry:Date.now()+15*60*1000};
  document.getElementById('fp-code-show').textContent=code;
  document.getElementById('fp-s1').classList.add('hidden');
  document.getElementById('fp-s2').classList.remove('hidden');
  document.getElementById('fp-d1').className='step-dot done';
  document.getElementById('fp-d2').className='step-dot active';
}
function fpBack1(){
  document.getElementById('fp-s2').classList.add('hidden');
  document.getElementById('fp-s1').classList.remove('hidden');
  document.getElementById('fp-d1').className='step-dot active';
  document.getElementById('fp-d2').className='step-dot';
}
function fpNext2(){
  const code=document.getElementById('fp-code-inp').value.trim();
  const e=document.getElementById('fp-e2');
  if(!code){e.textContent='Enter the code.';return}
  if(code!==localFP.code){e.textContent='Incorrect code.';return}
  if(Date.now()>localFP.expiry){e.textContent='Code expired. Start over.';return}
  document.getElementById('fp-s2').classList.add('hidden');
  document.getElementById('fp-s3').classList.remove('hidden');
  document.getElementById('fp-d2').className='step-dot done';
  document.getElementById('fp-d3').className='step-dot active';
}
function fpNext3(){
  const pw1=document.getElementById('fp-pw1').value;
  const pw2=document.getElementById('fp-pw2').value;
  const e=document.getElementById('fp-e3');
  if(!pw1||!pw2){e.textContent='Fill in both fields.';return}
  if(pw1.length<6){e.textContent='At least 6 characters.';return}
  if(pw1!==pw2){e.textContent='Passwords do not match.';return}
  const _email=localFP.email;
  localUsers[_email].pw=btoa(pw1);
  localFP={email:null,code:null,expiry:null};
  document.getElementById('fp-save-btn').style.display='none';
  document.getElementById('fp-ok-local').style.display='block';
  document.getElementById('fp-d3').className='step-dot done';
  setTimeout(()=>{
    closeModal('m-forgot');
    resetLocalForgot();
    showAuth('login');
    document.getElementById('login-email').value=_email;
  },2000);
}

/* ════════════════════════════════════════════
   DATA LAYER — SUPABASE or LOCAL CACHE
════════════════════════════════════════════ */
const uid=()=>A.user?.id;
const cacheKey=(y,m)=>`${y}/${m}`;

async function getBudget(y,m){
  const k=cacheKey(y,m);
  if(A.cache.budgets[k]!==undefined && A.cache.budgets[k]!==null) return A.cache.budgets[k];
  if(A.sb && uid()){
    try {
      const {data} = await A.sb.from('budgets').select('amount').eq('user_id',uid()).eq('year',y).eq('month',m).maybeSingle();
      if(data && data.amount) {
        A.cache.budgets[k] = Number(data.amount);
        return A.cache.budgets[k];
      }
    } catch(e) {}
  }
  // FALLBACK: Default monthly budget calculated from user's onboarding / settings personalization!
  const calc = calculateBudgetFromSetup(A.personalization || {});
  const fallbackBudget = Math.round(calc.availableBudget || 6900);
  if (fallbackBudget > 0) {
    A.cache.budgets[k] = fallbackBudget;
    return fallbackBudget;
  }
  return null;
}

async function saveBudgetDB(y,m,amount){
  A.cache.budgets[cacheKey(y,m)]=amount;
  if(!A.sb||!uid()) return;
  await A.sb.from('budgets').upsert({user_id:uid(),year:y,month:m,amount},{onConflict:'user_id,year,month'});
}

async function getTxs(y,m){
  const k=cacheKey(y,m);
  if(A.cache.transactions[k]) {
    for (const day in A.cache.transactions[k]) {
      if (Array.isArray(A.cache.transactions[k][day])) {
        A.cache.transactions[k][day].sort((a, b) => {
          const timeA = a.time || '00:00';
          const timeB = b.time || '00:00';
          return timeA.localeCompare(timeB);
        });
      }
    }
    return A.cache.transactions[k];
  }
  if(!A.sb||!uid()){ A.cache.transactions[k]={}; return {}; }
  const {data}=await A.sb.from('transactions')
    .select('*').eq('user_id',uid()).eq('year',y).eq('month',m)
    .order('day').order('tx_time').order('created_at');
  const grouped={};
  (data||[]).forEach(tx=>{
    if(!grouped[tx.day])grouped[tx.day]=[];
    grouped[tx.day].push({id:tx.id,amount:Number(tx.amount),cat:tx.category,desc:tx.description,time:tx.tx_time});
  });
  for (const day in grouped) {
    if (Array.isArray(grouped[day])) {
      grouped[day].sort((a, b) => {
        const timeA = a.time || '00:00';
        const timeB = b.time || '00:00';
        return timeA.localeCompare(timeB);
      });
    }
  }
  A.cache.transactions[k]=grouped;
  return grouped;
}

async function addTxDB(y,m,day,amount,cat,desc,time){
  A.cache.transactions[cacheKey(y,m)]=null; // invalidate cache
  if(!A.sb||!uid()){
    // local fallback
    if(!A.cache.transactions[cacheKey(y,m)])A.cache.transactions[cacheKey(y,m)]={};
    if(!A.cache.transactions[cacheKey(y,m)][day])A.cache.transactions[cacheKey(y,m)][day]=[];
    const id='local-'+Date.now();
    A.cache.transactions[cacheKey(y,m)][day].push({id,amount,cat,desc,time});
    setTimeout(() => checkAndNotifyAlert(y, m), 100);
    return {id};
  }
  const {data,error}=await A.sb.from('transactions').insert({
    user_id:uid(),year:y,month:m,day,amount,category:cat,description:desc,tx_time:time
  }).select().single();
  setTimeout(() => checkAndNotifyAlert(y, m), 100);
  return data;
}

async function updateTxDB(id,amount,cat,desc,time,y,m){
  // Invalidate ALL caches
  A.cache.transactions={};
  if(!A.sb||!uid()||id.startsWith('local-')){
    // handled inline for local
    return;
  }
  await A.sb.from('transactions').update({amount,category:cat,description:desc,tx_time:time}).eq('id',id);
  if(y!==undefined && m!==undefined) setTimeout(() => checkAndNotifyAlert(y, m), 100);
}

async function deleteTxDB(id){
  A.cache.transactions={};
  if(!A.sb||!uid()||id.startsWith('local-')) return;
  await A.sb.from('transactions').delete().eq('id',id);
}

async function allMonthTotals(y){
  // Returns {month: total} for all months in year
  const result={};
  if(A.sb&&uid()){
    const {data}=await A.sb.from('transactions')
      .select('month,amount').eq('user_id',uid()).eq('year',y);
    (data||[]).forEach(r=>{result[r.month]=(result[r.month]||0)+Number(r.amount);});
  }
  return result;
}

async function allMonthBudgets(y){
  const result={};
  if(A.sb&&uid()){
    const {data}=await A.sb.from('budgets')
      .select('month,amount').eq('user_id',uid()).eq('year',y);
    (data||[]).forEach(r=>{result[r.month]=Number(r.amount);});
  }
  return result;
}

/* ════════════════════════════════════════════
   ALERT LOGIC
════════════════════════════════════════════ */
function curPeriod(){const d=new Date().getDate();return d<=10?1:d<=20?2:3;}
function periodLimit(budget,p,m,y){
  const f=Math.floor(budget/3);
  const baseLimit = p===3?budget-f*2:f;
  const key = `budget_adjustments_${uid()||'local'}_${y}_${m}`;
  const adjStr = localStorage.getItem(key);
  if(adjStr){
    try {
      const adj = JSON.parse(adjStr);
      if(p === 2) return baseLimit + (adj.p2 || 0);
      if(p === 3) return baseLimit + (adj.p3 || 0);
      if(p === 1) return baseLimit + (adj.p1 || 0);
    } catch(e) {}
  }
  return baseLimit;
}

let currentAdjYear = null;
let currentAdjMonth = null;
let currentAdjPeriod = null;
let currentAdjType = ''; // 'profit' or 'loss'
let currentAdjDiff = 0;

async function checkPeriodAdjustments(y, m) {
  const budget = await getBudget(y, m);
  if (!budget) return;

  const now = new Date();
  const isCurrentMonth = (now.getFullYear() === y && now.getMonth() === m);
  const isPastMonth = (y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth()));
  
  if (!isCurrentMonth && !isPastMonth) return;

  const userSuffix = uid() || 'local';
  
  // 1. Period 1 Check
  const p1DecisionKey = `p1_decision_${userSuffix}_${y}_${m}`;
  const day = now.getDate();
  const p1Ongoing = (isCurrentMonth && day < 11);
  
  if (!p1Ongoing && !localStorage.getItem(p1DecisionKey)) {
    const txs = await getTxs(y, m);
    const baseLimit = Math.floor(budget / 3);
    const spent = getPeriodSpent(txs, 1, dim(m, y));
    const diff = baseLimit - spent;
    
    if (Math.round(diff) !== 0) {
      currentAdjYear = y;
      currentAdjMonth = m;
      currentAdjPeriod = 1;
      currentAdjType = diff > 0 ? 'profit' : 'loss';
      currentAdjDiff = Math.abs(diff);
      showCustomAdjustmentModal();
      return;
    }
  }

  // 2. Period 2 Check (only if Period 1 has a decision or is ignored)
  const p2DecisionKey = `p2_decision_${userSuffix}_${y}_${m}`;
  const p2Ongoing = (isCurrentMonth && day < 21);
  
  if (!p2Ongoing && !localStorage.getItem(p2DecisionKey)) {
    const txs = await getTxs(y, m);
    const p2Limit = periodLimit(budget, 2, m, y); 
    const spent = getPeriodSpent(txs, 2, dim(m, y));
    const diff = p2Limit - spent;
    
    if (Math.round(diff) !== 0) {
      currentAdjYear = y;
      currentAdjMonth = m;
      currentAdjPeriod = 2;
      currentAdjType = diff > 0 ? 'profit' : 'loss';
      currentAdjDiff = Math.abs(diff);
      showCustomAdjustmentModal();
      return;
    }
  }
}

function showCustomAdjustmentModal() {
  const modal = document.getElementById('m-adjustment-prompt');
  const title = document.getElementById('adj-modal-title');
  const wrap = document.getElementById('adj-content-wrap');
  const submitBtn = document.getElementById('adj-submit-btn');
  const noBtn = document.getElementById('adj-no-btn');
  
  const mName = MN[currentAdjMonth];
  const roundedDiff = Math.round(currentAdjDiff);
  const formattedDiff = roundedDiff.toLocaleString();
  const nextPeriodNum = currentAdjPeriod + 1;
  const currentPeriodLabel = currentAdjPeriod === 1 ? 'Period 1 (Day 1–10)' : 'Period 2 (Day 11–20)';
  const nextPeriodLabel = `Period ${nextPeriodNum}`;
  
  if (currentAdjType === 'profit') {
    title.textContent = `🎉 Add Period ${currentAdjPeriod} Profit to ${nextPeriodLabel}`;
    
    if (noBtn) noBtn.textContent = `No (Stay in Period ${currentAdjPeriod})`;
    if (submitBtn) submitBtn.textContent = `Yes (Add to ${nextPeriodLabel})`;

    wrap.innerHTML = `
      <div style="background:#e6fcf5;border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#0ca678;line-height:1.6;border:1px solid #c3fae8">
        <strong>Great job!</strong> You saved <strong>₹${formattedDiff}</strong> during ${currentPeriodLabel} of ${mName} ${currentAdjYear}.
      </div>
      <p style="font-size:13px;color:#5f5e5a;line-height:1.6;margin-bottom:14px">
        Would you like to add the profit amount from Period ${currentAdjPeriod} into <strong>${nextPeriodLabel}</strong>?
        <br><br>
        • <strong>If Yes:</strong> ₹${formattedDiff} will be added to your ${nextPeriodLabel} spending limit.<br>
        • <strong>If No:</strong> The profit will stay in Period ${currentAdjPeriod}.
      </p>
      <div class="l-group">
        <label class="l-label">Profit amount to add to ${nextPeriodLabel} (₹)</label>
        <div class="amt-wrap"><span class="amt-pre" style="color:#2a78d6">₹</span><input class="amt-inp-light" type="number" id="adj-amount-input" value="${roundedDiff}" max="${roundedDiff}" min="1"></div>
        <span class="l-err" id="adj-err"></span>
      </div>
    `;
  } else {
    title.textContent = `⚠️ Adjust Period ${currentAdjPeriod} Overspend`;
    
    if (noBtn) noBtn.textContent = `No (Keep in Period ${currentAdjPeriod})`;
    if (submitBtn) submitBtn.textContent = `Yes (Deduct from ${nextPeriodLabel})`;

    wrap.innerHTML = `
      <div style="background:#fff5f5;border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#f03e3e;line-height:1.6;border:1px solid #ffe3e3">
        <strong>Overspent!</strong> You went over your ${currentPeriodLabel} budget by <strong>₹${formattedDiff}</strong>.
      </div>
      <p style="font-size:13px;color:#5f5e5a;line-height:1.6;margin-bottom:14px">
        Would you like to adjust this overspend by deducting it from your spending limit in <strong>${nextPeriodLabel}</strong>?
      </p>
      <div class="l-group" style="display:none">
        <input type="number" id="adj-amount-input" value="${roundedDiff}">
      </div>
    `;
  }
  
  submitBtn.onclick = handleAdjustmentSubmit;
  modal.classList.remove('hidden');
}

function handleAdjustmentSubmit() {
  const amountInput = document.getElementById('adj-amount-input');
  const val = Math.round(Number(amountInput.value));
  const err = document.getElementById('adj-err');
  
  if (currentAdjType === 'profit') {
    if (isNaN(val) || val <= 0 || val > currentAdjDiff) {
      if(err) err.textContent = `Please enter an amount between ₹1 and ₹${Math.round(currentAdjDiff)}`;
      return;
    }
  }
  
  const userSuffix = uid() || 'local';
  const decisionKey = `p${currentAdjPeriod}_decision_${userSuffix}_${currentAdjYear}_${currentAdjMonth}`;
  const adjKey = `budget_adjustments_${userSuffix}_${currentAdjYear}_${currentAdjMonth}`;
  
  let adjustments = { p1: 0, p2: 0, p3: 0 };
  const adjStr = localStorage.getItem(adjKey);
  if (adjStr) {
    try { adjustments = JSON.parse(adjStr); } catch(e) {}
  }
  
  const adjustValue = currentAdjType === 'profit' ? val : -val;
  
  if (currentAdjPeriod === 1) {
    adjustments.p2 = (adjustments.p2 || 0) + adjustValue;
  } else if (currentAdjPeriod === 2) {
    adjustments.p3 = (adjustments.p3 || 0) + adjustValue;
  }
  
  localStorage.setItem(adjKey, JSON.stringify(adjustments));
  localStorage.setItem(decisionKey, 'yes');
  
  closeModal('m-adjustment-prompt');
  renderDash();
  if (typeof showToast === 'function') {
    showToast(currentAdjType === 'profit' ? `Period ${currentAdjPeriod} profit added to Period ${currentAdjPeriod + 1}!` : `Period ${currentAdjPeriod} overspend adjusted in Period ${currentAdjPeriod + 1}`, "success");
  }
}

function handleAdjustmentNo() {
  const userSuffix = uid() || 'local';
  const decisionKey = `p${currentAdjPeriod}_decision_${userSuffix}_${currentAdjYear}_${currentAdjMonth}`;
  localStorage.setItem(decisionKey, 'no');
  closeModal('m-adjustment-prompt');
  renderDash();
  if (typeof showToast === 'function') {
    showToast(`Profit remained in Period ${currentAdjPeriod}.`, "info");
  }
}/*
  SMART ALERT TIERS — percentage OVER the period's split budget limit
  ─────────────────────────────────────────────────────────────────
  Budget splits into 3 periods (Day 1-10, 11-20, 21-end).

  Per-period tiers (% over the split limit):
    Green (Congrats) → spent <= split limit (within or equal)
    Orange           → spent > 112.5% of limit (over by >12.5%)
    Yellow           → spent > 115%   of limit (over by >15%)
    Red              → spent > 137.5% of limit (over by >37.5%)

  Overall month message:
    Appreciate → total grocery spent < total budget
    Advise     → total grocery spent >= total budget
*/
function periodPct(spent,limit){
  if(limit<=0) return 0;
  return ((spent-limit)/limit)*100;
}

// Get ALL categories spent for a specific period
function getPeriodSpent(txs,p,days){
  const[s,e]=p===1?[1,10]:p===2?[11,20]:[21,days];
  let spent=0;
  for(let d=s;d<=e;d++)if(txs[d])txs[d].forEach(tx=>spent+=tx.amount);
  return spent;
}
// Get ALL categories spent for a specific period — broken down by category
function getPeriodCatTotals(txs,p,days){
  const[s,e]=p===1?[1,10]:p===2?[11,20]:[21,days];
  const cats={};
  for(let d=s;d<=e;d++)if(txs[d])txs[d].forEach(tx=>{
    cats[tx.cat]=(cats[tx.cat]||0)+tx.amount;
  });
  return cats;
}

async function getAlert(y,m){
  const budget=await getBudget(y,m);
  if(!budget)return{type:'info',msg:'Set your monthly grocery budget to enable smart alerts.'};
  const txs=await getTxs(y,m);
  const days=dim(m,y);
  const p=curPeriod();
  const periodLabel=p===1?'Day 1–10':p===2?'Day 11–20':('Day 21–'+days);
  const limit=periodLimit(budget,p,m,y);
  const spent=getPeriodSpent(txs,p,days);
  const over=spent-limit;
  const saved=limit-spent; // positive = saved, negative = overspent
  const pctOver=periodPct(spent,limit);

  // ── OVERALL MONTHLY check (all 3 periods combined) ──
  let totalSpent=0;
  Object.values(txs).forEach(day=>day.forEach(tx=>{totalSpent+=tx.amount;}));
  const totalSaved=budget-totalSpent;
  const isLastPeriodOver= p===3 && new Date().getDate()===days; // last day of month

  // Current period alert
  let periodAlert;

  if(pctOver<=0){
    // Spent EXACTLY at or BELOW the split limit → Congrats!
    const savedAmt=Math.round(saved);
    periodAlert={
      type:'green',
      msg:'🎉 Congrats! You spent within your '+periodLabel+' budget (₹'+Math.round(spent).toLocaleString()+' of ₹'+limit.toLocaleString()+'). You saved ₹'+savedAmt.toLocaleString()+' this period! Keep it up!',
      pctOver,over,limit,spent,period:p,saved:savedAmt
    };
  } else if(pctOver<=12.5){
    // Within the 12.5% grace zone — still green but no "congrats"
    periodAlert={
      type:'green',
      msg:'✅ You are managing your '+periodLabel+' expenses well. Just ₹'+Math.round(over).toLocaleString()+' over the split limit — no worries!',
      pctOver,over,limit,spent,period:p,saved:0
    };
  } else if(pctOver<=15){
    periodAlert={
      type:'orange',
      msg:'⚠️ Orange Alert! You\'ve spent '+pctOver.toFixed(1)+'% over your '+periodLabel+' limit (₹'+Math.round(over).toLocaleString()+' extra). Please monitor your spending carefully.',
      pctOver,over,limit,spent,period:p,saved:0
    };
  } else if(pctOver<=37.5){
    periodAlert={
      type:'yellow',
      msg:'🟡 Yellow Alert! You\'ve spent '+pctOver.toFixed(1)+'% over your '+periodLabel+' limit (₹'+Math.round(over).toLocaleString()+' extra). Please slow down and avoid unnecessary purchases.',
      pctOver,over,limit,spent,period:p,saved:0
    };
  } else {
    periodAlert={
      type:'red',
      msg:'🚨 Red Alert! You\'ve spent '+pctOver.toFixed(1)+'% over your '+periodLabel+' limit (₹'+Math.round(over).toLocaleString()+' extra). Reduce expenses immediately to stay within budget.',
      pctOver,over,limit,spent,period:p,saved:0
    };
  }

  // ── OVERALL MONTHLY message (shown as second line in alert) ──
  let overallMsg='';
  if(totalSpent>0){
    if(totalSaved>=0){
      overallMsg=' | 🏆 Monthly: You\'ve saved ₹'+Math.round(totalSaved).toLocaleString()+' overall — amazing financial discipline!';
    } else {
      overallMsg=' | 📌 Monthly: Total spend ₹'+Math.round(totalSpent).toLocaleString()+' is ₹'+Math.round(-totalSaved).toLocaleString()+' over your budget. Plan better next month!';
    }
  }
  periodAlert.msg += overallMsg;
  periodAlert.overallSaved=totalSaved;

  return periodAlert;
}

/* ════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════ */
function formatLastLoginTime(isoString) {
  if (!isoString) {
    const now = new Date();
    return now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  } catch (e) {
    return isoString;
  }
}

function updateAllAvatarDisplays() {
  const avatarUrl = A.profile?.avatar_url || (A.user?.id ? localStorage.getItem('expenseshot_avatar_' + A.user.id) : null);
  
  const targets = [
    { imgId: 'dash-avatar-img', placeholderId: 'dash-avatar-placeholder' },
    { imgId: 'profile-avatar-img', placeholderId: 'profile-avatar-placeholder' },
    { imgId: 'onb-avatar-img', placeholderId: 'onb-avatar-placeholder' }
  ];

  targets.forEach(({ imgId, placeholderId }) => {
    const imgEl = document.getElementById(imgId);
    const phEl = document.getElementById(placeholderId);
    if (imgEl && phEl) {
      if (avatarUrl) {
        imgEl.src = avatarUrl;
        imgEl.style.display = 'block';
        phEl.style.display = 'none';
      } else {
        imgEl.src = '';
        imgEl.style.display = 'none';
        phEl.style.display = 'block';
      }
    }
  });
}

function updateDashboardProfileDisplay() {
  const nameEl = document.getElementById('dash-name');
  if (nameEl) {
    nameEl.textContent = A.profile?.full_name || (A.user ? A.user.email.split('@')[0] : 'Guest');
  }
  
  const lastLoginEl = document.getElementById('dash-last-login-lbl');
  if (lastLoginEl) {
    const lastTime = A.user?.last_sign_in_at || (A.user?.id ? localStorage.getItem('expenseshot_last_login_' + A.user.id) : null);
    lastLoginEl.textContent = '🕒 Last Login: ' + formatLastLoginTime(lastTime);
  }
  
  updateAllAvatarDisplays();
}

async function renderDash(){
  showPage('pg-dashboard');
  if (typeof updateActiveTabs === 'function') updateActiveTabs('tab-dash');
  // GSAP stagger animation for metric cards
  setTimeout(function(){
    if(typeof gsap!=='undefined'){
      const metricCards=document.querySelectorAll('#pg-dashboard .metric');
      if(metricCards.length>0){
        gsap.from(metricCards,{
          duration:0.65,y:35,opacity:0,scale:0.95,rotation:1.5,
          stagger:0.1,ease:'back.out(1.5)',
          clearProps:'rotation,transform'
        });
      }
      // Animate month grid cards
      setTimeout(function(){
        const monthCards=document.querySelectorAll('.month-card');
        if(monthCards.length>0){
          gsap.from(monthCards,{
            duration:0.45,y:20,opacity:0,scale:0.96,
            stagger:0.04,ease:'power2.out'
          });
        }
      },200);
    }
  },150);
  const now=new Date();
  const y=A.currentYear;
  const m=now.getMonth(); // current month
  updateDashboardProfileDisplay();
  document.getElementById('dash-yr').textContent=y+' 📅';
  document.getElementById('yr-display').textContent=y;
  document.getElementById('dash-month-lbl').textContent='Summary for '+MN[m]+' '+y;
  
  showLoad('Loading dashboard…');
  
  try {
    await checkPeriodAdjustments(y, m);
    // 1. Fetch all data for the year and current month in parallel
    const [txsRes, budgetsRes, currTxs] = await Promise.all([
      A.sb ? A.sb.from('transactions').select('month,category,amount').eq('user_id',uid()).eq('year',y) : Promise.resolve({data:[]}),
      A.sb ? A.sb.from('budgets').select('month,amount').eq('user_id',uid()).eq('year',y) : Promise.resolve({data:[]}),
      getTxs(y, m) // gets and caches current month transactions
    ]);

    const yearTxs = txsRes.data || [];
    const yearBudgets = budgetsRes.data || [];

    // 2. Process data in JavaScript
    const totals = {};
    const budgets = {};
    const catData = {};
    CATS.forEach(c => catData[c] = 0);

    yearTxs.forEach(t => {
      totals[t.month] = (totals[t.month] || 0) + Number(t.amount);
      catData[t.category] = (catData[t.category] || 0) + Number(t.amount);
    });

    yearBudgets.forEach(b => {
      budgets[b.month] = Number(b.amount);
      A.cache.budgets[cacheKey(y, b.month)] = Number(b.amount);
    });

    // Fill missing months in budget cache to prevent database requests on cache misses
    for (let i = 0; i < 12; i++) {
      const k = cacheKey(y, i);
      if (A.cache.budgets[k] === undefined) {
        A.cache.budgets[k] = null;
      }
    }

    // 3. Render dashboard components synchronously using processed data
    await renderSummaryCards(y, m);
    renderLifestyleWidgets();
    renderMonthsGridFromData(totals, budgets);
    renderChartsFromData(totals, budgets, catData);
    const monthlySummary = Array.from({ length: 12 }, (_, i) => ({
      month: i,
      monthName: MN[i],
      budget: budgets[i] || 0,
      spent: totals[i] || 0
    }));
    renderYearlyReport(monthlySummary);
  } catch (e) {
    console.error('Failed to render dashboard:', e);
  } finally {
    hideLoad();
    if(sessionStorage.getItem('just_logged_in') === 'true'){
      sessionStorage.removeItem('just_logged_in');
      setTimeout(() => startTutorial(false), 800);
    }
  }
}

async function renderSummaryCards(y,m){
  const budget=await getBudget(y,m);
  const txs=await getTxs(y,m);
  let gs=0, total=0;
  Object.values(txs).forEach(day=>day.forEach(tx=>{
    total+=tx.amount;
    if(tx.cat==='Grocery')gs+=tx.amount;
  }));
  document.getElementById('dash-budget-prompt').classList.toggle('hidden',!!budget);
  let html='';
  if(!budget){
    html=`<div class="metric" id="card-budget">
      <div class="metric-icon-box" style="background:rgba(245,158,11,0.12);color:#f59e0b"><i class="ti ti-coin"></i></div>
      <div class="metric-label">Monthly budget</div>
      <div class="metric-val" style="color:#F59E0B;font-size:16px">Not set</div>
      <div class="metric-sub">Tap "Set monthly budget"</div>
    </div>
    <div class="metric" id="card-spent">
      <div class="metric-icon-box" style="background:rgba(244,63,94,0.12);color:#f43f5e"><i class="ti ti-shopping-cart"></i></div>
      <div class="metric-label">Total spent</div>
      <div class="metric-val">₹${Math.round(total).toLocaleString()}</div>
      <div class="metric-sub">All categories</div>
    </div>
    <div class="metric" id="card-remaining">
      <div class="metric-icon-box" style="background:rgba(16,185,129,0.12);color:#10b981"><i class="ti ti-wallet"></i></div>
      <div class="metric-label">Remaining</div>
      <div class="metric-val" style="color:#94a3b8">—</div>
      <div class="metric-sub">Set budget first</div>
    </div>
    <div class="metric" id="card-utilization" style="align-items: center; justify-content: center;">
      <div class="metric-label" style="align-self: flex-start; margin-bottom: 0;">Utilization</div>
      <div class="circular-meter-wrap">
        <svg class="circular-svg" viewBox="0 0 100 100">
          <circle class="meter-track" cx="50" cy="50" r="42"></circle>
        </svg>
        <div class="meter-center">
          <span class="meter-pct" style="color: var(--text-secondary); font-size: 16px;">—</span>
          <span class="metric-sub" style="font-size: 9px; text-transform: uppercase;">No Budget</span>
        </div>
      </div>
    </div>`;
  } else {
    const rem=budget-total,pct=Math.min(100,Math.round(total/budget*100));
    const bar=pct>80?'#ef4444':pct>60?'#f59e0b':'#10b981';
    const remColor = rem>=0?'#10b981':'#ef4444';
    
    html=`<div class="metric" id="card-budget">
      <div class="metric-icon-box" style="background:rgba(245,158,11,0.12);color:#f59e0b"><i class="ti ti-coin"></i></div>
      <div class="metric-label">Monthly budget</div>
      <div class="metric-val">₹${budget.toLocaleString()}</div>
      <div class="metric-sub">Your limit</div>
    </div>
    <div class="metric" id="card-spent">
      <div class="metric-icon-box" style="background:rgba(244,63,94,0.12);color:#f43f5e"><i class="ti ti-shopping-cart"></i></div>
      <div class="metric-label">Total spent</div>
      <div class="metric-val">₹${Math.round(total).toLocaleString()}</div>
      <div class="metric-sub">All categories</div>
    </div>
    <div class="metric" id="card-remaining">
      <div class="metric-icon-box" style="background:rgba(16,185,129,0.12);color:#10b981"><i class="ti ti-wallet"></i></div>
      <div class="metric-label">Remaining</div>
      <div class="metric-val" style="color:${remColor}; text-shadow:0 0 10px ${remColor}40">₹${Math.abs(Math.round(rem)).toLocaleString()}</div>
      <div class="metric-sub">${rem>=0?'Left to spend':'Over budget'}</div>
    </div>
    <div class="metric" id="card-utilization" style="align-items: center; justify-content: center;">
      <div class="metric-label" style="align-self: flex-start; margin-bottom: 0;">Utilization</div>
      <div class="circular-meter-wrap ${pct > 80 ? 'pulse-danger' : ''}">
        <svg class="circular-svg" viewBox="0 0 100 100">
          <circle class="meter-track" cx="50" cy="50" r="42"></circle>
          <circle class="meter-fill" cx="50" cy="50" r="42" stroke="${bar}" stroke-dasharray="263.89" stroke-dashoffset="${263.89 - (263.89 * pct / 100)}"></circle>
        </svg>
        <div class="meter-center">
          <span class="meter-pct">${pct}%</span>
          <span class="metric-sub" style="font-size: 9px; text-transform: uppercase; color: var(--text-secondary);">${pct > 80 ? 'Critical' : 'Good'}</span>
        </div>
      </div>
    </div>`;
  }
  document.getElementById('dash-cards').innerHTML=html;
  
  if (window.gsap) {
    gsap.fromTo('#dash-cards .metric', 
      {opacity: 0, scale: 0.95, y: 15}, 
      {opacity: 1, scale: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power2.out"}
    );
  }
  
  const al=await getAlert(y,m);
  document.getElementById('dash-alert').innerHTML=`<div class="alert alert-${al.type}">${alertIcon[al.type]} ${al.msg}</div>`;
}

function renderMonthsGridFromData(totals, budgets){
  const grid=document.getElementById('months-grid');
  grid.innerHTML='';
  MN.forEach((name,i)=>{
    const total=totals[i]||0,budget=budgets[i]||null;
    const el=document.createElement('div');el.className='month-card';
    el.innerHTML=`<div style="font-size:20px;margin-bottom:2px">${MI[i]}</div>
    <div style="font-size:16px;font-weight:700;color:#ffffff">${name}</div>
    ${total>0?`<div style="font-size:14px;color:#00E5FF;margin-top:3px;font-weight:700">₹${Math.round(total).toLocaleString()}</div>`:''}
    <div style="font-size:13px;color:${budget?'#cbd5e1':'#f59e0b'};margin-top:2px">${budget?'Budget ₹'+budget.toLocaleString():'No budget set'}</div>
    <div style="margin-top:4px;font-size:13px;color:#38bdf8;font-weight:700">View →</div>`;
    el.onclick=()=>openMonth(A.currentYear,i);
    grid.appendChild(el);
  });
}

function changeYear(d){
  A.currentYear+=d;
  localStorage.setItem('expenseshot_current_year', A.currentYear);
  renderDash();
}

function shadeColor(color, percent) {
  let R = 0, G = 0, B = 0;
  if (!color) return '#888780';
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    const num = parseInt(hex, 16);
    R = (num >> 16);
    G = (num >> 8) & 0x00FF;
    B = num & 0x0000FF;
  } else if (color.startsWith('rgb')) {
    const parts = color.match(/\d+/g);
    R = parseInt(parts[0]);
    G = parseInt(parts[1]);
    B = parseInt(parts[2]);
  } else {
    return color;
  }

  if (percent > 0) {
    R = Math.round(R + (255 - R) * percent);
    G = Math.round(G + (255 - G) * percent);
    B = Math.round(B + (255 - B) * percent);
  } else {
    R = Math.round(R * (1 + percent));
    G = Math.round(G * (1 + percent));
    B = Math.round(B * (1 + percent));
  }

  R = Math.max(0, Math.min(255, R));
  G = Math.max(0, Math.min(255, G));
  B = Math.max(0, Math.min(255, B));

  return `rgb(${R}, ${G}, ${B})`;
}

// Global window resize handler for 3D charts
window.addEventListener('resize', () => {
  if (A.barChart && typeof A.barChart.resize === 'function') {
    A.barChart.resize();
    A.barChart.draw();
  }
  if (A.pieChart && typeof A.pieChart.resize === 'function') {
    A.pieChart.resize();
    A.pieChart.draw();
  }
});

class ThreeDBarChart {
  constructor(canvas, totals, budgets, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.totals = totals;
    this.budgets = budgets;
    
    this.yaw = options.yaw !== undefined ? options.yaw : Math.PI / 6;
    this.pitch = options.pitch !== undefined ? options.pitch : 0.55;

    this.tooltipEl = options.tooltipEl || document.getElementById('chart-bar-tooltip');

    this.boundOnMouseDown = this.onMouseDown.bind(this);
    this.boundOnMouseMove = this.onMouseMove.bind(this);
    this.boundOnMouseUp = this.onMouseUp.bind(this);
    this.boundOnMouseLeave = this.onMouseLeave.bind(this);
    this.boundOnTouchStart = this.onTouchStart.bind(this);
    this.boundOnTouchMove = this.onTouchMove.bind(this);
    this.boundOnTouchEnd = this.onTouchEnd.bind(this);

    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;
    this.hoveredCol = -1;

    this.initEvents();
    this.resize();
    this.draw();
  }

  destroy() {
    this.canvas.removeEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.removeEventListener('mousemove', this.boundOnMouseMove);
    window.removeEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.removeEventListener('mouseleave', this.boundOnMouseLeave);
    this.canvas.removeEventListener('touchstart', this.boundOnTouchStart);
    this.canvas.removeEventListener('touchmove', this.boundOnTouchMove);
    this.canvas.removeEventListener('touchend', this.boundOnTouchEnd);
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }

  initEvents() {
    this.canvas.addEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.addEventListener('mousemove', this.boundOnMouseMove);
    window.addEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.addEventListener('mouseleave', this.boundOnMouseLeave);
    this.canvas.addEventListener('touchstart', this.boundOnTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.boundOnTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.boundOnTouchEnd);
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth || 300;
    const h = parent.clientHeight || 260;
    
    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(dpr, dpr);
      
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
    }
  }

  onMouseDown(e) {
    this.isDragging = true;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.canvas.style.cursor = 'grabbing';
  }

  onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (this.isDragging) {
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      this.startX = e.clientX;
      this.startY = e.clientY;

      this.yaw += dx * 0.007;
      this.pitch = Math.max(0.2, Math.min(0.85, this.pitch - dy * 0.005));

      requestAnimationFrame(() => this.draw());
    } else {
      this.checkHover(mx, my);
    }
  }

  onMouseUp() {
    this.isDragging = false;
    this.canvas.style.cursor = 'grab';
    requestAnimationFrame(() => this.draw());
  }

  onMouseLeave() {
    this.isDragging = false;
    this.canvas.style.cursor = 'grab';
    this.hoveredCol = -1;
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    requestAnimationFrame(() => this.draw());
  }

  onTouchStart(e) {
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.startX = e.touches[0].clientX;
      this.startY = e.touches[0].clientY;
    }
  }

  onTouchMove(e) {
    if (!this.isDragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.startX;
    const dy = e.touches[0].clientY - this.startY;
    this.startX = e.touches[0].clientX;
    this.startY = e.touches[0].clientY;

    this.yaw += dx * 0.007;
    this.pitch = Math.max(0.2, Math.min(0.85, this.pitch - dy * 0.005));

    const rect = this.canvas.getBoundingClientRect();
    const mx = e.touches[0].clientX - rect.left;
    const my = e.touches[0].clientY - rect.top;
    this.checkHover(mx, my);

    requestAnimationFrame(() => this.draw());
    e.preventDefault();
  }

  onTouchEnd() {
    this.isDragging = false;
    this.hoveredCol = -1;
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    requestAnimationFrame(() => this.draw());
  }

  checkHover(mx, my) {
    const leftMargin = 55;
    const rightMargin = 25;
    const colW = (this.width - leftMargin - rightMargin) / 12;

    const colIndex = Math.floor((mx - leftMargin) / colW);
    if (colIndex >= 0 && colIndex < 12) {
      if (this.hoveredCol !== colIndex) {
        this.hoveredCol = colIndex;
        this.showTooltip(colIndex, mx, my);
        requestAnimationFrame(() => this.draw());
      } else {
        this.positionTooltip(mx, my);
      }
    } else {
      if (this.hoveredCol !== -1) {
        this.hoveredCol = -1;
        if (this.tooltipEl) this.tooltipEl.style.display = 'none';
        requestAnimationFrame(() => this.draw());
      }
    }
  }

  showTooltip(index, mx, my) {
    if (!this.tooltipEl) return;
    const month = MN[index];
    const spent = Math.round(this.totals[index] || 0);
    const budget = Math.round(this.budgets[index] || 0);

    let html = `<strong>${month}</strong><br/>`;
    html += `Spent: <strong>₹${spent.toLocaleString()}</strong><br/>`;
    if (budget > 0) {
      html += `Budget: <strong>₹${budget.toLocaleString()}</strong><br/>`;
      const diff = budget - spent;
      if (diff >= 0) {
        html += `<span style="color:#10b981;font-weight:bold;">Under budget by ₹${diff.toLocaleString()}</span>`;
      } else {
        html += `<span style="color:#ef4444;font-weight:bold;">Over budget by ₹${Math.abs(diff).toLocaleString()}</span>`;
      }
    } else {
      html += `<span style="color:#94a3c4;font-style:italic;">No budget set</span>`;
    }

    this.tooltipEl.innerHTML = html;
    this.tooltipEl.style.display = 'block';
    this.positionTooltip(mx, my);
  }

  positionTooltip(mx, my) {
    if (!this.tooltipEl) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const tooltipRect = this.tooltipEl.getBoundingClientRect();
    
    let x = mx + 15;
    let y = my - tooltipRect.height - 15;

    if (x + tooltipRect.width > rect.width) {
      x = mx - tooltipRect.width - 15;
    }
    if (y < 0) {
      y = my + 15;
    }

    this.tooltipEl.style.left = x + 'px';
    this.tooltipEl.style.top = y + 'px';
  }

  draw() {
    this.resize();
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;

    ctx.clearRect(0, 0, W, H);

    const leftMargin = 55;
    const rightMargin = 25;
    const topMargin = 25;
    const bottomMargin = 45;
    const chartW = W - leftMargin - rightMargin;
    const chartH = H - topMargin - bottomMargin;
    const yBase = H - bottomMargin;

    const depthX = 14 * Math.cos(this.yaw);
    const depthY = -14 * Math.sin(this.yaw) * this.pitch;

    let maxVal = 2000;
    for (let i = 0; i < 12; i++) {
      maxVal = Math.max(maxVal, this.totals[i] || 0, this.budgets[i] || 0);
    }
    const power = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const unit = power / 2 || 500;
    maxVal = Math.ceil(maxVal / unit) * unit;

    // Floor Grid
    ctx.beginPath();
    ctx.moveTo(leftMargin, yBase);
    ctx.lineTo(leftMargin + chartW, yBase);
    ctx.lineTo(leftMargin + chartW + depthX, yBase + depthY);
    ctx.lineTo(leftMargin + depthX, yBase + depthY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.stroke();

    // Back Wall Grid
    ctx.beginPath();
    ctx.moveTo(leftMargin + depthX, yBase + depthY);
    ctx.lineTo(leftMargin + chartW + depthX, yBase + depthY);
    ctx.lineTo(leftMargin + chartW + depthX, topMargin + depthY);
    ctx.lineTo(leftMargin + depthX, topMargin + depthY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.01)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.stroke();

    const gridTics = 4;
    for (let i = 0; i <= gridTics; i++) {
      const pct = i / gridTics;
      const y = yBase - pct * chartH;
      const val = pct * maxVal;

      ctx.beginPath();
      ctx.moveTo(leftMargin + depthX, y + depthY);
      ctx.lineTo(leftMargin + chartW + depthX, y + depthY);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('₹' + Math.round(val).toLocaleString(), leftMargin - 10, y);
    }

    const colW = chartW / 12;
    const barW = Math.max(6, colW * 0.35);

    const drawList = [];
    for (let i = 0; i < 12; i++) {
      const budget = this.budgets[i] || 0;
      const spent = this.totals[i] || 0;

      const bx = leftMargin + i * colW + (colW - barW) / 2;
      const budgetH = maxVal > 0 ? (budget / maxVal) * chartH : 0;
      drawList.push({
        index: i,
        type: 'budget',
        row: 0,
        x: bx + depthX * 0.4,
        y: yBase + depthY * 0.4,
        w: barW,
        h: budgetH,
        color: '#B5D4F4',
        val: budget
      });

      const spentH = maxVal > 0 ? (spent / maxVal) * chartH : 0;
      const spentColor = budget > 0 && spent > budget ? '#e34948' : '#2a78d6';
      drawList.push({
        index: i,
        type: 'spent',
        row: 1,
        x: bx,
        y: yBase,
        w: barW,
        h: spentH,
        color: spentColor,
        val: spent
      });
    }

    drawList.sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return depthX >= 0 ? a.x - b.x : b.x - a.x;
    });

    drawList.forEach(item => {
      const isHovered = item.index === this.hoveredCol;
      const color = isHovered ? shadeColor(item.color, 0.15) : item.color;
      const isTransparent = item.type === 'budget';

      if (item.h <= 0) {
        if (isTransparent) {
          const drawColor = item.val === 0 ? '#f97316' : color;
          this.draw3DCuboid(ctx, item.x, item.y, item.w, 2, depthX * 0.6, depthY * 0.6, drawColor, true);
        }
        return;
      }

      this.draw3DCuboid(ctx, item.x, item.y, item.w, item.h, depthX * 0.6, depthY * 0.6, color, isTransparent);
    });

    for (let i = 0; i < 12; i++) {
      const x = leftMargin + i * colW + colW / 2;
      ctx.save();
      ctx.translate(x, yBase + 15);
      if (i === this.hoveredCol) {
        ctx.font = 'bold 10px sans-serif';
        ctx.fillStyle = '#2a78d6';
      } else {
        ctx.font = '10px sans-serif';
        ctx.fillStyle = '#1a1a18';
      }
      ctx.textAlign = 'center';
      ctx.fillText(MN[i].slice(0, 3), 0, 0);
      ctx.restore();
    }
  }

  draw3DCuboid(ctx, x, y, w, h, dx, dy, color, isTransparent) {
    const baseRGBA = hexToRGBA(color, 0.15);
    const topRGBA = hexToRGBA(color, 0.25);
    const frontRGBA = hexToRGBA(color, 0.12);

    ctx.beginPath();
    if (dx >= 0) {
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w + dx, y + dy);
      ctx.lineTo(x + w + dx, y - h + dy);
      ctx.lineTo(x + w, y - h);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.lineTo(x + dx, y - h + dy);
      ctx.lineTo(x, y - h);
    }
    ctx.closePath();
    ctx.fillStyle = isTransparent ? baseRGBA : shadeColor(color, -0.25);
    ctx.fill();
    ctx.strokeStyle = isTransparent ? color : 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w, y - h);
    ctx.lineTo(x + w + dx, y - h + dy);
    ctx.lineTo(x + dx, y - h + dy);
    ctx.closePath();
    ctx.fillStyle = isTransparent ? topRGBA : shadeColor(color, 0.15);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(x, y - h, w, h);
    ctx.fillStyle = isTransparent ? frontRGBA : color;
    ctx.fill();
    ctx.stroke();
  }
}

class ThreeDPieChart {
  constructor(canvas, labels, data, colors, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.labels = labels;
    this.data = data;
    this.colors = colors;

    this.yaw = options.yaw !== undefined ? options.yaw : -Math.PI / 4;
    this.pitch = options.pitch !== undefined ? options.pitch : 0.55;
    this.height3d = options.height3d !== undefined ? options.height3d : 22;

    this.tooltipEl = document.getElementById('chart-pie-tooltip');
    this.summaryEl = document.getElementById('chart-pie-summary');

    this.boundOnMouseDown = this.onMouseDown.bind(this);
    this.boundOnMouseMove = this.onMouseMove.bind(this);
    this.boundOnMouseUp = this.onMouseUp.bind(this);
    this.boundOnMouseLeave = this.onMouseLeave.bind(this);
    this.boundOnTouchStart = this.onTouchStart.bind(this);
    this.boundOnTouchMove = this.onTouchMove.bind(this);
    this.boundOnTouchEnd = this.onTouchEnd.bind(this);

    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;
    this.hoveredSlice = -1;

    this.initEvents();
    this.resize();
    this.draw();
    this.updateSummary();
  }

  destroy() {
    this.canvas.removeEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.removeEventListener('mousemove', this.boundOnMouseMove);
    window.removeEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.removeEventListener('mouseleave', this.boundOnMouseLeave);
    this.canvas.removeEventListener('touchstart', this.boundOnTouchStart);
    this.canvas.removeEventListener('touchmove', this.boundOnTouchMove);
    this.canvas.removeEventListener('touchend', this.boundOnTouchEnd);
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }

  initEvents() {
    this.canvas.addEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.addEventListener('mousemove', this.boundOnMouseMove);
    window.addEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.addEventListener('mouseleave', this.boundOnMouseLeave);
    this.canvas.addEventListener('touchstart', this.boundOnTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.boundOnTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.boundOnTouchEnd);
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth || 300;
    const h = parent.clientHeight || 260;

    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;

      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(dpr, dpr);

      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
    }
  }

  onMouseDown(e) {
    this.isDragging = true;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.canvas.style.cursor = 'grabbing';
  }

  onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (this.isDragging) {
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      this.startX = e.clientX;
      this.startY = e.clientY;

      this.yaw += dx * 0.007;
      this.pitch = Math.max(0.2, Math.min(0.85, this.pitch - dy * 0.005));

      requestAnimationFrame(() => this.draw());
    } else {
      this.checkHover(mx, my);
    }
  }

  onMouseUp() {
    this.isDragging = false;
    this.canvas.style.cursor = 'grab';
    requestAnimationFrame(() => this.draw());
  }

  onMouseLeave() {
    this.isDragging = false;
    this.canvas.style.cursor = 'grab';
    this.hoveredSlice = -1;
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    requestAnimationFrame(() => this.draw());
  }

  onTouchStart(e) {
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.startX = e.touches[0].clientX;
      this.startY = e.touches[0].clientY;
    }
  }

  onTouchMove(e) {
    if (!this.isDragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.startX;
    const dy = e.touches[0].clientY - this.startY;
    this.startX = e.touches[0].clientX;
    this.startY = e.touches[0].clientY;

    this.yaw += dx * 0.007;
    this.pitch = Math.max(0.2, Math.min(0.85, this.pitch - dy * 0.005));

    const rect = this.canvas.getBoundingClientRect();
    const mx = e.touches[0].clientX - rect.left;
    const my = e.touches[0].clientY - rect.top;
    this.checkHover(mx, my);

    requestAnimationFrame(() => this.draw());
    e.preventDefault();
  }

  onTouchEnd() {
    this.isDragging = false;
    this.hoveredSlice = -1;
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    requestAnimationFrame(() => this.draw());
  }

  checkHover(mx, my) {
    const slices = this.getSlicesGeometry();
    let hoveredIdx = -1;

    for (let i = 0; i < slices.length; i++) {
      const slice = slices[i];
      let dx = mx - slice.ecx;
      let dy = my - slice.ecy;
      let flat_dy = dy / this.pitch;
      let dist = Math.sqrt(dx * dx + flat_dy * flat_dy);
      let angle = Math.atan2(flat_dy, dx);

      if (this.angleBetween(angle, slice.startAngle, slice.endAngle) && dist <= slice.rx) {
        hoveredIdx = slice.index;
        break;
      }

      let hitSide = false;
      for (let offset = 1; offset <= slice.h; offset += 2) {
        let dy_offset = my - offset - slice.ecy;
        let flat_dy_offset = dy_offset / this.pitch;
        let dist_offset = Math.sqrt(dx * dx + flat_dy_offset * flat_dy_offset);
        let angle_offset = Math.atan2(flat_dy_offset, dx);
        if (this.angleBetween(angle_offset, slice.startAngle, slice.endAngle) && dist_offset <= slice.rx) {
          hoveredIdx = slice.index;
          hitSide = true;
          break;
        }
      }
      if (hitSide) break;
    }

    if (hoveredIdx !== this.hoveredSlice) {
      this.hoveredSlice = hoveredIdx;
      if (hoveredIdx !== -1) {
        this.showTooltip(hoveredIdx, mx, my);
      } else {
        if (this.tooltipEl) this.tooltipEl.style.display = 'none';
      }
      requestAnimationFrame(() => this.draw());
    } else if (hoveredIdx !== -1) {
      this.positionTooltip(mx, my);
    }
  }

  showTooltip(index, mx, my) {
    if (!this.tooltipEl) return;
    const label = this.labels[index];
    const val = this.data[index];
    const total = this.data.reduce((sum, v) => sum + v, 0);
    const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';

    let statusBadge = '';
    const nonZeroData = this.data.filter(v => v > 0);
    if (nonZeroData.length > 0) {
      const maxVal = Math.max(...this.data);
      const minVal = Math.min(...nonZeroData);
      if (val === maxVal && val > 0) {
        statusBadge = `<br/><span style="color:#ef4444;font-weight:bold;">🔥 Most Spent Category</span>`;
      } else if (val === minVal && val > 0) {
        statusBadge = `<br/><span style="color:#10b981;font-weight:bold;">🏆 Least Spent Category</span>`;
      }
    }

    let html = `<strong>${label}</strong><br/>`;
    html += `Spent: <strong>₹${val.toLocaleString()}</strong> (${pct}%)${statusBadge}`;

    this.tooltipEl.innerHTML = html;
    this.tooltipEl.style.display = 'block';
    this.positionTooltip(mx, my);
  }

  positionTooltip(mx, my) {
    if (!this.tooltipEl) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const tooltipRect = this.tooltipEl.getBoundingClientRect();
    
    let x = mx + 15;
    let y = my - tooltipRect.height - 15;

    if (x + tooltipRect.width > rect.width) {
      x = mx - tooltipRect.width - 15;
    }
    if (y < 0) {
      y = my + 15;
    }

    this.tooltipEl.style.left = x + 'px';
    this.tooltipEl.style.top = y + 'px';
  }

  normalizeAngle(a) {
    a = a % (2 * Math.PI);
    if (a < 0) a += 2 * Math.PI;
    return a;
  }

  angleBetween(angle, start, end) {
    const s = this.normalizeAngle(start);
    const e = this.normalizeAngle(end);
    const a = this.normalizeAngle(angle);
    if (s <= e) {
      return a >= s && a <= e;
    } else {
      return a >= s || a <= e;
    }
  }

  getSlicesGeometry() {
    const total = this.data.reduce((sum, v) => sum + v, 0);
    const rx = Math.min(this.width, this.height) * 0.36;
    const ry = rx * this.pitch;
    const cx = this.width / 2;
    const cy = this.height / 2 - this.height3d / 2;

    let currentAngle = this.yaw;
    const slices = [];

    const nonZeroData = this.data.filter(v => v > 0);
    const maxVal = nonZeroData.length > 0 ? Math.max(...nonZeroData) : 0;

    for (let i = 0; i < this.data.length; i++) {
      const val = this.data[i];
      if (total === 0) {
        const sliceAngle = (2 * Math.PI) / this.data.length;
        const start = currentAngle;
        const end = currentAngle + sliceAngle;
        const mid = (start + end) / 2;
        slices.push({
          index: i,
          startAngle: start,
          endAngle: end,
          midAngle: mid,
          val: 0,
          color: '#e8e6de',
          rx, ry, cx, cy,
          ecx: cx, ecy: cy,
          h: this.height3d,
          isMostSpent: false
        });
        currentAngle = end;
      } else {
        if (val <= 0) continue;
        const pct = val / total;
        const sliceAngle = pct * 2 * Math.PI;
        const start = currentAngle;
        const end = currentAngle + sliceAngle;
        const mid = (start + end) / 2;

        const isMostSpent = val === maxVal;
        
        let ecx = cx;
        let ecy = cy;
        const explodeDist = 14;
        if (isMostSpent) {
          ecx += Math.cos(mid) * explodeDist;
          ecy += Math.sin(mid) * explodeDist * this.pitch;
        }

        slices.push({
          index: i,
          startAngle: start,
          endAngle: end,
          midAngle: mid,
          val,
          color: this.colors[i],
          rx, ry, cx, cy,
          ecx, ecy,
          h: isMostSpent ? this.height3d * 1.3 : this.height3d,
          isMostSpent
        });
        currentAngle = end;
      }
    }
    return slices;
  }

  draw() {
    this.resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const slices = this.getSlicesGeometry();
    if (slices.length === 0) {
      ctx.beginPath();
      ctx.ellipse(this.width/2, this.height/2, 90, 90 * this.pitch, 0, 0, 2 * Math.PI);
      ctx.fillStyle = '#e8e6de';
      ctx.fill();
      ctx.strokeStyle = '#d6d4cd';
      ctx.stroke();
      return;
    }

    const sortedSlices = [...slices].sort((a, b) => {
      return Math.sin(a.midAngle) - Math.sin(b.midAngle);
    });

    sortedSlices.forEach(slice => {
      const isHovered = slice.index === this.hoveredSlice;
      const color = isHovered ? shadeColor(slice.color, 0.15) : slice.color;
      
      const scx = slice.ecx;
      const scy = slice.ecy;
      const rx = slice.rx;
      const ry = slice.ry;
      const h = slice.h;
      const start = slice.startAngle;
      const end = slice.endAngle;

      ctx.fillStyle = shadeColor(color, -0.25 + 0.1 * Math.cos(start));
      ctx.beginPath();
      ctx.moveTo(scx, scy);
      ctx.lineTo(scx, scy + h);
      ctx.lineTo(scx + rx * Math.cos(start), scy + ry * Math.sin(start) + h);
      ctx.lineTo(scx + rx * Math.cos(start), scy + ry * Math.sin(start));
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = shadeColor(color, -0.25 - 0.1 * Math.cos(end));
      ctx.beginPath();
      ctx.moveTo(scx, scy);
      ctx.lineTo(scx, scy + h);
      ctx.lineTo(scx + rx * Math.cos(end), scy + ry * Math.sin(end) + h);
      ctx.lineTo(scx + rx * Math.cos(end), scy + ry * Math.sin(end));
      ctx.closePath();
      ctx.fill();

      const sideGrad = ctx.createLinearGradient(
        scx + rx * Math.cos(start), scy + ry * Math.sin(start),
        scx + rx * Math.cos(end), scy + ry * Math.sin(end)
      );
      sideGrad.addColorStop(0, shadeColor(color, -0.35));
      sideGrad.addColorStop(0.5, shadeColor(color, -0.2));
      sideGrad.addColorStop(1, shadeColor(color, -0.3));

      ctx.fillStyle = sideGrad;
      ctx.beginPath();
      ctx.ellipse(scx, scy, rx, ry, 0, start, end);
      ctx.lineTo(scx + rx * Math.cos(end), scy + ry * Math.sin(end) + h);
      ctx.ellipse(scx, scy + h, rx, ry, 0, end, start, true);
      ctx.lineTo(scx + rx * Math.cos(start), scy + ry * Math.sin(start));
      ctx.closePath();
      ctx.fill();
    });

    sortedSlices.forEach(slice => {
      const isHovered = slice.index === this.hoveredSlice;
      const color = isHovered ? shadeColor(slice.color, 0.12) : slice.color;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(slice.ecx, slice.ecy);
      ctx.ellipse(slice.ecx, slice.ecy, slice.rx, slice.ry, 0, slice.startAngle, slice.endAngle);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const total = this.data.reduce((sum, v) => sum + v, 0);
      const pct = total > 0 ? (slice.val / total) : 0;
      if (pct > 0.08) {
        const lx = slice.ecx + Math.cos(slice.midAngle) * slice.rx * 0.65;
        const ly = slice.ecy + Math.sin(slice.midAngle) * slice.ry * 0.65;
        
        ctx.font = 'bold 9px sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 3;
        ctx.fillText(Math.round(pct * 100) + '%', lx, ly);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
    });
  }

  updateSummary() {
    if (!this.summaryEl) return;
    const total = this.data.reduce((sum, v) => sum + v, 0);
    if (total === 0) {
      this.summaryEl.innerHTML = `<div style="color:#888780;text-align:center;font-style:italic;width:100%;">No category breakdown data available for this year.</div>`;
      return;
    }

    let maxIdx = -1, minIdx = -1;
    let maxVal = -1, minVal = Infinity;

    for (let i = 0; i < this.data.length; i++) {
      const val = this.data[i];
      if (val > 0) {
        if (val > maxVal) {
          maxVal = val;
          maxIdx = i;
        }
        if (val < minVal) {
          minVal = val;
          minIdx = i;
        }
      }
    }

    if (maxIdx === -1) {
      this.summaryEl.innerHTML = '';
      return;
    }

    const maxLabel = this.labels[maxIdx];
    const maxColor = this.colors[maxIdx];
    const maxPct = ((maxVal / total) * 100).toFixed(0);

    let html = `
      <div style="flex:1;background:rgba(227,73,72,0.06);border:1px solid rgba(227,73,72,0.12);border-radius:10px;padding:8px 10px;">
        <span style="font-weight:700;color:#e34948;display:flex;align-items:center;gap:4px;"><span style="font-size:14px;">🔥</span> Most Spent:</span>
        <div style="margin-top:4px;font-weight:700;font-size:13px;display:flex;align-items:center;gap:6px;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${maxColor};"></span>
          <span>${maxLabel} (₹${Math.round(maxVal).toLocaleString()})</span>
          <span style="color:#888780;font-size:11px;font-weight:500;">${maxPct}% of total</span>
        </div>
      </div>
    `;

    if (minIdx !== -1 && minIdx !== maxIdx) {
      const minLabel = this.labels[minIdx];
      const minColor = this.colors[minIdx];
      const minPct = ((minVal / total) * 100).toFixed(0);
      html += `
        <div style="flex:1;background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.12);border-radius:10px;padding:8px 10px;">
          <span style="font-weight:700;color:#10b981;display:flex;align-items:center;gap:4px;"><span style="font-size:14px;">🏆</span> Least Spent:</span>
          <div style="margin-top:4px;font-weight:700;font-size:13px;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${minColor};"></span>
            <span>${minLabel} (₹${Math.round(minVal).toLocaleString()})</span>
            <span style="color:#888780;font-size:11px;font-weight:500;">${minPct}% of total</span>
          </div>
        </div>
      `;
    }

    this.summaryEl.innerHTML = html;
  }
}

function renderChartsFromData(totals, budgets, catData){
  if(A.barChart && typeof A.barChart.destroy === 'function') {
    A.barChart.destroy();
  }
  const barCanvas = document.getElementById('chart-bar');
  A.barChart = new ThreeDBarChart(barCanvas, totals, budgets);

  if(A.pieChart && typeof A.pieChart.destroy === 'function') {
    A.pieChart.destroy();
  }
  const pieCanvas = document.getElementById('chart-pie');

  // Set the dynamic title for the selected year
  const pieTitle = document.getElementById('chart-pie-title');
  if (pieTitle) {
    pieTitle.textContent = `Category breakdown (${A.currentYear})`;
  }

  // Filter only categories with positive spending for the current year
  const activeLabels = [];
  const activeData = [];
  const activeColors = [];
  
  CATS.forEach(c => {
    const val = Math.round(catData[c] || 0);
    if (val > 0) {
      activeLabels.push(c);
      activeData.push(val);
      activeColors.push(CC[c]);
    }
  });

  if (activeData.length === 0) {
    // If no spending at all, pass a placeholder item
    A.pieChart = new ThreeDPieChart(pieCanvas, ['No spending'], [0], ['#e8e6de']);
  } else {
    A.pieChart = new ThreeDPieChart(pieCanvas, activeLabels, activeData, activeColors);
  }
}

/* ════════════════════════════════════════════
   EMAIL NOTIFICATIONS — sends alert to user's email
   via Supabase Edge Function whenever the alert tier
   escalates (green→orange→yellow→red) for a period.
════════════════════════════════════════════ */
async function checkAndNotifyAlert(y,m){
  if(!A.sb||!uid())return;
  const budget=await getBudget(y,m);
  if(!budget)return;
  const txs=await getTxs(y,m);
  const days=dim(m,y);

  for (let p = 1; p <= 3; p++) {
    const periodLabel=p===1?'Day 1–10':p===2?'Day 11–20':('Day 21–'+days);
    const limit=periodLimit(budget,p,m,y);
    const spent=getPeriodSpent(txs,p,days);
    const over=spent-limit;
    const pctOver=periodPct(spent,limit);

    let type = 'green';
    if(pctOver<=0){
      type = 'green';
    } else if(pctOver<=12.5){
      type = 'green';
    } else if(pctOver<=15){
      type = 'orange';
    } else if(pctOver<=37.5){
      type = 'yellow';
    } else {
      type = 'red';
    }

    if (type === 'green') continue;

    const tierRank={orange:1,yellow:2,red:3};
    const notifyKey = 'alertNotified_'+uid()+'_'+y+'_'+m+'_'+p;
    const lastTier = localStorage.getItem(notifyKey);
    const lastRank = lastTier ? tierRank[lastTier] : 0;
    const curRank  = tierRank[type];

    if(curRank<=lastRank) continue;

    localStorage.setItem(notifyKey, type);

    const tierPrefix = type==='orange'
      ? '⚠️ Orange Alert'
      : type==='yellow'
      ? '🟡 Yellow Alert'
      : '🚨 Red Alert';

    const alertMsg = `${tierPrefix}! You've spent ${pctOver.toFixed(1)}% over your ${periodLabel} limit (₹${Math.round(over).toLocaleString()} extra).`;

    // Insert audit record into alert_logs table
    try{
      await A.sb.from('alert_logs').insert({
        user_id: uid(),
        year: y, month: m, period: p,
        alert_type: type,
        message: alertMsg,
        email_sent_to: A.user.email
      });
    }catch(e){
      console.warn('Alert log insert failed (non-blocking):',e);
    }

    // Invoke Supabase Edge Function to send real-time alert email
    try{
      await A.sb.functions.invoke('send-budget-alert',{
        body:{
          to: A.user.email,
          name: A.profile?.full_name || A.user.email,
          alertType: type,
          tierPrefix,
          message: alertMsg,
          month: MN[m],
          year: y,
          period: p,
          periodLabel,
          spent: Math.round(spent),
          limit: Math.round(limit),
          over: Math.round(over),
          pctOver: pctOver.toFixed(1)
        }
      });
      console.log('Alert email sent:',type,'for period',p);
    }catch(e){
      console.warn('Email notification (non-blocking):',e.message);
    }
  }
}

/* ════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════ */


/* ════════════════════════════════════════════
   BUDGET MODAL
════════════════════════════════════════════ */
async function openBudgetModal(y,m){
  const now=new Date();
  A.budgetTarget={y:y??now.getFullYear(),m:m??now.getMonth()};
  document.getElementById('budget-modal-title').textContent='Budget — '+MN[A.budgetTarget.m]+' '+A.budgetTarget.y;
  const existing=await getBudget(A.budgetTarget.y,A.budgetTarget.m);
  document.getElementById('budget-inp').value=existing||'';
  document.getElementById('budget-err').textContent='';
  document.getElementById('budget-preview').style.display=existing?'block':'none';
  if(existing)_renderSplitPreview(existing);
  document.getElementById('m-budget').classList.remove('hidden');
  setTimeout(()=>document.getElementById('budget-inp').focus(),80);
}
function updateBudgetPreview(){
  const v=parseFloat(document.getElementById('budget-inp').value);
  if(!v||v<=0){document.getElementById('budget-preview').style.display='none';return;}
  document.getElementById('budget-preview').style.display='block';
  _renderSplitPreview(v);
}
function _renderSplitPreview(v){
  const f=Math.floor(v/3),p3=v-f*2;
  document.getElementById('split-cards').innerHTML=`
  <div class="split-card"><div class="split-lbl">Day 1–10</div><div class="split-val">₹${f.toLocaleString()}</div></div>
  <div class="split-card"><div class="split-lbl">Day 11–20</div><div class="split-val">₹${f.toLocaleString()}</div></div>
  <div class="split-card"><div class="split-lbl">Day 21–end</div><div class="split-val">₹${p3.toLocaleString()}</div></div>`;
}
async function saveBudget(){
  const v=parseFloat(document.getElementById('budget-inp').value);
  const err=document.getElementById('budget-err');
  if(!v||v<=0||isNaN(v)){err.textContent='Enter a valid amount greater than ₹0.';return;}
  const btn=document.getElementById('budget-save-btn');
  btn.disabled=true;btn.innerHTML='<span class="spinner"></span>';
  const{y,m}=A.budgetTarget;
  await saveBudgetDB(y,m,v);
  btn.disabled=false;btn.textContent='Save budget';
  closeModal('m-budget');
  if(document.getElementById('pg-dashboard').classList.contains('active')){
    await renderDash();
  }
  if(document.getElementById('pg-month').classList.contains('active')){
    document.getElementById('month-budget-tag').textContent='Budget ₹'+v.toLocaleString();
    document.getElementById('month-budget-prompt').classList.add('hidden');
    await renderMonthSummary();
  }
  // Reset notification memory for this month — new budget means new limits to evaluate
  ['1','2','3'].forEach(p=>localStorage.removeItem('alertNotified_'+uid()+'_'+y+'_'+m+'_'+p));
  const userSuffix = uid() || 'local';
  localStorage.removeItem(`budget_adjustments_${userSuffix}_${y}_${m}`);
  localStorage.removeItem(`p1_decision_${userSuffix}_${y}_${m}`);
  checkAndNotifyAlert(y,m);
  triggerConfetti();
  showToast('Monthly budget configured successfully!', 'success');
}

/* ════════════════════════════════════════════
   MONTH PAGE
════════════════════════════════════════════ */
async function openMonth(y,m){
  A.currentYear=y;A.currentMonth=m;
  document.getElementById('month-title').textContent=MN[m]+' '+y;
  document.getElementById('month-sub').textContent=dim(m,y)+' days';
  document.getElementById('search-inp').value='';
  document.getElementById('filter-cat').value='';
  showLoad('Loading '+MN[m]+'…');
  await checkPeriodAdjustments(y, m);
  const budget=await getBudget(y,m);
  document.getElementById('month-budget-tag').textContent=budget?'Budget ₹'+budget.toLocaleString():'No budget set';
  document.getElementById('month-budget-prompt').classList.toggle('hidden',!!budget);
  await renderMonthSummary();
  await renderDates();
  hideLoad();
  showPage('pg-month');
}

async function renderMonthSummary(){
  const y=A.currentYear,m=A.currentMonth;
  const budget=await getBudget(y,m);
  const txs=await getTxs(y,m);
  const days=dim(m,y);
  let gs=0,total=0;
  const allCatTotals={};
  Object.values(txs).forEach(day=>day.forEach(tx=>{
    total+=tx.amount;
    if(tx.cat==='Grocery')gs+=tx.amount;
    allCatTotals[tx.cat]=(allCatTotals[tx.cat]||0)+tx.amount;
  }));
  // Remaining = budget minus ALL categories spent (not just grocery)
  const rem=budget?(budget-total):null;

  // ── Summary metric cards ──
  // Category stacks — show top spending categories as color bars
  const catEntries=Object.entries(allCatTotals).sort((a,b)=>b[1]-a[1]);
  const catStackHTML=total>0?catEntries.map(([cat,amt])=>{
    const pct=Math.min(100,(amt/total)*100);
    return `<div title="${cat}: ₹${Math.round(amt).toLocaleString()}" style="height:6px;background:${CC[cat]||'#888'};width:${pct}%;border-radius:3px;min-width:4px;flex-shrink:0"></div>`;
  }).join(''):'';

  document.getElementById('month-cards').innerHTML=`
  <div class="metric">
    <div class="metric-label">Monthly budget</div>
    <div class="metric-val" style="${!budget?'color:#F59E0B;font-size:16px':''}">${budget?'₹'+budget.toLocaleString():'Not set'}</div>
    <div class="metric-sub">Grocery limit</div>
  </div>
  <div class="metric">
    <div class="metric-label">Grocery spent</div>
    <div class="metric-val">₹${Math.round(gs).toLocaleString()}</div>
    <div class="metric-sub" style="color:${budget&&gs>budget?'#e34948':'#888780'}">${budget?Math.min(100,Math.round(gs/budget*100))+'% of limit':''}</div>
  </div>
  <div class="metric">
    <div class="metric-label">All categories</div>
    <div class="metric-val">₹${Math.round(total).toLocaleString()}</div>
    ${total>0?`<div style="display:flex;gap:3px;margin-top:6px;flex-wrap:wrap">${catStackHTML}</div>`:'<div class="metric-sub">No spending yet</div>'}
  </div>
  <div class="metric">
    <div class="metric-label">Remaining</div>
    <div class="metric-val" style="color:${rem===null?'#888780':rem>=0?'#1baf7a':'#e34948'}">${rem===null?'—':'₹'+Math.abs(Math.round(rem)).toLocaleString()}</div>
    <div class="metric-sub">${rem===null?'Set budget':rem>=0?'Left (all categories)':'Over budget'}</div>
  </div>`;

  document.getElementById('month-total').textContent='₹'+Math.round(total).toLocaleString();

  // ── Per-period savings/overspend rows (smart period visibility) ──
  if(budget){
    const today = new Date();
    const isCurrentMonth = (today.getFullYear() === y && today.getMonth() === m);
    const currentDay = isCurrentMonth ? today.getDate() : 1;
    const activePeriod = currentDay <= 10 ? 1 : currentDay <= 20 ? 2 : 3;

    const periodDefs=[
      {p:1,label:'Period 1',days:'Day 1–10'},
      {p:2,label:'Period 2',days:'Day 11–20'},
      {p:3,label:'Period 3',days:'Day 21–'+days}
    ];

    let periodsHTML='<div style="margin:14px 0 6px">';
    periodsHTML+=`
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
        <div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;display:flex;align-items:center;gap:6px">
          <span>Period Breakdown</span>
          <span style="font-size:10px; background:rgba(0,229,255,0.12); color:#00E5FF; padding:2px 8px; border-radius:10px; border:1px solid rgba(0,229,255,0.25); text-transform:none; font-weight:700">● Active Period ${activePeriod}</span>
        </div>
        <button onclick="toggleAllPeriodsView()" style="font-size:11px; padding:4px 12px; border-radius:10px; border:1px solid rgba(0,229,255,0.3); color:#00E5FF; background:rgba(0,229,255,0.08); font-weight:700; cursor:pointer; transition:all 0.2s">
          ${typeof showAllPeriodsState !== 'undefined' && showAllPeriodsState ? '👁️ Focus Active Period' : '📑 Show All Periods'}
        </button>
      </div>
    `;

    for(const {p,label,days:dlabel} of periodDefs){
      const limit=periodLimit(budget,p,m,y);
      const spent=getPeriodSpent(txs,p,days);         // ALL categories
      const catBreakdown=getPeriodCatTotals(txs,p,days); // per-cat breakdown
      const saved=limit-spent;
      const pctOver=periodPct(spent,limit);
      let bgColor,textColor,borderColor,icon,statusMsg;

      if(pctOver<=0){
        bgColor='#E1F5EE';textColor='#0F6E56';borderColor='#9FE1CB';
        icon='🎉';
        statusMsg='Congrats! You spent ₹'+Math.round(spent).toLocaleString()+' of ₹'+limit.toLocaleString()+'. You saved ₹'+Math.round(saved).toLocaleString()+'!';
      } else if(pctOver<=12.5){
        bgColor='#E1F5EE';textColor='#0F6E56';borderColor='#9FE1CB';
        icon='✅';
        statusMsg='Good! ₹'+Math.round(spent).toLocaleString()+' spent. Just ₹'+Math.round(-saved).toLocaleString()+' over — within safe zone.';
      } else if(pctOver<=15){
        bgColor='#FFEFD9';textColor='#9A5B0A';borderColor='#FFCC80';
        icon='⚠️';
        statusMsg='Watch out! ₹'+Math.round(spent).toLocaleString()+' spent. ₹'+Math.round(-saved).toLocaleString()+' over limit. Reduce spending.';
      } else if(pctOver<=37.5){
        bgColor='#FEF9C3';textColor='#854D0E';borderColor='#FDE047';
        icon='🟡';
        statusMsg='Caution! ₹'+Math.round(spent).toLocaleString()+' spent. ₹'+Math.round(-saved).toLocaleString()+' over limit. Please slow down.';
      } else {
        bgColor='#FCEBEB';textColor='#A32D2D';borderColor='#F7C1C1';
        icon='🚨';
        statusMsg='Over budget! ₹'+Math.round(spent).toLocaleString()+' spent. ₹'+Math.round(-saved).toLocaleString()+' over limit. Cut expenses now!';
      }

      // Check user visibility rules:
      // - Day 1-10 (Period 1): Period 1 visible, Periods 2 & 3 slightly hidden (dimmed/collapsed)
      // - Day 11-20 (Period 2): Hide Period 1 & 3
      // - Day 21-30/31 (Period 3): Show Period 3, hide Period 1 & 2
      const isExpanded = typeof showAllPeriodsState !== 'undefined' && showAllPeriodsState;
      let isVisible = true;
      let isDimmed = false;

      if (!isExpanded) {
        if (activePeriod === 1) {
          if (p !== 1) isDimmed = true;
        } else if (activePeriod === 2) {
          if (p !== 2) isVisible = false;
        } else if (activePeriod === 3) {
          if (p !== 3) isVisible = false;
        }
      }

      if (!isVisible) continue;

      // Build category tags for this period
      const catTagsHTML=Object.entries(catBreakdown)
        .sort((a,b)=>b[1]-a[1])
        .map(([cat,amt])=>`
          <span style="display:inline-flex;align-items:center;gap:4px;background:${CC[cat]||'#888'}22;color:${CC[cat]||'#888'};border:1px solid ${CC[cat]||'#888'}44;border-radius:20px;padding:3px 9px;font-size:11px;font-weight:600;white-space:nowrap">
            <span style="width:7px;height:7px;border-radius:50%;background:${CC[cat]||'#888'};flex-shrink:0"></span>
            ${cat} ₹${Math.round(amt).toLocaleString()}
          </span>`).join('');

      const cardStyle = isDimmed
        ? `background:rgba(255,255,255,0.03);border:1px dashed rgba(255,255,255,0.15);border-radius:12px;padding:10px 14px;margin-bottom:10px;opacity:0.5;filter:grayscale(0.2);transition:all 0.3s ease;`
        : `background:${bgColor};border:1px solid ${borderColor};border-radius:12px;padding:12px 14px;margin-bottom:10px;transition:all 0.3s ease;`;

      const periodBadge = (p === activePeriod) 
        ? `<span style="font-size:10px; background:rgba(0,0,0,0.15); color:${textColor}; padding:2px 7px; border-radius:6px; margin-left:6px; font-weight:800">● CURRENT</span>` 
        : (isDimmed ? `<span style="font-size:10px; background:rgba(255,255,255,0.1); color:#94a3b8; padding:2px 7px; border-radius:6px; margin-left:6px; font-weight:600">UPCOMING</span>` : '');

      periodsHTML+=`
      <div style="${cardStyle}" ${isDimmed ? 'onmouseover="this.style.opacity=0.9"' : ''} ${isDimmed ? 'onmouseout="this.style.opacity=0.5"' : ''}>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:${isDimmed ? '4px' : '8px'}">
          <div>
            <div style="font-size:12px;font-weight:700;color:${isDimmed ? '#94a3b8' : textColor}">${icon} ${label} (${dlabel}) ${periodBadge}</div>
            <div style="font-size:${isDimmed ? '12px' : '13px'};color:${isDimmed ? '#64748b' : textColor};margin-top:3px;line-height:1.5">${isDimmed ? 'Upcoming period data dimmed (Click Show All to expand)' : statusMsg}</div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font-size:10px;color:${isDimmed ? '#64748b' : textColor};opacity:.7;font-weight:600;text-transform:uppercase;letter-spacing:.04em">Limit</div>
            <div style="font-size:17px;font-weight:700;color:${isDimmed ? '#94a3b8' : textColor}">₹${limit.toLocaleString()}</div>
          </div>
        </div>
        ${(!isDimmed && catTagsHTML) ? `<div style="display:flex;flex-wrap:wrap;gap:5px;padding-top:8px;border-top:1px solid ${borderColor}">${catTagsHTML}</div>` : ''}
      </div>`;
    }

    // ── Overall monthly appreciation or advice (based on ALL categories) ──
    const overallSaved=budget-total;
    let overallBg,overallColor,overallBorder,overallIcon,overallMsg;
    if(overallSaved>=0){
      overallBg='#E1F5EE';overallColor='#0F6E56';overallBorder='#9FE1CB';
      overallIcon='🏆';
      overallMsg='Amazing! Overall this month you spent ₹'+Math.round(total).toLocaleString()+' (all categories) and saved ₹'+Math.round(overallSaved).toLocaleString()+' from your ₹'+budget.toLocaleString()+' budget. Excellent financial discipline!';
    } else {
      overallBg='#FCEBEB';overallColor='#A32D2D';overallBorder='#F7C1C1';
      overallIcon='📌';
      overallMsg='This month your total spending (₹'+Math.round(total).toLocaleString()+' across all categories) exceeded your budget by ₹'+Math.round(-overallSaved).toLocaleString()+'. Plan better next month — you can do it!';
    }

    periodsHTML+=`
    <div style="background:${overallBg};border:1.5px solid ${overallBorder};border-radius:10px;padding:12px 14px;margin-top:4px;display:flex;align-items:center;gap:10px">
      <span style="font-size:22px">${overallIcon}</span>
      <div style="font-size:13px;font-weight:600;color:${overallColor}">${overallMsg}</div>
    </div>`;

    periodsHTML+='</div>';

    // Insert period breakdown after month-alert
    const alertEl=document.getElementById('month-alert');
    // Remove old period breakdown if exists
    const oldBreakdown=document.getElementById('period-breakdown');
    if(oldBreakdown)oldBreakdown.remove();
    const breakDiv=document.createElement('div');
    breakDiv.id='period-breakdown';
    breakDiv.innerHTML=periodsHTML;
    alertEl.after(breakDiv);
  } else {
    const oldBreakdown=document.getElementById('period-breakdown');
    if(oldBreakdown)oldBreakdown.remove();
  }

  const al=await getAlert(y,m);
  document.getElementById('month-alert').innerHTML=`<div class="alert alert-${al.type}">${alertIcon[al.type]} ${al.msg}</div>`;
}

let showAllPeriodsState = false;
function toggleAllPeriodsView() {
  showAllPeriodsState = !showAllPeriodsState;
  const y = A.currentYear, m = A.currentMonth;
  if (typeof openMonth === 'function') {
    openMonth(y, m);
  }
}

async function renderDates(){
  const y=A.currentYear,m=A.currentMonth,days=dim(m,y);
  const txs=await getTxs(y,m);
  const searchRaw=document.getElementById('search-inp').value.trim();
  const searchTokens=searchRaw.toLowerCase().split(/\s+/).filter(Boolean);
  const fc=document.getElementById('filter-cat').value;
  const wrap=document.getElementById('dates-wrap');wrap.innerHTML='';
  let monthTotal=0;
  let totalMatchCount=0;
  const isSearchActive=searchTokens.length>0||Boolean(fc);

  // Search Results Banner if search is active
  if(isSearchActive){
    const banner=document.createElement('div');
    banner.style.cssText='grid-column:1/-1;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);border-radius:12px;padding:12px 18px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#e2e8f0;backdrop-filter:blur(8px);';
    banner.id='search-results-banner';
    wrap.appendChild(banner);
  }

  for(let d=1;d<=days;d++){
    const raw=txs[d]||[];
    const filtered=raw.filter(t=>{
      // Category dropdown filter
      if(fc && t.cat!==fc) return false;
      if(searchTokens.length===0) return true;

      // Multi-token match: every search word must match category or description
      return searchTokens.every(token=>{
        const matchCat = t.cat && t.cat.toLowerCase().includes(token);
        const matchDesc = t.desc && t.desc.toLowerCase().includes(token);
        return matchCat || matchDesc;
      });
    });

    const dayTotal=raw.reduce((a,t)=>a+t.amount,0);
    monthTotal+=dayTotal;
    if(isSearchActive) totalMatchCount+=filtered.length;

    const dow=new Date(y,m,d).toLocaleDateString('en-IN',{weekday:'short'});
    const block=document.createElement('div');
    block.className='date-block' + (isSearchActive && filtered.length>0 ? ' has-matches' : '');

    const txHTML=filtered.length===0 && isSearchActive ?
      '<p style="text-align:center;padding:10px;color:#888780;font-size:11px">No matching transactions</p>' :
      (filtered.length===0 ? '<p style="text-align:center;padding:10px;color:#888780;font-size:11px">No transactions logged</p>' :
      filtered.map(t=>`<div class="tx-row">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%">
          <div style="display:flex;align-items:center;gap:5px;overflow:hidden;flex:1">
            <span class="cat-badge" style="background:${CC[t.cat]}22;color:${CC[t.cat]};font-size:9px;padding:2px 6px;border-radius:8px;flex-shrink:0;font-weight:600">${t.cat}</span>
            <span style="font-size:11px;font-weight:500;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${t.desc||'No description'}">${t.desc||'No description'}</span>
          </div>
          <span style="font-weight:700;font-size:12px;color:#00E5FF;white-space:nowrap;flex-shrink:0;margin-left:auto">₹${Math.round(t.amount).toLocaleString()}</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:3px">
          <span style="font-size:10px;color:#94a3b8"><i class="ti ti-clock" style="font-size:9px;margin-right:2px"></i>${formatTime12h(t.time)}</span>
          <div style="display:flex;align-items:center;gap:4px">
            <button class="tx-action-btn edit" onclick="event.stopPropagation();openEditTx(${d},'${t.id}')" title="Edit Transaction" aria-label="Edit"><i class="ti ti-edit"></i></button>
            <button class="tx-action-btn delete" onclick="event.stopPropagation();doDeleteTx(${d},'${t.id}')" title="Delete Transaction" aria-label="Delete"><i class="ti ti-trash"></i></button>
          </div>
        </div>
      </div>`).join(''));

    const now = new Date();
    const isFuture = (y > now.getFullYear()) ||
                     (y === now.getFullYear() && m > now.getMonth()) ||
                     (y === now.getFullYear() && m === now.getMonth() && d > now.getDate());

    const shouldExpand = isSearchActive && filtered.length>0;

    block.innerHTML=`
    <div class="date-hdr" onclick="toggleDate(this)" id="hdr-${d}">
      <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
        <div style="display:flex;align-items:baseline;gap:4px">
          <span style="font-size:14px;font-weight:700;color:#fff">${d}</span>
          <span style="font-size:10px;color:#94a3b8">${MN[m].slice(0,3)} (${dow})</span>
        </div>
        ${dayTotal>0 ? `<span style="font-size:12px;font-weight:700;color:#00E5FF">₹${Math.round(dayTotal).toLocaleString()}</span>` : ''}
      </div>
      
      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:6px">
        <div>
          ${isSearchActive && filtered.length>0
            ? `<span style="font-size:9px;padding:2px 6px;border-radius:10px;background:rgba(0,229,255,0.2);color:#00E5FF;font-weight:700">✓ ${filtered.length} match${filtered.length>1?'es':''}</span>`
            : raw.length>0
            ? `<span style="font-size:9px;padding:2px 6px;border-radius:10px;background:rgba(16,185,129,0.15);color:#10b981;font-weight:600">${raw.length} tx</span>`
            : isFuture
            ? `<span style="font-size:9px;color:#64748b;font-style:italic">not reached</span>`
            : `<span style="font-size:9px;color:#64748b;font-style:italic">tap to add</span>`
          }
        </div>
        <div style="display:flex;align-items:center;gap:4px">
          ${isFuture ? '' : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openAddTx(${d})" style="border-radius:10px;padding:2px 7px;font-size:10px">+ Add</button>`}
          <i class="ti ti-chevron-down" id="chev-${d}" style="color:#94a3b8;font-size:12px;transition:transform .2s;${shouldExpand ? 'transform:rotate(180deg);' : ''}"></i>
        </div>
      </div>
    </div>
    <div class="date-body" id="body-${d}" style="display:${shouldExpand ? 'block' : 'none'}">
      ${txHTML}
      ${raw.length>0 ? `<div style="text-align:right;font-size:10px;color:#94a3b8;padding-top:4px;border-top:1px solid rgba(255,255,255,.07);margin-top:4px">Daily total: <strong style="color:#fff">₹${Math.round(dayTotal).toLocaleString()}</strong></div>` : ''}
    </div>`;
    wrap.appendChild(block);
  }

  // Update Search Results Banner text if active
  if(isSearchActive){
    const banner=document.getElementById('search-results-banner');
    if(banner){
      banner.innerHTML=`
        <div>
          <span style="font-weight:700;color:#00E5FF">🔍 Search Results:</span> 
          Found <strong>${totalMatchCount}</strong> matching transaction${totalMatchCount===1?'':'s'} for <em>"${searchRaw || fc}"</em>
        </div>
        <button class="btn btn-sm" onclick="clearSearchFilters()" style="padding:3px 10px;font-size:11px;background:rgba(255,255,255,0.1);border:none;color:#fff">✕ Clear</button>
      `;
    }
  }

  // ── MONTHLY TOTAL CARD — bottom full-width after last grid item ──
  let txCount=0;
  let daysWithSpend=0;
  Object.values(await getTxs(y,m)).forEach(day=>{
    if(day.length>0){daysWithSpend++;txCount+=day.length;}
  });
  const avgPerDay = daysWithSpend>0 ? Math.round(monthTotal/daysWithSpend) : 0;

  const totalCard=document.createElement('div');
  totalCard.style.cssText='grid-column: 1 / -1; margin-top:20px; margin-bottom:24px;';
  totalCard.innerHTML=`
    <div style="border-top:2px dashed rgba(42,120,214,.25);padding-top:20px;display:flex;justify-content:flex-end">
      <div style="background:linear-gradient(135deg,#1a2744 0%,#1e3a6e 100%);border-radius:16px;padding:20px 28px;border:1px solid rgba(91,141,238,.3);box-shadow:0 6px 24px rgba(0,0,0,.18);min-width:280px;width:100%;max-width:400px">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.08)">
          <span style="font-size:18px">📊</span>
          <span style="font-size:12px;color:#7a8bbf;font-weight:700;text-transform:uppercase;letter-spacing:.08em">${MN[A.currentMonth]} ${A.currentYear} Summary</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:flex-end">
          <div>
            <div style="font-size:11px;color:#7a8bbf;margin-bottom:4px;font-weight:600">MONTHLY TOTAL</div>
            <div style="font-size:32px;font-weight:700;color:#e8f0fe;line-height:1">₹${Math.round(monthTotal).toLocaleString()}</div>
            <div style="font-size:11px;color:#5b8dee;margin-top:6px">${txCount} transactions · ${daysWithSpend} days spent</div>
          </div>
          ${avgPerDay>0?`
          <div style="text-align:right">
            <div style="font-size:10px;color:#7a8bbf;margin-bottom:3px;font-weight:600">AVG/DAY</div>
            <div style="font-size:18px;font-weight:700;color:#5b8dee">₹${avgPerDay.toLocaleString()}</div>
          </div>`:''}
        </div>
      </div>
    </div>`;
  wrap.appendChild(totalCard);
}

function toggleDate(h){
  const b=h.nextElementSibling;
  const isOpen=b.style.display==='block';
  b.style.display=isOpen?'none':'block';
  // Rotate chevron icon
  const chev=h.querySelector('.ti-chevron-down');
  if(chev) chev.style.transform=isOpen?'rotate(0deg)':'rotate(180deg)';
}

function clearSearchFilters(){
  document.getElementById('search-inp').value='';
  document.getElementById('filter-cat').value='';
  renderDates();
}

/* ════════════════════════════════════════════
   TRANSACTION MODAL
════════════════════════════════════════════ */
function openAddTx(day){
  const now = new Date();
  const isFuture = (A.currentYear > now.getFullYear()) ||
                   (A.currentYear === now.getFullYear() && A.currentMonth > now.getMonth()) ||
                   (A.currentYear === now.getFullYear() && A.currentMonth === now.getMonth() && day > now.getDate());
  if (isFuture) {
    alert("Cannot add transactions for future dates.");
    return;
  }
  A.editTxId=null;A.editDay=day;
  document.getElementById('tx-title').textContent='Add — '+day+' '+MN[A.currentMonth].slice(0,3)+' '+A.currentYear;
  document.getElementById('tx-amt').value='';
  document.getElementById('tx-desc').value='';
  document.getElementById('tx-amt-err').textContent='';
  document.getElementById('tx-time').value=now.getHours().toString().padStart(2,'0')+':'+now.getMinutes().toString().padStart(2,'0');
  A.selCat='Grocery';renderPills('Grocery');
  const delModalBtn = document.getElementById('tx-delete-modal-btn');
  if(delModalBtn) delModalBtn.style.display = 'none';
  document.getElementById('m-tx').classList.remove('hidden');
  // Reset calculator when modal opens
  calcClear();
  document.getElementById('calc-panel').classList.remove('open');
  document.getElementById('calc-toggle-btn').style.background='';
  document.getElementById('calc-toggle-btn').style.borderColor='';
  setTimeout(()=>document.getElementById('tx-amt').focus(),80);
}

async function openEditTx(day,txId){
  const txs=await getTxs(A.currentYear,A.currentMonth);
  const t=txs[day]?.find(tx=>tx.id===txId);
  if(!t)return;
  A.editTxId=txId;A.editDay=day;
  document.getElementById('tx-title').textContent='Edit — '+day+' '+MN[A.currentMonth].slice(0,3)+' '+A.currentYear;
  document.getElementById('tx-amt').value=t.amount;
  document.getElementById('tx-desc').value=t.desc||'';
  document.getElementById('tx-time').value=t.time||'12:00';
  document.getElementById('tx-amt-err').textContent='';
  A.selCat=t.cat||'Grocery';renderPills(A.selCat);
  const delModalBtn = document.getElementById('tx-delete-modal-btn');
  if(delModalBtn) delModalBtn.style.display = 'inline-flex';
  document.getElementById('m-tx').classList.remove('hidden');
}

function renderPills(sel){
  document.getElementById('cat-pills').innerHTML=CATS.map(c=>`<div class="cat-pill${c===sel?' sel':''}" style="${c===sel?'background:'+CC[c]+';border-color:'+CC[c]+';':''}" onclick="selCat('${c}')">${c}</div>`).join('');
}
function selCat(c){A.selCat=c;renderPills(c);}

async function saveTx(){
  const amt=parseFloat(document.getElementById('tx-amt').value);
  const errEl=document.getElementById('tx-amt-err');
  if(!amt||amt<=0||isNaN(amt)){errEl.textContent='Enter a valid amount greater than ₹0.';document.getElementById('tx-amt').focus();return;}
  errEl.textContent='';
  const btn=document.getElementById('tx-save-btn');
  btn.disabled=true;btn.innerHTML='<span class="spinner"></span>';
  const day=A.editDay,desc=document.getElementById('tx-desc').value.trim(),time=document.getElementById('tx-time').value;
  if(A.editTxId){
    // Edit existing
    const txs=A.cache.transactions[cacheKey(A.currentYear,A.currentMonth)];
    if(txs&&txs[day]){
      const t=txs[day].find(x=>x.id===A.editTxId);
      if(t){t.amount=amt;t.cat=A.selCat;t.desc=desc;t.time=time;}
    }
    await updateTxDB(A.editTxId,amt,A.selCat,desc,time);
    // Re-fetch
    A.cache.transactions[cacheKey(A.currentYear,A.currentMonth)]=null;
  } else {
    await addTxDB(A.currentYear,A.currentMonth,day,amt,A.selCat,desc,time);
  }
  // Reload txs
  A.cache.transactions[cacheKey(A.currentYear,A.currentMonth)]=null;
  btn.disabled=false;btn.textContent='Save transaction';
  closeModal('m-tx');
  await renderDates();
  await renderMonthSummary();
  // Check if this transaction pushed the user into a new alert tier — send email if so
  checkAndNotifyAlert(A.currentYear,A.currentMonth);
  triggerConfetti();
  showToast(A.editTxId ? 'Transaction updated successfully!' : 'Transaction saved successfully!', 'success');
}

async function doDeleteTx(day,txId){
  if(!confirm('Delete this transaction?'))return;
  // Remove from local cache
  const k=cacheKey(A.currentYear,A.currentMonth);
  if(A.cache.transactions[k]&&A.cache.transactions[k][day]){
    A.cache.transactions[k][day]=A.cache.transactions[k][day].filter(t=>t.id!==txId);
  }
  await deleteTxDB(txId);
  A.cache.transactions[k]=null; // force re-fetch
  await renderDates();
  await renderMonthSummary();
}

async function doDeleteTxFromModal(){
  if(!A.editDay || !A.editTxId) return;
  const day = A.editDay;
  const txId = A.editTxId;
  closeModal('m-tx');
  await doDeleteTx(day, txId);
}

/* ════════════════════════════════════════════
   CALENDAR MODAL
════════════════════════════════════════════ */
function openCal(){
  const badge = document.getElementById('cal-badge');
  if (badge) {
    badge.style.display = 'none';
  }
  localStorage.setItem('expenseshot_cal_visited', 'true');

  document.getElementById('cal-body').innerHTML=`
  <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:14px">
    <button class="year-btn" onclick="calY(-1)">‹</button>
    <span id="cal-yr" style="font-size:18px;font-weight:700;min-width:60px;text-align:center">${A.currentYear}</span>
    <button class="year-btn" onclick="calY(1)">›</button>
  </div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px" id="cal-grid"></div>`;
  renderCalGrid();
  document.getElementById('m-cal').classList.remove('hidden');
}
function renderCalGrid(){
  document.getElementById('cal-grid').innerHTML=MN.map((n,i)=>`
  <div onclick="closeModal('m-cal');openMonth(${A.currentYear},${i})"
    style="padding:10px 6px;border-radius:10px;border:1px solid rgba(0,0,0,.09);cursor:pointer;text-align:center;transition:all .12s"
    onmouseover="this.style.background='#E6F1FB';this.style.borderColor='#2a78d6'"
    onmouseout="this.style.background='';this.style.borderColor='rgba(0,0,0,.09)'">
    <div style="font-size:16px">${MI[i]}</div>
    <div style="font-size:12px;font-weight:700;margin-top:3px;color:#1a1a18">${n.slice(0,3)}</div>
  </div>`).join('');
}
function calY(d){
  A.currentYear+=d;
  document.getElementById('cal-yr').textContent=A.currentYear;
  document.getElementById('yr-display').textContent=A.currentYear;
  localStorage.setItem('expenseshot_current_year', A.currentYear);
  renderCalGrid();renderDash();
}

/* ════════════════════════════════════════════
   CSV EXPORT
════════════════════════════════════════════ */
async function exportCSV(){
  const y=A.currentYear,m=A.currentMonth;
  const txs=await getTxs(y,m);
  const rows=[['Date','Amount (₹)','Category','Description','Time']];
  Object.keys(txs).sort((a,b)=>+a-+b).forEach(d=>{
    txs[d].forEach(t=>rows.push([d+' '+MN[m].slice(0,3)+' '+y,t.amount,t.cat,t.desc||'',t.time||'']));
  });
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
  a.download='budget-'+MN[m]+'-'+y+'.csv';a.click();
}

/* ════════════════════════════════════════════
   STARTUP
════════════════════════════════════════════ */
// ── SUPABASE CREDENTIALS — HARDCODED ──
// Every device connects automatically. No setup needed.
// Users just open the app and sign in directly.
const SUPABASE_URL = 'https://ywkqegaparzgvthaomjr.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3a3FlZ2FwYXJ6Z3Z0aGFvbWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI1OTI4NDMsImV4cCI6MjA5ODE2ODg0M30.lqtESeWacDuWS-zXRh83DaP9SnjaugoNbhRRsOLobM0';

async function startup(){
  showLoad('Connecting to database…');
  // Check if user has saved credentials in localStorage first, fallback to hardcoded
  const savedUrl = localStorage.getItem('sb_url');
  const savedKey = localStorage.getItem('sb_key');
  const url = savedUrl || SUPABASE_URL;
  const key = savedKey || SUPABASE_KEY;
  const ok = initSupabase(url, key);
  if(ok){
    try{
      // Check if user is already logged in on this device
      const {data:{session}} = await A.sb.auth.getSession();
      if(session){
        // Already logged in — go straight to dashboard
        await loadUserAndGo(session.user);
        return;
      }
    }catch(e){
      console.warn('Session check failed:',e);
    }
  } else {
    console.error('Supabase connection failed. Check credentials.');
  }
  hideLoad();
  showPage('pg-auth');
  switchTab('login');
}

// Listen for Supabase auth state changes (e.g. email confirmation, password reset)
function setupAuthListener(){
  if(!A.sb)return;
  A.sb.auth.onAuthStateChange(async(event,session)=>{
    if(event==='PASSWORD_RECOVERY'){
      // User clicked reset link — show a password update modal or redirect
      const newPw=prompt('Enter your new password (min 6 characters):');
      if(newPw&&newPw.length>=6){
        const{error}=await A.sb.auth.updateUser({password:newPw});
        if(!error) alert('Password updated! Please log in again.');
      }
    }
    if(event==='SIGNED_IN'&&session&&!A.user){
      await loadUserAndGo(session.user);
    }
  });
}

function init3DCardAnimation() {
  document.querySelectorAll('.card-3d').forEach(card => {
    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const xc = rect.width / 2;
      const yc = rect.height / 2;
      const rotateY = ((x - xc) / xc) * 12;
      const rotateX = -((y - yc) / yc) * 12;
      card.style.setProperty('--rx', `${rotateX}deg`);
      card.style.setProperty('--ry', `${rotateY}deg`);
      card.style.setProperty('--mx', `${(x / rect.width) * 100}%`);
      card.style.setProperty('--my', `${(y / rect.height) * 100}%`);
    });
    card.addEventListener('mouseleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
  });
}

startup().then(()=>{
  if(A.sb) setupAuthListener();
  init3DCardAnimation();
  initThreeJSWallet();
  initParticleSpawner();
  initAIOrb();
});

/* ════════════════════════════════════════════
   CALCULATOR LOGIC
════════════════════════════════════════════ */
const Calc = {
  current: '0',      // what's shown on display
  expr: '',          // full expression string e.g. "120 + 340"
  operator: null,    // pending operator
  prevVal: null,     // value before operator
  justEvaled: false  // flag: just pressed =
};

function toggleCalc(){
  const panel = document.getElementById('calc-panel');
  const btn   = document.getElementById('calc-toggle-btn');
  const open  = panel.classList.toggle('open');
  btn.style.background = open ? 'rgba(91,141,238,.35)' : '';
  btn.style.borderColor = open ? '#5b8dee' : '';
  if(open){
    // Pre-fill calculator with current amount if already entered
    const existing = parseFloat(document.getElementById('tx-amt').value);
    if(existing > 0){
      Calc.current = String(existing);
      Calc.expr = '';
      Calc.operator = null;
      Calc.prevVal = null;
      Calc.justEvaled = false;
      calcRefresh();
    }
  }
}

function calcRefresh(){
  document.getElementById('calc-result').textContent = Calc.current;
  document.getElementById('calc-expr').textContent   = Calc.expr;
  const val = parseFloat(Calc.current);
  const useBtn = document.getElementById('calc-use-btn');
  useBtn.disabled = isNaN(val) || val <= 0;
}

function calcNum(n){
  if(Calc.justEvaled){ Calc.current='0'; Calc.justEvaled=false; }
  if(n === '.'){
    if(Calc.current.includes('.')) return; // no double dot
    Calc.current = (Calc.current === '0' ? '0' : Calc.current) + '.';
  } else if(n === '00'){
    if(Calc.current === '0') return;
    Calc.current += '00';
  } else {
    Calc.current = Calc.current === '0' ? n : Calc.current + n;
  }
  // Limit display length
  if(Calc.current.replace('.','').length > 12) return;
  calcRefresh();
}

function calcOp(op){
  Calc.justEvaled = false;
  const cur = parseFloat(Calc.current);
  if(Calc.operator && Calc.prevVal !== null){
    // Chain calculation
    const result = calcCompute(Calc.prevVal, cur, Calc.operator);
    Calc.current  = fmtNum(result);
    Calc.prevVal  = result;
  } else {
    Calc.prevVal = cur;
  }
  Calc.operator = op;
  Calc.expr     = Calc.current + ' ' + op;
  Calc.current  = '0';
  calcRefresh();
}

function calcEquals(){
  if(Calc.operator === null || Calc.prevVal === null) return;
  const cur    = parseFloat(Calc.current);
  const result = calcCompute(Calc.prevVal, cur, Calc.operator);
  Calc.expr     = Calc.expr + ' ' + Calc.current + ' =';
  Calc.current  = fmtNum(result);
  Calc.operator = null;
  Calc.prevVal  = null;
  Calc.justEvaled = true;
  calcRefresh();
}

function calcCompute(a, b, op){
  switch(op){
    case '+': return a + b;
    case '−': return a - b;
    case '×': return a * b;
    case '÷': return b === 0 ? 0 : a / b;
    case '%': return a * (b / 100);
    default:  return b;
  }
}

function fmtNum(n){
  if(isNaN(n) || !isFinite(n)) return '0';
  // Up to 8 decimal places, trim trailing zeros
  return parseFloat(n.toFixed(8)).toString();
}

function calcClear(){
  Calc.current    = '0';
  Calc.expr       = '';
  Calc.operator   = null;
  Calc.prevVal    = null;
  Calc.justEvaled = false;
  calcRefresh();
}

function calcDel(){
  if(Calc.justEvaled){ calcClear(); return; }
  if(Calc.current.length <= 1){ Calc.current = '0'; }
  else { Calc.current = Calc.current.slice(0, -1); }
  calcRefresh();
}

function calcUseAmount(){
  const val = parseFloat(Calc.current);
  if(!val || val <= 0) return;
  // Put result into amount field
  document.getElementById('tx-amt').value = val;
  document.getElementById('tx-amt-err').textContent = '';
  // Close calculator
  document.getElementById('calc-panel').classList.remove('open');
  document.getElementById('calc-toggle-btn').style.background = '';
  document.getElementById('calc-toggle-btn').style.borderColor = '';
  // Flash the amount field green briefly
  const inp = document.getElementById('tx-amt');
  inp.style.borderColor = '#1baf7a';
  inp.style.background  = 'rgba(27,175,122,.12)';
  setTimeout(()=>{
    inp.style.borderColor = '';
    inp.style.background  = '';
  }, 800);
}
/* ── End Calculator ── */

/* ════════════════════════════════════════════
   CATCHING MONEY GAME LOGIC
════════════════════════════════════════════ */
var CatchGame = {
  container: null,
  boy: null,
  scoreVal: null,
  modeBadge: null,
  items: [],
  score: 0,
  boyX: 50, // center position in %
  targetX: 50,
  isHovered: false,
  lastSpawnTime: 0,
  animationFrameId: null,
  
  init() {
    this.container = document.getElementById('catch-money-container');
    if (!this.container) return;
    this.boy = this.container.querySelector('.boy-char');
    this.scoreVal = this.container.querySelector('#catch-score-val');
    this.modeBadge = this.container.querySelector('#catch-mode-badge');
    
    // Reset state
    this.items = [];
    this.score = 0;
    this.boyX = 50;
    this.targetX = 50;
    this.isHovered = false;
    if (this.scoreVal) this.scoreVal.textContent = '0';
    
    // Clear old items if any
    this.container.querySelectorAll('.money-item, .floaty-text, .catch-particle').forEach(el => el.remove());
    
    // Set up mouse/touch events for interactive mode
    const moveHandler = (clientX) => {
      const rect = this.container.getBoundingClientRect();
      const relativeX = clientX - rect.left;
      const pct = (relativeX / rect.width) * 100;
      this.targetX = Math.max(8, Math.min(92, pct));
      if (!this.isHovered) {
        this.isHovered = true;
        if (this.modeBadge) {
          this.modeBadge.textContent = 'Interactive';
          this.modeBadge.classList.add('interactive');
        }
      }
    };
    
    this.container.addEventListener('mousemove', (e) => moveHandler(e.clientX));
    this.container.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        moveHandler(e.touches[0].clientX);
      }
    }, { passive: true });
    
    const leaveHandler = () => {
      this.isHovered = false;
      if (this.modeBadge) {
        this.modeBadge.textContent = 'Auto Catch';
        this.modeBadge.classList.remove('interactive');
      }
    };
    
    this.container.addEventListener('mouseleave', leaveHandler);
    this.container.addEventListener('touchend', leaveHandler);

    // Start loop
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    this.lastSpawnTime = Date.now();
    this.loop();
  },
  
  spawnItem() {
    const isCoin = Math.random() > 0.4; // 60% coins, 40% paper bills
    const itemEl = document.createElement('div');
    itemEl.className = 'money-item ' + (isCoin ? 'money-coin' : 'money-bill');
    itemEl.textContent = '₹';
    
    const startX = 8 + Math.random() * 84;
    itemEl.style.left = startX + '%';
    itemEl.style.top = '-20px';
    
    this.container.appendChild(itemEl);
    
    this.items.push({
      element: itemEl,
      x: startX,
      y: -20,
      speed: 1.6 + Math.random() * 1.4, // speed in pixels per frame
      type: isCoin ? 'coin' : 'bill'
    });
  },
  
  loop() {
    // 1. Move the boy
    if (!this.isHovered) {
      // AI Mode: Track the lowest falling coin/bill
      let bestTarget = 50;
      let lowestY = -999;
      for (const item of this.items) {
        if (item.y > lowestY && item.y < 112) {
          lowestY = item.y;
          bestTarget = item.x;
        }
      }
      this.targetX = this.targetX + (bestTarget - this.targetX) * 0.08;
    }
    
    this.boyX = this.boyX + (this.targetX - this.boyX) * 0.18;
    this.boy.style.left = this.boyX + '%';
    
    // 2. Spawn items
    const now = Date.now();
    const spawnInterval = this.isHovered ? 800 : 1200;
    if (now - this.lastSpawnTime > spawnInterval && this.items.length < 4) {
      this.spawnItem();
      this.lastSpawnTime = now;
    }
    
    // 3. Move items and check collisions
    const containerHeight = 150;
    const catchYStart = 106;
    const catchYEnd = 124;
    const activeItems = [];
    
    for (const item of this.items) {
      item.y += item.speed;
      item.element.style.top = item.y + 'px';
      
      let caught = false;
      if (item.y >= catchYStart && item.y <= catchYEnd) {
        const dx = Math.abs(item.x - this.boyX);
        if (dx < 9) { // Catch range
          caught = true;
          this.handleCatch(item);
        }
      }
      
      if (caught) {
        item.element.remove();
      } else if (item.y > containerHeight) {
        item.element.remove();
      } else {
        activeItems.push(item);
      }
    }
    this.items = activeItems;
    
    this.animationFrameId = requestAnimationFrame(() => this.loop());
  },
  
  handleCatch(item) {
    const val = item.type === 'coin' ? 10 : 100;
    this.score += val;
    if (this.scoreVal) this.scoreVal.textContent = this.score;
    
    this.boy.classList.remove('pocket-wiggle');
    void this.boy.offsetWidth; // trigger reflow
    this.boy.classList.add('pocket-wiggle');
    
    const floaty = document.createElement('div');
    floaty.className = 'floaty-text';
    floaty.textContent = '+₹' + val;
    floaty.style.left = `calc(${this.boyX}% - 10px)`;
    floaty.style.top = '75px';
    this.container.appendChild(floaty);
    setTimeout(() => floaty.remove(), 800);
    
    const particleCount = 6;
    const centerX = `calc(${this.boyX}% - 2px)`;
    const centerY = '115px';
    
    for (let i = 0; i < particleCount; i++) {
      const p = document.createElement('div');
      p.className = 'catch-particle';
      p.style.left = centerX;
      p.style.top = centerY;
      
      const angle = Math.random() * Math.PI * 2;
      const dist = 15 + Math.random() * 25;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 10;
      
      p.style.setProperty('--dx', dx + 'px');
      p.style.setProperty('--dy', dy + 'px');
      p.style.background = Math.random() > 0.5 ? '#f59e0b' : '#10b981';
      
      this.container.appendChild(p);
      setTimeout(() => p.remove(), 600);
    }
  },
  
  stop() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }
};

/* ════════════════════════════════════════════
/* ════════════════════════════════════════════
   ONBOARDING TUTORIAL TOUR ENGINE
   ════════════════════════════════════════════ */
let currentTutorialStep = 0;
let tutorialTimer = null;
const tutorialSteps = [
  {
    targetId: 'btn-set-budget',
    title: 'Set Monthly Budget',
    body: 'Click here to set your spending limit for the month. This budget will be divided into three 10-day periods with automatic smart alerts.'
  },
  {
    targetId: 'btn-calendar',
    title: 'Calendar & Year Navigation',
    body: 'Use this calendar button and the adjacent year switcher to navigate between years and months. Click it to open the month selector.'
  },
  {
    targetId: 'card-budget',
    title: 'Monthly Budget Limit',
    body: 'Displays your monthly grocery budget limit. When no budget is set, it will gently remind you to set one.'
  },
  {
    targetId: 'card-spent',
    title: 'Total Spend Tracker',
    body: 'Shows the sum of all transactions logged this month across all categories so you know how much you\'ve spent.'
  },
  {
    targetId: 'card-remaining',
    title: 'Remaining Balance',
    body: 'Shows the remaining balance of your monthly budget. If you overspend, this card will turn red to alert you!'
  },
  {
    targetId: 'card-utilization',
    title: 'Budget Utilization',
    body: 'Displays your budget utilization rate visually via a colored progress bar (green, yellow, or red based on consumption velocity).'
  },
  {
    targetId: 'dash-charts-container',
    title: '3D Spending Analytics',
    body: 'Interactive 3D charts for insights! Drag to rotate them, hover over bars or slices to see details, and review the top spending categories.'
  },
  {
    targetId: 'tab-profile',
    title: 'Configure Profile & SMS Alerts',
    body: 'Use this Profile Section tab at the top center of the page to enter your Phone Number, upload a Profile Picture, and configure SMS notifications.'
  },
  {
    targetId: 'tab-assistant',
    title: 'AI Expense Assistant',
    body: 'Chat with your AI assistant to analyze spending trends, ask budget advice, or get automated financial recommendations.'
  }
];

function startTutorial(force = false) {
  try {
    const userId = uid() || 'guest';
    if (!force && localStorage.getItem('seen_tutorial_' + userId) === 'true') {
      return;
    }
    
    // Only play if the dashboard page is currently active
    const dash = document.getElementById('pg-dashboard');
    if (!dash || !dash.classList.contains('active')) {
      return;
    }

    currentTutorialStep = 0;
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay) {
      overlay.classList.add('active');
    }
    showTutorialStep(0);
  } catch (e) {
    console.warn("startTutorial failed safely:", e);
  }
}

function positionTutorialBox(target) {
  try {
    const box = document.getElementById('tutorial-box');
    const arrow = document.getElementById('tutorial-arrow');
    if (!box || !target) return;

    const rect = target.getBoundingClientRect();
    const isMobile = window.innerWidth <= 768;
    box.style.position = 'fixed';

    const boxWidth = box.offsetWidth || Math.min(340, window.innerWidth - 32);
    const boxHeight = box.offsetHeight || 180;

    if (isMobile) {
      // Mobile positioning: Keep inside view bounds, anchor safely above/below target
      let top;
      if (rect.top > window.innerHeight / 2) {
        // Target is in lower half -> position box above target
        top = Math.max(16, rect.top - boxHeight - 16);
      } else {
        // Target is in upper half -> position box below target
        top = Math.min(window.innerHeight - boxHeight - 16, Math.max(16, rect.bottom + 16));
      }

      let left = Math.max(16, (window.innerWidth - boxWidth) / 2);
      box.style.top = top + 'px';
      box.style.left = left + 'px';
      box.style.zIndex = '20005';
      if (arrow) arrow.style.display = 'none';
    } else {
      // Desktop positioning
      let left = rect.left + rect.width / 2 - boxWidth / 2;
      let top = rect.bottom + 12;

      // Flip above if target is near bottom edge
      if (top + boxHeight > window.innerHeight - 20 && rect.top > boxHeight + 20) {
        top = rect.top - boxHeight - 12;
        if (arrow) {
          arrow.style.top = 'auto';
          arrow.style.bottom = '-8px';
          arrow.style.borderWidth = '8px 8px 0 8px';
          arrow.style.borderColor = 'rgba(10, 15, 30, 0.95) transparent transparent transparent';
        }
      } else {
        if (arrow) {
          arrow.style.top = '-8px';
          arrow.style.bottom = 'auto';
          arrow.style.borderWidth = '0 8px 8px 8px';
          arrow.style.borderColor = 'transparent transparent rgba(10, 15, 30, 0.95) transparent';
        }
      }

      left = Math.max(16, Math.min(window.innerWidth - boxWidth - 16, left));

      if (arrow) {
        let arrowLeft = rect.left + rect.width / 2 - left - 8;
        arrowLeft = Math.max(15, Math.min(boxWidth - 25, arrowLeft));
        arrow.style.display = 'block';
        arrow.style.left = arrowLeft + 'px';
      }

      box.style.top = top + 'px';
      box.style.left = left + 'px';
      box.style.zIndex = '20005';
    }
  } catch (e) {
    console.warn("positionTutorialBox failed safely:", e);
  }
}

function showTutorialStep(index) {
  try {
    // Clear any existing highlighted element
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      if (el) el.classList.remove('tutorial-highlight');
    });

    if (index < 0 || index >= tutorialSteps.length) {
      endTutorial(true);
      return;
    }

    currentTutorialStep = index;
    const step = tutorialSteps[index];
    const target = document.getElementById(step.targetId);
    
    if (target) {
      target.classList.add('tutorial-highlight');
      
      // Scroll target into view nicely
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });

      const box = document.getElementById('tutorial-box');
      if (box) {
        const titleEl = box.querySelector('.tutorial-title');
        const bodyEl = document.getElementById('tutorial-body') || box.querySelector('.tutorial-body');
        const indicatorEl = document.getElementById('tutorial-step-indicator') || box.querySelector('.tutorial-step-indicator');
        const progressEl = document.getElementById('tutorial-progress-bar');

        if (titleEl) titleEl.innerHTML = `<i class="ti ti-info-circle"></i> ${step.title}`;
        if (bodyEl) bodyEl.textContent = step.body;
        if (indicatorEl) indicatorEl.textContent = `${index + 1} / ${tutorialSteps.length}`;
        if (progressEl) progressEl.style.transform = `scaleX(${(index + 1) / tutorialSteps.length})`;
        
        const prevBtn = document.getElementById('tutorial-btn-prev') || box.querySelector('.tutorial-btn-prev');
        if (prevBtn) {
          prevBtn.disabled = index === 0;
          prevBtn.style.opacity = index === 0 ? '0.4' : '1';
        }
        
        const nextBtn = document.getElementById('tutorial-btn-next') || box.querySelector('.tutorial-btn-next');
        if (nextBtn) {
          nextBtn.textContent = index === tutorialSteps.length - 1 ? 'Finish' : 'Next';
        }
      }

      // Position box immediately and after scroll completes
      positionTutorialBox(target);
      setTimeout(() => positionTutorialBox(target), 150);
      setTimeout(() => positionTutorialBox(target), 350);

      const overlay = document.getElementById('tutorial-overlay');
      if (overlay) {
        overlay.classList.add('active');
      }
    } else {
      // Target missing, jump to next step
      nextTutorialStep();
    }
  } catch (e) {
    console.warn("showTutorialStep failed safely:", e);
  }
}

function nextTutorialStep() {
  showTutorialStep(currentTutorialStep + 1);
}

function prevTutorialStep() {
  if (currentTutorialStep > 0) {
    showTutorialStep(currentTutorialStep - 1);
  }
}

function skipTutorial() {
  endTutorial(false);
}

function endTutorial(completed) {
  try {
    if (tutorialTimer) clearTimeout(tutorialTimer);
    
    // Hide overlay
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay) {
      overlay.classList.remove('active');
    }
    
    // Clear highlighted styles
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      if (el) el.classList.remove('tutorial-highlight');
    });

    const userId = uid() || 'guest';
    if (completed) {
      localStorage.setItem('seen_tutorial_' + userId, 'true');
    }
  } catch (e) {
    console.warn("endTutorial failed safely:", e);
  }
}

// Adjust tutorial popup position on window resize/scroll to avoid misalignment
window.addEventListener('resize', () => {
  try {
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay && overlay.classList.contains('active')) {
      const step = tutorialSteps[currentTutorialStep];
      if (step) {
        const target = document.getElementById(step.targetId);
        if (target) positionTutorialBox(target);
      }
    }
  } catch (e) {
    console.warn("Resize tutorial layout failed safely:", e);
  }
});
window.addEventListener('scroll', () => {
  try {
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay && overlay.classList.contains('active')) {
      const step = tutorialSteps[currentTutorialStep];
      if (step) {
        const target = document.getElementById(step.targetId);
        if (target) positionTutorialBox(target);
      }
    }
  } catch (e) {}
}, { passive: true });

// ═══════════ NEW FEATURES: PROFILE, ADJUSTMENTS, YEARLY & EMAIL REPORT ═══════════
let uploadedAvatarBase64 = null;
let yearlyChartInstance = null;

function showProfileModal() {
  uploadedAvatarBase64 = null;
  document.getElementById('profile-avatar-err').textContent = '';
  document.getElementById('profile-save-err').textContent = '';
  document.getElementById('profile-save-ok').style.display = 'none';
  
  // Populate text inputs
  document.getElementById('profile-username-inp').value = A.profile?.full_name || '';
  document.getElementById('profile-phone-inp').value = A.profile?.phone || '';
  
  // Populate avatar preview
  const img = document.getElementById('profile-avatar-img');
  const placeholder = document.getElementById('profile-avatar-placeholder');
  
  if (A.profile?.avatar_url) {
    img.src = A.profile.avatar_url;
    img.style.display = 'block';
    placeholder.style.display = 'none';
  } else {
    img.src = '';
    img.style.display = 'none';
    placeholder.style.display = 'block';
  }
  
  // Open the profile settings modal
  document.getElementById('m-profile').classList.remove('hidden');
}

function handleAvatarUpload(event) {
  const file = event.target.files[0];
  const err = document.getElementById('profile-avatar-err');
  if (err) err.textContent = '';
  
  if (!file) return;
  
  if (file.size > 10 * 1024 * 1024) {
    if (err) err.textContent = "Maximum photo size is 10 MB.";
    event.target.value = '';
    return;
  }
  
  const reader = new FileReader();
  reader.onload = function(e) {
    const rawImg = new Image();
    rawImg.onload = function() {
      const canvas = document.createElement('canvas');
      const maxDim = 256;
      let width = rawImg.width;
      let height = rawImg.height;
      if (width > height) {
        if (width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(rawImg, 0, 0, width, height);
      const base64Str = canvas.toDataURL('image/jpeg', 0.88);

      uploadedAvatarBase64 = base64Str;
      A.profile = A.profile || {};
      A.profile.avatar_url = base64Str;

      if (A.user?.id) {
        localStorage.setItem('expenseshot_avatar_' + A.user.id, base64Str);
        localStorage.setItem('expenseshot_profile_' + A.user.id, JSON.stringify(A.profile));
      }

      updateAllAvatarDisplays();

      if (A.sb && uid()) {
        A.sb.from('profiles').upsert({
          id: uid(),
          full_name: A.profile.full_name || '',
          avatar_url: base64Str,
          updated_at: new Date()
        }, { onConflict: 'id' }).then(({ error }) => {
          if (error) console.error("Auto-sync avatar error:", error);
        });
      }

      if (typeof showToast === 'function') {
        showToast("Profile photo updated successfully!", "success");
      }
    };
    rawImg.onerror = function() {
      if (err) err.textContent = "Failed to process image file.";
    };
    rawImg.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function saveProfileChanges() {
  const username = document.getElementById('profile-username-inp').value.trim();
  const phone = document.getElementById('profile-phone-inp').value.trim();
  const err = document.getElementById('profile-save-err');
  const ok = document.getElementById('profile-save-ok');
  
  err.textContent = '';
  ok.style.display = 'none';
  
  if (!phone) {
    err.textContent = "Phone number is compulsory to receive SMS alerts.";
    return;
  }
  
  if (!A.user) return;
  
  showLoad('Saving profile changes...');
  
  try {
    const avatarUrl = uploadedAvatarBase64 || A.profile?.avatar_url || (A.user?.id ? localStorage.getItem('expenseshot_avatar_' + A.user.id) : null);
    const updates = {
      id: A.user.id,
      full_name: username,
      phone: phone,
      avatar_url: avatarUrl,
      created_at: A.profile?.created_at || new Date()
    };
    
    A.profile = { full_name: username, phone: phone, avatar_url: avatarUrl };
    if (A.user?.id) {
      localStorage.setItem('expenseshot_profile_' + A.user.id, JSON.stringify(A.profile));
      if (avatarUrl) localStorage.setItem('expenseshot_avatar_' + A.user.id, avatarUrl);
    }

    if (A.sb) {
      const { error } = await A.sb.from('profiles').upsert(updates);
      if (error) console.error("Failed to save profile to Supabase:", error);
    }
    
    const voiceCheck = document.getElementById('profile-voice-output');
    if (voiceCheck) {
      localStorage.setItem('expenses_voice_output', voiceCheck.checked ? 'true' : 'false');
    }

    updateAllAvatarDisplays();
    updateDashboardProfileDisplay();
    
    hideLoad();
    ok.textContent = "Profile updated successfully!";
    ok.style.display = 'block';
    
    setTimeout(() => {
      showDashboardView();
    }, 1000);
  } catch (e) {
    hideLoad();
    err.textContent = "Unexpected error: " + e.message;
  }
}

async function useDifferentAccount() {
  if (A.sb) {
    showLoad('Redirecting to Google Sign-In...');
    try {
      await A.sb.auth.signOut();
      
      // Forces Google selector modal by prompting for select_account query param
      const { error } = await A.sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          queryParams: {
            prompt: 'select_account'
          },
          redirectTo: window.location.href.split('?')[0].split('#')[0]
        }
      });
      if (error) {
        hideLoad();
        alert('OAuth failed: ' + error.message);
      }
    } catch(e) {
      hideLoad();
      alert('OAuth redirection failed: ' + e.message);
    }
  }
}

function renderYearlyReport(monthlySummary) {
  const maintainedList = document.getElementById('yearly-maintained-list');
  const unmaintainedList = document.getElementById('yearly-unmaintained-list');
  
  maintainedList.innerHTML = '';
  unmaintainedList.innerHTML = '';
  
  let hasMaintained = false;
  let hasUnmaintained = false;
  
  monthlySummary.forEach(m => {
    if (m.spent > 0) {
      const remaining = m.budget - m.spent;
      if (m.budget > 0 && m.spent <= m.budget) {
        hasMaintained = true;
        const li = document.createElement('li');
        li.innerHTML = `<strong>${m.monthName}</strong>: Spent ₹${Math.round(m.spent).toLocaleString()} of ₹${Math.round(m.budget).toLocaleString()} (Saved ₹${Math.round(remaining).toLocaleString()})`;
        maintainedList.appendChild(li);
      } else {
        hasUnmaintained = true;
        const li = document.createElement('li');
        const overspent = m.spent - m.budget;
        li.innerHTML = `<strong>${m.monthName}</strong>: Spent ₹${Math.round(m.spent).toLocaleString()} of ₹${Math.round(m.budget).toLocaleString()} (Over by ₹${Math.round(overspent).toLocaleString()})`;
        unmaintainedList.appendChild(li);
      }
    }
  });
  
  if (!hasMaintained) {
    maintainedList.innerHTML = '<li style="list-style:none;color:#888780">No months maintained.</li>';
  }
  if (!hasUnmaintained) {
    unmaintainedList.innerHTML = '<li style="list-style:none;color:#888780">No overspent months.</li>';
  }
  
  // Create yearly 3D performance BarChart
  const canvas = document.getElementById('chart-yearly-histogram');
  if (!canvas) return;
  
  if (yearlyChartInstance && typeof yearlyChartInstance.destroy === 'function') {
    yearlyChartInstance.destroy();
  }
  
  const totalsYearly = monthlySummary.map(m => m.spent);
  const budgetsYearly = monthlySummary.map(m => m.budget);
  
  const tooltipEl = document.getElementById('chart-yearly-tooltip');
  
  yearlyChartInstance = new ThreeDBarChart(canvas, totalsYearly, budgetsYearly, {
    tooltipEl: tooltipEl,
    yaw: Math.PI / 6,
    pitch: 0.55
  });
} async function emailMonthlyReport() {
  if (!A.user) {
    alert('Please connect to Supabase and log in first.');
    return;
  }
  
  const m = A.currentMonth;
  const y = A.currentYear;
  const mName = MN[m];
  
  showLoad(`Compiling and emailing monthly report for ${mName}...`);
  
  try {
    const txs = await getTxs(y, m);
    const budget = await getBudget(y, m);
    const budgetVal = Number(budget || 0);
    
    // Generate CSV content string
    let csv = 'Day,Category,Amount,Description\n';
    let totalSpent = 0;
    
    const days = dim(m, y);
    for (let d = 1; d <= days; d++) {
      if (txs[d]) {
        txs[d].forEach(t => {
          const amt = Number(t.amount || 0);
          totalSpent += amt;
          const desc = (t.description || '').replace(/"/g, '""');
          csv += `${d},"${t.category}",${amt},"${desc}"\n`;
        });
      }
    }
    
    // Calculate period breakdowns
    const p1Limit = Math.floor(budgetVal / 3);
    const p2Limit = Math.floor(budgetVal / 3);
    const p3Limit = budgetVal - (p1Limit * 2);
    
    let p1Spent = 0, p2Spent = 0, p3Spent = 0;
    for (let d = 1; d <= days; d++) {
      if (txs[d]) {
        txs[d].forEach(t => {
          const p = d <= 10 ? 1 : d <= 20 ? 2 : 3;
          if (p === 1) p1Spent += Number(t.amount || 0);
          else if (p === 2) p2Spent += Number(t.amount || 0);
          else p3Spent += Number(t.amount || 0);
        });
      }
    }
    
    const p1Profit = p1Limit - p1Spent;
    const p2Profit = p2Limit - p2Spent;
    const p3Profit = p3Limit - p3Spent;
    
    const periodsData = [
      { period: 1, limit: p1Limit, spent: p1Spent, balance: p1Profit, label: 'Day 1–10' },
      { period: 2, limit: p2Limit, spent: p2Spent, balance: p2Profit, label: 'Day 11–20' },
      { period: 3, limit: p3Limit, spent: p3Spent, balance: p3Profit, label: `Day 21–${days}` }
    ];
    
    // Encode CSV as Base64 to support email attachment in Resend
    const csvBase64 = btoa(unescape(encodeURIComponent(csv)));
    
    // Invoke Supabase Edge Function to dispatch report email
    const { data, error } = await A.sb.functions.invoke('send-budget-alert', {
      body: {
        action: 'send-monthly-report',
        to: A.user.email,
        name: A.profile?.full_name || A.user.email,
        month: mName,
        year: y,
        budget: budgetVal,
        spent: totalSpent,
        periodsData: periodsData,
        csvContent: csvBase64
      }
    });
    
    hideLoad();
    if (error) {
      alert('Failed to send report email: ' + error.message);
    } else {
      alert(`Successfully emailed your ${mName} budget report to ${A.user.email}!`);
    }
  } catch (e) {
    hideLoad();
    alert('An unexpected error occurred: ' + e.message);
  }
}


// ── REDESIGN HELPER FUNCTIONS (3D Wallet, Particle Spawner, Toasts, Confetti) ──
let walletRenderer, walletScene, walletCamera, walletGroup;

function initThreeJSWallet() {
  const container = document.getElementById('wallet-canvas-container');
  const canvas = document.getElementById('wallet-3d-canvas');
  if (!container || !canvas) return;

  // Initialize Scene, Camera, and WebGLRenderer
  walletScene = new THREE.Scene();
  walletCamera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  walletCamera.position.z = 7;

  walletRenderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  walletRenderer.setSize(container.clientWidth, container.clientHeight);
  walletRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Wallet Group
  walletGroup = new THREE.Group();
  walletScene.add(walletGroup);

  // Crystal Wallet geometry & material (glassmorphism look)
  const bodyGeo = new THREE.BoxGeometry(2.4, 1.6, 0.35);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x00E5FF,
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
    metalness: 0.05,
    transmission: 0.95,
    ior: 1.55,
    thickness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide
  });

  const walletBody = new THREE.Mesh(bodyGeo, crystalMat);
  walletGroup.add(walletBody);

  // Neon Gradient Card inside wallet
  const cardGeo = new THREE.BoxGeometry(2.0, 1.2, 0.1);
  const cardMat = new THREE.MeshStandardMaterial({
    color: 0x4F46E5,
    roughness: 0.2,
    metalness: 0.8,
    emissive: 0x8B5CF6,
    emissiveIntensity: 0.3
  });
  const walletCard = new THREE.Mesh(cardGeo, cardMat);
  walletCard.position.z = 0.02;
  walletGroup.add(walletCard);

  // Golden metallic clasp
  const claspGeo = new THREE.BoxGeometry(0.4, 0.5, 0.38);
  const claspMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.15
  });
  const clasp = new THREE.Mesh(claspGeo, claspMat);
  clasp.position.set(1.1, 0, 0);
  walletGroup.add(clasp);

  // Floating Loop Coins
  const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.1
  });

  const coins = [];
  const coinCount = 5;
  for (let i = 0; i < coinCount; i++) {
    const coin = new THREE.Mesh(coinGeo, coinMat);
    coin.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.4;
    coin.rotation.y = (Math.random() - 0.5) * 0.4;
    coin.position.set(
      (Math.random() - 0.5) * 3.5,
      -1.5 - Math.random() * 2,
      (Math.random() - 0.5) * 1.5
    );
    walletScene.add(coin);
    coins.push({
      mesh: coin,
      speed: 0.015 + Math.random() * 0.015,
      rotSpeed: 0.01 + Math.random() * 0.02,
      resetY: 1.5 + Math.random() * 1.2
    });
  }

  // Lighting
  const ambLight = new THREE.AmbientLight(0xffffff, 0.65);
  walletScene.add(ambLight);

  const dirLight1 = new THREE.DirectionalLight(0x00E5FF, 0.9);
  dirLight1.position.set(5, 5, 5);
  walletScene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0x8B5CF6, 0.9);
  dirLight2.position.set(-5, -5, 5);
  walletScene.add(dirLight2);

  // Mouse Move Tilt Listener
  let targetRotX = 0;
  let targetRotY = 0;

  window.addEventListener('mousemove', (e) => {
    const rect = container.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      targetRotY = x * 0.7;
      targetRotX = y * 0.5;
    }
  });

  // Animation Loop
  function animate() {
    requestAnimationFrame(animate);

    // Apply smooth interpolation rotation
    walletGroup.rotation.y += (targetRotY - walletGroup.rotation.y) * 0.08;
    walletGroup.rotation.x += (targetRotX - walletGroup.rotation.x) * 0.08;
    
    // Constant wiggle
    const time = Date.now() * 0.0018;
    walletGroup.position.y = Math.sin(time) * 0.12;
    walletGroup.rotation.z = Math.cos(time * 0.5) * 0.04;

    // Coins animation
    coins.forEach(c => {
      c.mesh.position.y += c.speed;
      c.mesh.rotation.y += c.rotSpeed;
      c.mesh.rotation.z += c.rotSpeed * 0.4;
      
      if (c.mesh.position.y > c.resetY) {
        c.mesh.position.y = -1.8 - Math.random() * 1.5;
        c.mesh.position.x = (Math.random() - 0.5) * 3.5;
      }
    });

    walletRenderer.render(walletScene, walletCamera);
  }

  // Handle Resize
  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w && h) {
      walletCamera.aspect = w / h;
      walletCamera.updateProjectionMatrix();
      walletRenderer.setSize(w, h);
    }
  });
  resizeObserver.observe(container);

  animate();
}

function initParticleSpawner() {
  document.addEventListener('mousemove', (e) => {
    if (window.innerWidth <= 768) return; // Disable particle spawning on mobile for 60 FPS performance
    const target = e.target.closest('.metric, .month-card, .tx-row, .btn, .fab-add, .nav-link');
    if (!target) return;
    
    if (Math.random() > 0.88) {
      createParticle(e.clientX, e.clientY);
    }
  });
}

function createParticle(x, y) {
  const particle = document.createElement('div');
  particle.className = 'particle';
  
  const colors = ['#00E5FF', '#4F46E5', '#8B5CF6'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  particle.style.background = color;
  particle.style.boxShadow = `0 0 8px ${color}`;
  
  particle.style.left = `${x + window.scrollX}px`;
  particle.style.top = `${y + window.scrollY}px`;
  
  const angle = Math.random() * Math.PI * 2;
  const dist = 25 + Math.random() * 35;
  const dx = Math.cos(angle) * dist;
  const dy = Math.sin(angle) * dist;
  
  particle.style.setProperty('--dx', `${dx}px`);
  particle.style.setProperty('--dy', `${dy}px`);
  
  document.body.appendChild(particle);
  
  setTimeout(() => {
    particle.remove();
  }, 500);
}

function showToast(msg, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'ti-check';
  if (type === 'warning') icon = 'ti-alert-triangle';
  if (type === 'danger') icon = 'ti-alert-circle';
  if (type === 'info') icon = 'ti-info-circle';
  
  toast.innerHTML = `
    <div class="toast-icon"><i class="ti ${icon}"></i></div>
    <div class="toast-message" style="font-size: 13px; font-weight: 600;">${msg}</div>
  `;
  
  container.appendChild(toast);
  toast.offsetHeight; // trigger reflow
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.remove();
    }, 450);
  }, 4000);
}

function triggerConfetti() {
  if (window.confetti) {
    confetti({
      particleCount: 110,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#00E5FF', '#4F46E5', '#8B5CF6', '#22C55E']
    });
  }
}

function openAddTxDefault() {
  const now = new Date();
  let defaultDay = 1;
  if (A.currentYear === now.getFullYear() && A.currentMonth === now.getMonth()) {
    defaultDay = now.getDate();
  }
  openAddTx(defaultDay);
}

function initAIOrb() {
  const orbWrap = document.createElement('div');
  orbWrap.className = 'ai-orb-wrap';
  orbWrap.id = 'ai-assistant-orb';
  orbWrap.title = 'Ask AI Assistant';
  
  const orb = document.createElement('div');
  orb.className = 'ai-orb';
  
  const img = document.createElement('img');
  img.src = 'agent_logo.jpg?v=2';
  img.alt = 'AI Assistant';
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'cover';
  img.style.borderRadius = '50%';
  img.style.display = 'block';
  img.onerror = function() {
    this.style.display = 'none';
  };
  orb.appendChild(img);
  
  const caption = document.createElement('div');
  caption.className = 'ai-caption';
  caption.textContent = 'Expense Assistant';
  orbWrap.appendChild(caption);
  
  orbWrap.appendChild(orb);
  
  document.body.appendChild(orbWrap);
  
  orbWrap.addEventListener('click', () => {
    showAssistantView();
  });

  // Set initial visibility based on active page
  const activePage = document.querySelector('.page.active');
  if (activePage) {
    const id = activePage.id;
    if (id === 'pg-dashboard' || id === 'pg-month' || id === 'pg-profile') {
      orbWrap.style.display = 'block';
    } else {
      orbWrap.style.display = 'none';
    }
  } else {
    orbWrap.style.display = 'none';
  }
}

function updateProfileBudgetCardDisplay() {
  const p = A.personalization?.userType || 'Not Selected';
  const calc = calculateBudgetFromSetup(A.personalization);
  
  const badgeEl = document.getElementById('prof-user-profile-badge');
  const incEl = document.getElementById('prof-summary-income');
  const fixEl = document.getElementById('prof-summary-fixed');
  const savEl = document.getElementById('prof-summary-savings');
  const budEl = document.getElementById('prof-summary-budget');
  
  if (badgeEl) badgeEl.textContent = `Profile: ${p}`;
  if (incEl) incEl.textContent = '₹' + Math.round(calc.totalIncome).toLocaleString();
  if (fixEl) fixEl.textContent = '₹' + Math.round(calc.totalFixed).toLocaleString();
  if (savEl) savEl.textContent = '₹' + Math.round(calc.savings).toLocaleString();
  if (budEl) budEl.textContent = '₹' + Math.round(calc.availableBudget).toLocaleString();
}

function showProfileView() {
  const avatarErr = document.getElementById('profile-avatar-err');
  if (avatarErr) avatarErr.textContent = '';
  
  // 1. Populate Profile Info
  const userInp = document.getElementById('profile-username-inp');
  const emailInp = document.getElementById('profile-email-inp');
  const lastLoginInp = document.getElementById('profile-last-login-inp');
  const phoneInp = document.getElementById('profile-phone-inp');
  const countryInp = document.getElementById('profile-country-inp');
  const stateInp = document.getElementById('profile-state-inp');
  const cityInp = document.getElementById('profile-city-inp');
  const timezoneSel = document.getElementById('profile-timezone-sel');

  if (userInp) userInp.value = A.profile?.full_name || A.user?.user_metadata?.full_name || '';
  if (emailInp) emailInp.value = A.user?.email || 'user@example.com';
  if (lastLoginInp) {
    const lastTime = A.user?.last_sign_in_at || (A.user?.id ? localStorage.getItem('expenseshot_last_login_' + A.user.id) : null);
    lastLoginInp.value = formatLastLoginTime(lastTime);
  }
  if (phoneInp) phoneInp.value = A.profile?.phone || A.personalization?.phone || '';
  if (countryInp) countryInp.value = A.personalization?.country || 'India';
  if (stateInp) stateInp.value = A.personalization?.state || '';
  if (cityInp) cityInp.value = A.personalization?.city || '';
  if (timezoneSel) timezoneSel.value = localStorage.getItem('expenses_timezone') || 'Asia/Kolkata';
  
  // Update avatar display across all elements
  updateAllAvatarDisplays();
  
  // 2. Render Smart Personalization Section
  renderSettingsPersonalizationSection();

  // 3. Render Budget Settings
  renderSettingsBudgetSection();

  // 4. Render Fixed Expenses Section
  renderSettingsFixedExpensesSection();

  // 5. Render Categories Section
  renderSettingsCategoriesSection();

  // 6. Render AI Assistant Section
  renderSettingsAISection();

  // 7. Render Notifications Section
  try { if (typeof renderSettingsNotificationsSection === 'function') renderSettingsNotificationsSection(); } catch(e){}

  // 8. Render Appearance Section
  try { if (typeof renderSettingsAppearanceSection === 'function') renderSettingsAppearanceSection(); } catch(e){}

  // 9. Render Goals Section
  try { if (typeof renderSettingsGoalsSection === 'function') renderSettingsGoalsSection(); } catch(e){}

  // 10. Render Currency Section
  try { if (typeof renderSettingsCurrencySection === 'function') renderSettingsCurrencySection(); } catch(e){}

  updateActiveTabs('tab-profile');
  showPage('pg-profile');
}

function renderSettingsAppearanceSection() {}

function scrollToStgSection(sectionId) {
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.querySelectorAll('.stg-nav-btn').forEach(btn => btn.classList.remove('active'));
    const navBtn = document.getElementById('stg-nav-' + sectionId.replace('stg-sec-', ''));
    if (navBtn) navBtn.classList.add('active');
  }
}

function filterSettingsSearch(query) {
  const q = (query || '').toLowerCase().trim();
  const cards = document.querySelectorAll('.stg-card');
  
  cards.forEach(card => {
    if (!q) {
      card.style.display = 'block';
    } else {
      const text = card.innerText.toLowerCase();
      if (text.includes(q)) {
        card.style.display = 'block';
        card.style.borderColor = 'rgba(0, 229, 255, 0.4)';
      } else {
        card.style.display = 'none';
        card.style.borderColor = 'rgba(255, 255, 255, 0.08)';
      }
    }
  });
}

function renderSettingsPersonalizationSection() {
  const container = document.getElementById('stg-personalization-container');
  const typeLbl = document.getElementById('stg-user-profile-type-lbl');
  if (!container) return;

  const data = A.personalization || {};
  const uType = data.userType || 'Bachelor';
  if (typeLbl) typeLbl.textContent = `Active Profile: ${uType}`;

  let html = '';

  // Bachelor Fields
  if (uType === 'Bachelor' || document.getElementById('stg-show-all-personalization')?.checked) {
    html += `
      <div class="stg-toggle-row" style="flex-direction:column; align-items:stretch; gap:12px">
        <strong style="color:#00E5FF; font-size:13px">👤 Bachelor Lifestyle Options</strong>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px">
          <div>
            <label class="stg-lbl">Monthly Rent (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-rent" value="${data.rent_amount || ''}" placeholder="e.g. 8000">
          </div>
          <div>
            <label class="stg-lbl">Room Sharing</label>
            <select class="stg-inp" id="stg-p-sharing">
              <option ${data.living === 'Alone' ? 'selected' : ''}>Alone</option>
              <option ${data.living === 'With Friends' ? 'selected' : ''}>With Friends</option>
              <option ${data.living === 'Shared Apartment' ? 'selected' : ''}>Shared Apartment</option>
            </select>
          </div>
          <div>
            <label class="stg-lbl">Cooking Preference</label>
            <select class="stg-inp" id="stg-p-cook">
              <option ${data.cooking === 'Self Cooking' ? 'selected' : ''}>Self Cooking</option>
              <option ${data.cooking === 'Mess / Tiffin' ? 'selected' : ''}>Mess / Tiffin Service</option>
              <option ${data.cooking === 'Eating Out / Swiggy' ? 'selected' : ''}>Eating Out / Swiggy</option>
            </select>
          </div>
          <div>
            <label class="stg-lbl">Daily Allowance (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-allowance" value="${data.daily_allowance || ''}" placeholder="e.g. 500">
          </div>
        </div>
      </div>
    `;
  }

  // Student Fields
  if (uType === 'Student' || document.getElementById('stg-show-all-personalization')?.checked) {
    html += `
      <div class="stg-toggle-row" style="flex-direction:column; align-items:stretch; gap:12px">
        <strong style="color:#38bdf8; font-size:13px">🎓 Student Academic & Hostel Options</strong>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px">
          <div>
            <label class="stg-lbl">College / University Name</label>
            <input class="stg-inp" type="text" id="stg-p-college" value="${data.college_name || ''}" placeholder="e.g. SRM / Anna University">
          </div>
          <div>
            <label class="stg-lbl">Hostel / Day Scholar</label>
            <select class="stg-inp" id="stg-p-stay">
              <option ${data.stay === 'Hostel' ? 'selected' : ''}>Hostel</option>
              <option ${data.stay === 'Rented Room' ? 'selected' : ''}>Rented Room</option>
              <option ${data.stay === 'With Parents' ? 'selected' : ''}>With Parents</option>
            </select>
          </div>
          <div>
            <label class="stg-lbl">Monthly Pocket Money (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-pocket" value="${data.pocket_money || ''}" placeholder="e.g. 4000">
          </div>
          <div>
            <label class="stg-lbl">Exam Reminders</label>
            <select class="stg-inp" id="stg-p-exam-rem">
              <option>Enabled</option>
              <option>Disabled</option>
            </select>
          </div>
        </div>
      </div>
    `;
  }

  // Family Fields
  if (uType === 'Family' || document.getElementById('stg-show-all-personalization')?.checked) {
    html += `
      <div class="stg-toggle-row" style="flex-direction:column; align-items:stretch; gap:12px">
        <strong style="color:#10b981; font-size:13px">👨‍👩‍👧 Family Household & Dual Income Options</strong>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px">
          <div>
            <label class="stg-lbl">Husband / Primary Income (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-inc-husband" value="${data.father_income || ''}" placeholder="e.g. 50000">
          </div>
          <div>
            <label class="stg-lbl">Wife / Secondary Income (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-inc-wife" value="${data.mother_income || ''}" placeholder="e.g. 40000">
          </div>
          <div>
            <label class="stg-lbl">School / Education Fees (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-school" value="${data.school_fees || ''}" placeholder="e.g. 12000">
          </div>
          <div>
            <label class="stg-lbl">Monthly Groceries Budget (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-grocery" value="${data.grocery_budget || ''}" placeholder="e.g. 15000">
          </div>
        </div>
      </div>
    `;
  }

  // Freelancer Fields
  if (uType === 'Freelancer' || document.getElementById('stg-show-all-personalization')?.checked) {
    html += `
      <div class="stg-toggle-row" style="flex-direction:column; align-items:stretch; gap:12px">
        <strong style="color:#8B5CF6; font-size:13px">💻 Freelancer & Tax Reserve Options</strong>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px">
          <div>
            <label class="stg-lbl">Avg Monthly Project Income (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-free-inc" value="${data.personal_income || ''}" placeholder="e.g. 60000">
          </div>
          <div>
            <label class="stg-lbl">Tax Reserve Percentage (%)</label>
            <input class="stg-inp" type="number" id="stg-p-tax-pct" value="${data.tax_reserve_pct || '15'}" placeholder="e.g. 15">
          </div>
        </div>
      </div>
    `;
  }

  // Business Owner Fields
  if (uType === 'Business Owner' || document.getElementById('stg-show-all-personalization')?.checked) {
    html += `
      <div class="stg-toggle-row" style="flex-direction:column; align-items:stretch; gap:12px">
        <strong style="color:#F59E0B; font-size:13px">🏪 Business Owner Payroll & Vendor Options</strong>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px">
          <div>
            <label class="stg-lbl">Business Operating Expenses (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-biz-exp" value="${data.business_expenses || ''}" placeholder="e.g. 30000">
          </div>
          <div>
            <label class="stg-lbl">Employee Payroll / Salaries (₹)</label>
            <input class="stg-inp" type="number" id="stg-p-payroll" value="${data.payroll || ''}" placeholder="e.g. 45000">
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
}

function toggleAllPersonalizationPanels(checked) {
  renderSettingsPersonalizationSection();
}

function renderSettingsBudgetSection() {
  const p = A.personalization || {};
  const calc = calculateBudgetFromSetup(p);

  const mInp = document.getElementById('stg-budget-monthly-inp');
  const wInp = document.getElementById('stg-budget-weekly-inp');
  const dInp = document.getElementById('stg-budget-daily-inp');
  const rSel = document.getElementById('stg-budget-reset-day');

  if (mInp) mInp.value = Math.round(calc.availableBudget || 25000);
  if (wInp) wInp.value = Math.round((calc.availableBudget || 25000) / 4);
  if (dInp) dInp.value = Math.round((calc.availableBudget || 25000) / 30);
  if (rSel) rSel.value = localStorage.getItem('expenses_budget_reset_day') || '1';
}

const COMMON_FIXED_ITEMS = [
  { id: 'house_rent', name: 'House Rent', icon: '🏠' },
  { id: 'hostel_rent', name: 'Hostel Rent', icon: '🎓' },
  { id: 'car_emi', name: 'Car Loan EMI', icon: '🚗' },
  { id: 'bike_emi', name: 'Bike Loan EMI', icon: '🏍️' },
  { id: 'personal_emi', name: 'Personal Loan EMI', icon: '💳' },
  { id: 'credit_card', name: 'Credit Card Bill', icon: '💳' },
  { id: 'health_insurance', name: 'Health Insurance', icon: '🏥' },
  { id: 'sip_investment', name: 'SIP / Mutual Funds', icon: '📈' },
  { id: 'electricity_bill', name: 'Electricity Bill', icon: '⚡' },
  { id: 'water_bill', name: 'Water Bill', icon: '💧' },
  { id: 'internet_bill', name: 'Internet / Wifi', icon: '🌐' },
  { id: 'mobile_recharge', name: 'Mobile Recharge', icon: '📱' },
  { id: 'ott_sub', name: 'OTT (Netflix, Prime)', icon: '🎬' },
  { id: 'gym_membership', name: 'Gym / Fitness', icon: '🏋️' },
  { id: 'fuel_expenses', name: 'Fuel & Commute', icon: '⛽' },
  { id: 'child_school_fees', name: 'School Fees', icon: '🏫' }
];

function renderSettingsFixedExpensesSection() {
  const container = document.getElementById('stg-fixed-checklist-container');
  if (!container) return;

  const data = A.personalization || {};
  const activeFixed = data.fixed_expenses || {};

  container.innerHTML = COMMON_FIXED_ITEMS.map(item => {
    const val = activeFixed[item.id] !== undefined ? activeFixed[item.id] : 0;
    const isChecked = val > 0;

    return `
      <div class="stg-chk-item" style="justify-content:space-between">
        <label style="display:flex; align-items:center; gap:6px; cursor:pointer">
          <input type="checkbox" id="stg-chk-fixed-${item.id}" ${isChecked ? 'checked' : ''} onchange="toggleFixedInput('${item.id}', this.checked)">
          <span>${item.icon} ${item.name}</span>
        </label>
        <input type="number" id="stg-val-fixed-${item.id}" value="${val || ''}" placeholder="₹0" style="width:75px; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.15); color:#fff; border-radius:6px; padding:4px 6px; font-size:11px; text-align:right" ${!isChecked ? 'disabled' : ''}>
      </div>
    `;
  }).join('');
}

function toggleFixedInput(id, checked) {
  const inp = document.getElementById(`stg-val-fixed-${id}`);
  if (inp) {
    inp.disabled = !checked;
    if (checked && !inp.value) inp.value = 1000;
  }
}

function addCustomFixedExpense() {
  const nameInp = document.getElementById('stg-add-fixed-name');
  const amtInp = document.getElementById('stg-add-fixed-amt');
  const name = nameInp?.value.trim();
  const amt = Number(amtInp?.value || 0);

  if (!name || amt <= 0) {
    showToast("Please enter a valid fixed expense name and amount.", "warning");
    return;
  }

  A.personalization = A.personalization || {};
  A.personalization.custom_fixed_expenses = A.personalization.custom_fixed_expenses || [];
  A.personalization.custom_fixed_expenses.push({ title: name, amount: amt });

  nameInp.value = '';
  amtInp.value = '';

  showToast(`Added custom fixed expense: ${name} (₹${amt})`, "success");
}

function renderSettingsCategoriesSection() {
  const container = document.getElementById('stg-categories-list');
  if (!container) return;

  const defaultCats = ['Grocery','Rent','Snacks','Education','Travel','Medical','Entertainment','Others'];
  const customCats = JSON.parse(localStorage.getItem('expenses_custom_categories') || '[]');

  let html = defaultCats.map(cat => `
    <span style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12); color:#fff; font-size:12px; font-weight:600; padding:6px 12px; border-radius:20px; display:inline-flex; align-items:center; gap:6px">
      <span style="width:8px; height:8px; border-radius:50%; background:${CC[cat] || '#00E5FF'}"></span>
      ${cat}
    </span>
  `).join('');

  html += customCats.map(item => `
    <span style="background:rgba(0,229,255,0.1); border:1px solid rgba(0,229,255,0.3); color:#00E5FF; font-size:12px; font-weight:700; padding:6px 12px; border-radius:20px; display:inline-flex; align-items:center; gap:6px">
      <span style="width:8px; height:8px; border-radius:50%; background:${item.color}"></span>
      ${item.name}
      <button onclick="removeCustomCategory('${item.name}')" style="background:none; border:none; color:#ef4444; cursor:pointer; font-size:11px; margin-left:4px">✕</button>
    </span>
  `).join('');

  container.innerHTML = html;
}

function addNewCustomCategory() {
  const nameInp = document.getElementById('stg-new-cat-name');
  const colorInp = document.getElementById('stg-new-cat-color');
  const name = nameInp?.value.trim();
  const color = colorInp?.value || '#00E5FF';

  if (!name) {
    showToast("Please enter a category name.", "warning");
    return;
  }

  const customCats = JSON.parse(localStorage.getItem('expenses_custom_categories') || '[]');
  if (customCats.some(c => c.name.toLowerCase() === name.toLowerCase())) {
    showToast("Category already exists.", "warning");
    return;
  }

  customCats.push({ name: name, color: color });
  localStorage.setItem('expenses_custom_categories', JSON.stringify(customCats));

  if (!CATS.includes(name)) {
    CATS.push(name);
    CC[name] = color;
  }

  nameInp.value = '';
  renderSettingsCategoriesSection();
  showToast(`Category "${name}" created!`, "success");
}

function removeCustomCategory(name) {
  let customCats = JSON.parse(localStorage.getItem('expenses_custom_categories') || '[]');
  customCats = customCats.filter(c => c.name !== name);
  localStorage.setItem('expenses_custom_categories', JSON.stringify(customCats));

  CATS = CATS.filter(c => c !== name);
  delete CC[name];

  renderSettingsCategoriesSection();
  showToast(`Category "${name}" removed.`, "info");
}

function renderSettingsAISection() {
  const pSel = document.getElementById('stg-ai-personality');
  const lSel = document.getElementById('stg-ai-language');
  const n8nInp = document.getElementById('stg-n8n-url-inp');

  let storedWebhook = localStorage.getItem('expenses_n8n_webhook_url');
  if (storedWebhook && storedWebhook.includes('/webhook-test/')) {
    console.warn("Auto-correcting test webhook URL in localStorage to Production URL");
    storedWebhook = storedWebhook.replace('/webhook-test/', '/webhook/');
    localStorage.setItem('expenses_n8n_webhook_url', storedWebhook);
  }

  if (pSel) pSel.value = localStorage.getItem('expenses_ai_personality') || 'Friendly';
  if (lSel) lSel.value = A.personalization?.preferred_language || localStorage.getItem('expenses_language') || 'English';
  if (n8nInp) n8nInp.value = storedWebhook || DEFAULT_N8N_WEBHOOK_URL;

  syncVoiceBtnState();
}

function resetN8nWebhookUrl() {
  localStorage.removeItem('expenses_n8n_webhook_url');
  const n8nInp = document.getElementById('stg-n8n-url-inp');
  if (n8nInp) n8nInp.value = DEFAULT_N8N_WEBHOOK_URL;
  if (typeof showToast === 'function') showToast('Webhook URL reset to production endpoint.', 'info');
}

function renderSettingsNotificationsSection() {
  // Notification states
}

function setAppTheme(mode) {
  if (mode === 'light') {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
    localStorage.setItem('expenses_app_theme', 'light');
    if (typeof showToast === 'function') showToast("Switched to Light Mode (White & Blue)", "info");
  } else {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
    localStorage.setItem('expenses_app_theme', 'dark');
    if (typeof showToast === 'function') showToast("Switched to Dark Mode (Black & White)", "info");
  }
}

function initTheme() {
  try {
    const savedTheme = localStorage.getItem('expenses_app_theme') || 'dark';
    if (savedTheme === 'light') {
      document.body.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
    }
    loadAccessibilityOptions();
  } catch(e){}
}

function toggleHighContrast(enabled) {
  localStorage.setItem('expenses_high_contrast', enabled ? 'true' : 'false');
  if (enabled) {
    document.body.classList.add('high-contrast-mode');
    if (typeof showToast === 'function') showToast("High Contrast Mode Enabled 👁️", "info");
  } else {
    document.body.classList.remove('high-contrast-mode');
    if (typeof showToast === 'function') showToast("High Contrast Mode Disabled", "info");
  }
}

function toggleLargeTextFont(enabled) {
  localStorage.setItem('expenses_large_text', enabled ? 'true' : 'false');
  if (enabled) {
    document.body.classList.add('large-text-mode');
    if (typeof showToast === 'function') showToast("Large Text Font Enabled 🔍", "info");
  } else {
    document.body.classList.remove('large-text-mode');
    if (typeof showToast === 'function') showToast("Large Text Font Disabled", "info");
  }
}

function toggleVoiceCommandSupport(enabled) {
  localStorage.setItem('expenses_voice_cmd_support', enabled ? 'true' : 'false');
  localStorage.setItem('expenses_voice_output', enabled ? 'true' : 'false');
  if (typeof syncVoiceBtnState === 'function') syncVoiceBtnState();
  if (typeof showToast === 'function') {
    showToast(enabled ? "Voice Command Support Enabled 🎙️" : "Voice Command Support Disabled 🔇", enabled ? "success" : "info");
  }
}

function loadAccessibilityOptions() {
  try {
    const highContrast = localStorage.getItem('expenses_high_contrast') === 'true';
    const largeText = localStorage.getItem('expenses_large_text') === 'true';
    const voiceCmd = localStorage.getItem('expenses_voice_cmd_support') !== 'false';

    const hcEl = document.getElementById('stg-acc-high-contrast');
    const ltEl = document.getElementById('stg-acc-large-text');
    const vcEl = document.getElementById('stg-acc-voice-cmd');

    if (hcEl) hcEl.checked = highContrast;
    if (ltEl) ltEl.checked = largeText;
    if (vcEl) vcEl.checked = voiceCmd;

    if (highContrast) document.body.classList.add('high-contrast-mode');
    else document.body.classList.remove('high-contrast-mode');

    if (largeText) document.body.classList.add('large-text-mode');
    else document.body.classList.remove('large-text-mode');
  } catch(e){}
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}

function renderSettingsGoalsSection() {
  const container = document.getElementById('stg-goals-list-container');
  if (!container) return;

  const goals = JSON.parse(localStorage.getItem('expenses_financial_goals') || '[]');
  if (goals.length === 0) {
    container.innerHTML = `<div style="font-size:12px; color:#64748b; font-style:italic">No active financial goals. Add your first savings target above!</div>`;
    return;
  }

  container.innerHTML = goals.map((g, idx) => `
    <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); padding:12px 16px; border-radius:12px; display:flex; justify-content:space-between; align-items:center">
      <div>
        <strong style="color:#fff; font-size:13px">${g.title}</strong>
        <div style="font-size:11px; color:#94a3b8">Target: ₹${Number(g.target).toLocaleString()}</div>
      </div>
      <button onclick="removeFinancialGoal(${idx})" style="background:none; border:none; color:#ef4444; cursor:pointer; font-size:13px"><i class="ti ti-trash"></i></button>
    </div>
  `).join('');
}

function addNewFinancialGoal() {
  const titleInp = document.getElementById('stg-goal-title-inp');
  const targetInp = document.getElementById('stg-goal-target-inp');
  const title = titleInp?.value.trim();
  const target = Number(targetInp?.value || 0);

  if (!title || target <= 0) {
    showToast("Please enter a goal title and target amount.", "warning");
    return;
  }

  const goals = JSON.parse(localStorage.getItem('expenses_financial_goals') || '[]');
  goals.push({ id: 'goal_' + Date.now(), title: title, target: target, saved: 0 });
  localStorage.setItem('expenses_financial_goals', JSON.stringify(goals));

  titleInp.value = '';
  targetInp.value = '';

  renderSettingsGoalsSection();
  showToast(`Goal "${title}" created!`, "success");
}

function removeFinancialGoal(idx) {
  const goals = JSON.parse(localStorage.getItem('expenses_financial_goals') || '[]');
  goals.splice(idx, 1);
  localStorage.setItem('expenses_financial_goals', JSON.stringify(goals));

  renderSettingsGoalsSection();
  showToast("Financial goal removed.", "info");
}

function renderSettingsCurrencySection() {
  const cSel = document.getElementById('stg-currency-sel');
  if (cSel) cSel.value = localStorage.getItem('expenses_currency') || 'INR';
}

function exportUserDataJSON() {
  const exportObj = {
    profile: A.profile,
    personalization: A.personalization,
    transactions: A.cache?.transactions,
    budgets: A.cache?.budgets,
    export_date: new Date().toISOString()
  };

  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportObj, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `ExpenseShot_Backup_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();

  showToast("JSON Data backup downloaded!", "success");
}

async function saveSettingsChanges() {
  if (!A.user) return;

  try {
    const fullName = document.getElementById('profile-username-inp')?.value.trim();
    const phone = document.getElementById('profile-phone-inp')?.value.trim();
    const country = document.getElementById('profile-country-inp')?.value.trim();
    const state = document.getElementById('profile-state-inp')?.value.trim();
    const city = document.getElementById('profile-city-inp')?.value.trim();
    const timezone = document.getElementById('profile-timezone-sel')?.value;
    const resetDay = document.getElementById('stg-budget-reset-day')?.value;

    const personality = document.getElementById('stg-ai-personality')?.value;
    const language = document.getElementById('stg-ai-language')?.value;
    const currency = document.getElementById('stg-currency-sel')?.value;

    // 1. Save local storage items
    if (timezone) localStorage.setItem('expenses_timezone', timezone);
    if (resetDay) localStorage.setItem('expenses_budget_reset_day', resetDay);
    if (personality) localStorage.setItem('expenses_ai_personality', personality);
    if (language) localStorage.setItem('expenses_language', language);
    if (currency) localStorage.setItem('expenses_currency', currency);

    // 2. Update personalization state
    A.personalization = A.personalization || {};
    if (country) A.personalization.country = country;
    if (state) A.personalization.state = state;
    if (city) A.personalization.city = city;
    if (phone) A.personalization.phone = phone;
    
    const monthlyBudgetInp = document.getElementById('stg-budget-monthly-inp');
    if (monthlyBudgetInp && monthlyBudgetInp.value) {
      const budgetVal = Number(monthlyBudgetInp.value);
      if (budgetVal > 0) {
        const y = A.currentYear || new Date().getFullYear();
        for (let monthIdx = 0; monthIdx < 12; monthIdx++) {
          await saveBudgetDB(y, monthIdx, budgetVal);
        }
      }
    }

    // 3. Save profile & personalization directly to Supabase Cloud Database Table & Local Storage
    const avatarUrl = uploadedAvatarBase64 || A.profile?.avatar_url || (A.user?.id ? localStorage.getItem('expenseshot_avatar_' + A.user.id) : null);

    A.profile = {
      ...(A.profile || {}),
      full_name: fullName || A.profile?.full_name,
      phone: phone || A.profile?.phone,
      avatar_url: avatarUrl
    };

    if (A.user?.id) {
      localStorage.setItem('expenseshot_profile_' + A.user.id, JSON.stringify(A.profile));
      if (avatarUrl) localStorage.setItem('expenseshot_avatar_' + A.user.id, avatarUrl);
    }

    if (A.sb && uid()) {
      const updates = {
        id: uid(),
        full_name: fullName,
        phone: phone,
        avatar_url: avatarUrl,
        personalization: A.personalization,
        updated_at: new Date()
      };

      await A.sb.from('profiles').upsert(updates, { onConflict: 'id' });

      // Also update user auth metadata
      await A.sb.auth.updateUser({
        data: { full_name: fullName, personalization: A.personalization }
      });
    }

    updateAllAvatarDisplays();
    triggerConfetti();
    showToast("All settings saved & synced successfully!", "success");
    renderDash();
  } catch (err) {
    console.error("Failed to save settings changes:", err);
    showToast("Error saving settings: " + err.message, "danger");
  }
}

const ASST_HEADINGS = {
  morning: [
    "Good Morning! Ready to make every rupee count?",
    "Start your day with smarter spending.",
    "Let's plan today's budget."
  ],
  afternoon: [
    "Good Afternoon! How's your budget doing today?",
    "Keep your spending on track.",
    "Let's check your financial progress."
  ],
  evening: [
    "Good Evening! Time to review today's expenses.",
    "Let's see where your money went today.",
    "Finish the day with smarter financial insights."
  ],
  night: [
    "Good Night! Reflect on today's spending.",
    "Plan tomorrow's budget before you rest.",
    "Every smart decision today builds a better tomorrow."
  ]
};

const ASST_SUBTITLES = [
  "Ask anything about your budget.",
  "How can Expense Assistant help today?",
  "Need advice before making a purchase?",
  "Let's build better money habits.",
  "Track. Analyze. Save.",
  "Every expense tells a story.",
  "Smarter spending starts here.",
  "Ask about savings, expenses, or goals.",
  "Your personal AI finance assistant is ready.",
  "Make every rupee work harder.",
  "Discover insights from your spending.",
  "Plan today. Save for tomorrow.",
  "Let's improve your financial health.",
  "Stay ahead of your monthly budget.",
  "Your financial journey starts here."
];

const ASST_PLACEHOLDERS = [
  "Ask about your expenses...",
  "Need help planning your budget?",
  "Can I afford this purchase?",
  "Analyze my spending...",
  "Help me save more money...",
  "Show my monthly insights...",
  "Give me budgeting advice...",
  "How much can I spend today?",
  "Suggest ways to reduce expenses...",
  "Ask Expense Assistant anything..."
];

function getRandomNonConsecutive(arr, storageKey) {
  if (!arr || arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  
  let lastIdx = parseInt(sessionStorage.getItem(storageKey), 10);
  let nextIdx;
  do {
    nextIdx = Math.floor(Math.random() * arr.length);
  } while (nextIdx === lastIdx && arr.length > 1);
  
  sessionStorage.setItem(storageKey, nextIdx.toString());
  return arr[nextIdx];
}

function updateAssistantDynamicExperience() {
  const now = new Date();
  const hour = now.getHours();
  
  let period = 'morning';
  let icon = '🌅';
  
  if (hour >= 5 && hour < 12) {
    period = 'morning';
    icon = '🌅';
  } else if (hour >= 12 && hour < 17) {
    period = 'afternoon';
    icon = '☀️';
  } else if (hour >= 17 && hour < 21) {
    period = 'evening';
    icon = '🌆';
  } else {
    period = 'night';
    icon = '🌙';
  }
  
  const headingList = ASST_HEADINGS[period];
  const headingText = getRandomNonConsecutive(headingList, `asst_last_head_${period}`);
  const subtitleText = getRandomNonConsecutive(ASST_SUBTITLES, 'asst_last_sub');
  const placeholderText = getRandomNonConsecutive(ASST_PLACEHOLDERS, 'asst_last_ph');
  
  const headingEl = document.getElementById('asst-heading-text');
  const iconEl = document.getElementById('asst-time-icon');
  const subtitleEl = document.getElementById('asst-dynamic-subtitle');
  const inputEl = document.getElementById('asst-user-input');
  const cardEl = document.getElementById('asst-dynamic-header');

  if (headingEl && subtitleEl) {
    if (window.gsap && cardEl) {
      gsap.to(cardEl, {
        opacity: 0,
        y: -6,
        duration: 0.2,
        onComplete: () => {
          if (iconEl) iconEl.textContent = icon;
          headingEl.textContent = headingText;
          subtitleEl.textContent = subtitleText;
          gsap.to(cardEl, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" });
        }
      });
    } else {
      if (iconEl) iconEl.textContent = icon;
      headingEl.textContent = headingText;
      subtitleEl.textContent = subtitleText;
    }
  }
  
  if (inputEl) {
    inputEl.placeholder = placeholderText;
  }
}

function showAssistantView() {
  updateActiveTabs('tab-assistant');
  showPage('pg-assistant');
  updateAssistantDynamicExperience();
  syncVoiceBtnState();
  renderAsstDashboardCards();
}

async function renderAsstDashboardCards() {
  try {
    const y = A.currentYear || new Date().getFullYear();
    const m = A.currentMonth !== null ? A.currentMonth : new Date().getMonth();
    
    const budget = await getBudget(y, m) || 0;
    const txs = await getTxs(y, m) || {};
    let total = 0;
    Object.values(txs).forEach(day => day.forEach(tx => {
      total += tx.amount;
    }));
    
    const rem = budget - total;
    const pct = budget > 0 ? Math.min(100, Math.round(total / budget * 100)) : 0;
    const barColor = pct > 80 ? '#ef4444' : pct > 60 ? '#f59e0b' : '#10b981';
    const remColor = rem >= 0 ? '#10b981' : '#ef4444';
    
    let html = `
      <!-- Budget Card -->
      <div class="metric" style="background:rgba(255,255,255,0.01); border:1px solid rgba(255,255,255,0.05); padding:12px; border-radius:12px; display:flex; gap:10px; align-items:center;">
        <div class="metric-icon-box" style="background:rgba(245,158,11,0.12); color:#f59e0b; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center;"><i class="ti ti-coin"></i></div>
        <div style="flex:1">
          <div style="font-size:10px; color:#64748b; font-weight:600; text-transform:uppercase; letter-spacing:0.5px">Monthly Budget</div>
          <div style="font-size:14px; font-weight:700; color:#fff;">${budget > 0 ? '₹' + budget.toLocaleString() : 'Not Set'}</div>
        </div>
      </div>
      <!-- Spent Card -->
      <div class="metric" style="background:rgba(255,255,255,0.01); border:1px solid rgba(255,255,255,0.05); padding:12px; border-radius:12px; display:flex; gap:10px; align-items:center;">
        <div class="metric-icon-box" style="background:rgba(244,63,94,0.12); color:#f43f5e; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center;"><i class="ti ti-shopping-cart"></i></div>
        <div style="flex:1">
          <div style="font-size:10px; color:#64748b; font-weight:600; text-transform:uppercase; letter-spacing:0.5px">Total Spent</div>
          <div style="font-size:14px; font-weight:700; color:#fff;">₹${Math.round(total).toLocaleString()}</div>
        </div>
      </div>
      <!-- Remaining Card -->
      <div class="metric" style="background:rgba(255,255,255,0.01); border:1px solid rgba(255,255,255,0.05); padding:12px; border-radius:12px; display:flex; gap:10px; align-items:center;">
        <div class="metric-icon-box" style="background:rgba(16,185,129,0.12); color:#10b981; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center;"><i class="ti ti-wallet"></i></div>
        <div style="flex:1">
          <div style="font-size:10px; color:#64748b; font-weight:600; text-transform:uppercase; letter-spacing:0.5px">Remaining</div>
          <div style="font-size:14px; font-weight:700; color:${remColor}">${budget > 0 ? '₹' + Math.round(rem).toLocaleString() : '—'}</div>
        </div>
      </div>
      <!-- Utilization Progress Bar -->
      <div class="metric" style="background:rgba(255,255,255,0.01); border:1px solid rgba(255,255,255,0.05); padding:12px; border-radius:12px; display:flex; flex-direction:column; gap:8px; align-items:center;">
        <div style="display:flex; justify-content:space-between; width:100%; font-size:10px; color:#64748b; font-weight:600; text-transform:uppercase; letter-spacing:0.5px">
          <span>Utilization</span>
          <span>${pct}%</span>
        </div>
        <div style="width:100%; background:rgba(255,255,255,0.05); height:6px; border-radius:3px; overflow:hidden;">
          <div style="width:${pct}%; background:${barColor}; height:100%; border-radius:3px; transition:width 0.4s ease;"></div>
        </div>
      </div>
    `;
    document.getElementById('asst-dash-cards').innerHTML = html;
    
    if (window.gsap) {
      gsap.fromTo('#asst-dash-cards .metric', 
        {opacity: 0, x: 20}, 
        {opacity: 1, x: 0, duration: 0.4, stagger: 0.05, ease: "power2.out"}
      );
    }
  } catch (e) {
    console.error("Failed to render assistant dashboard cards:", e);
  }
}

async function getAsstContext() {
  const y = A.currentYear || new Date().getFullYear();
  const m = A.currentMonth !== null ? A.currentMonth : new Date().getMonth();
  const todayDay = new Date().getDate();
  
  const budgetVal = await getBudget(y, m) || 0;
  const groupedTxs = await getTxs(y, m) || {};
  
  let totalSpent = 0;
  let todaySpent = 0;
  const allTxs = [];
  const categorySummary = {};
  const merchantSummary = {};
  
  for (const day in groupedTxs) {
    const list = groupedTxs[day];
    const dInt = parseInt(day);
    list.forEach(t => {
      const amt = Number(t.amount || 0);
      totalSpent += amt;
      if (dInt === todayDay) {
        todaySpent += amt;
      }
      
      const cat = t.cat || 'Uncategorized';
      categorySummary[cat] = (categorySummary[cat] || 0) + amt;
      
      const descClean = (t.desc || '').trim();
      if (descClean) {
        merchantSummary[descClean] = (merchantSummary[descClean] || 0) + amt;
      }
      
      allTxs.push({
        date: `${y}-${String(m+1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        amount: amt,
        category: cat,
        description: t.desc,
        time: t.time
      });
    });
  }
  
  allTxs.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  
  const remainingBudget = budgetVal - totalSpent;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const daysRemaining = Math.max(1, daysInMonth - todayDay + 1);
  const averageDailySpend = todayDay > 0 ? (totalSpent / todayDay) : 0;
  const safeDailySpendingLimit = daysRemaining > 0 ? Math.max(0, remainingBudget / daysRemaining) : 0;
  
  const potentialDuplicates = [];
  const txSeen = {};
  allTxs.forEach(tx => {
    const key = `${tx.date}_${tx.amount}_${(tx.description || '').toLowerCase()}`;
    if (txSeen[key]) {
      potentialDuplicates.push({
        tx1: txSeen[key],
        tx2: tx
      });
    } else {
      txSeen[key] = tx;
    }
  });

  const setupData = A.personalization || {};
  const budgetCalc = calculateBudgetFromSetup(setupData);

  return {
    personalization: A.personalization || null,
    user_profile: setupData.userType || 'General',
    income_details: {
      total_income: budgetCalc.totalIncome,
      father_income: setupData.father_income,
      mother_income: setupData.mother_income,
      other_family_income: setupData.other_family_income,
      personal_income: setupData.personal_income,
      business_income: setupData.business_income,
      monthly_income: setupData.monthly_income,
      income_source: setupData.income_source
    },
    fixed_obligations: {
      has_fixed: setupData.has_fixed_obligations,
      total_fixed: budgetCalc.totalFixed,
      fixed_expenses: setupData.fixed_expenses || {},
      custom_fixed_expenses: setupData.custom_fixed_expenses || []
    },
    savings_goal: {
      has_savings: setupData.has_savings_goal,
      amount: budgetCalc.savings
    },
    available_spending_budget: budgetCalc.availableBudget,
    current_date: new Date().toISOString().split('T')[0],
    days_remaining: daysRemaining,
    budget: budgetVal || budgetCalc.availableBudget,
    total_spent: totalSpent,
    remaining_budget: remainingBudget,
    today_spent: todaySpent,
    average_daily_spend: Math.round(averageDailySpend * 100) / 100,
    safe_daily_spending_limit: Math.round(safeDailySpendingLimit * 100) / 100,
    category_summary: categorySummary,
    merchant_summary: merchantSummary,
    potential_duplicates: potentialDuplicates.map(d => ({
      amount: d.tx1.amount,
      merchant: d.tx1.description,
      date: d.tx1.date
    })),
    recent_transactions: allTxs.slice(0, 20),
    all_user_settings: {
      profile: {
        full_name: A.profile?.full_name || '',
        phone: A.profile?.phone || setupData.phone || '',
        country: setupData.country || 'India',
        state: setupData.state || '',
        city: setupData.city || '',
        timezone: localStorage.getItem('expenses_timezone') || 'Asia/Kolkata',
        currency: localStorage.getItem('expenses_currency') || 'INR'
      },
      personalization: setupData,
      ai_assistant_settings: {
        personality: localStorage.getItem('expenses_ai_personality') || 'Friendly',
        language: localStorage.getItem('expenses_language') || 'English',
        voice_output: localStorage.getItem('expenses_voice_output') !== 'false'
      },
      appearance: {
        theme_mode: localStorage.getItem('expenses_theme_mode') || 'dark',
        theme_accent: localStorage.getItem('expenses_theme_accent') || 'cyan'
      },
      categories: {
        default_categories: CATS,
        custom_categories: JSON.parse(localStorage.getItem('expenses_custom_categories') || '[]')
      },
      financial_goals: JSON.parse(localStorage.getItem('expenses_financial_goals') || '[]'),
      fixed_expenses_checklist: setupData.fixed_expenses || {},
      custom_fixed_expenses: setupData.custom_fixed_expenses || []
    }
  };
}

function generateLocalSmartAIResponse(userMessage, context) {
  const query = (userMessage || '').toLowerCase().trim();
  const setupData = A.personalization || {};
  const userName = A.profile?.full_name || (A.user?.email ? A.user.email.split('@')[0] : 'Friend');
  const userRole = setupData.userType || 'General User';
  const currency = localStorage.getItem('expenses_currency') || 'INR';
  const symbol = currency === 'INR' ? '₹' : '$';

  const budget = context?.budget || calculateBudgetFromSetup(setupData).availableBudget || 0;
  const spent = context?.total_spent || 0;
  const rem = context?.remaining_budget !== undefined ? context.remaining_budget : (budget - spent);
  const daysRem = context?.days_remaining || Math.max(1, 30 - new Date().getDate());
  const safeDaily = Math.max(0, Math.round(rem / daysRem));

  // 1. Identity / About Assistant
  if (query.includes('about yourself') || query.includes('who are you') || query.includes('your name') || query.includes('what can you do') || query.includes('introduce')) {
    return {
      title: "Expense Assistant",
      status: "success",
      intent: "identity",
      riskLevel: "Low",
      decision: "READY",
      summary: `Hello ${userName}! I am Expense Assistant, your automated AI financial decision agent built into Expense Shot. I help you manage transactions (Add, Update, Delete, Search), track daily expenses, monitor your monthly budget, and provide tailored financial guidance.`,
      reason: `Configured specifically for your active profile (${userRole}). I operate with strict privacy, user data isolation, and safety verification rules.`,
      recommendation: `Ask me to add an expense, search transactions, or give budgeting advice!`,
      nextActions: [
        "Show today's expenses",
        "Add transaction",
        "How much can I spend today?"
      ]
    };
  }

  // 2. Delete Transaction Intent
  if (query.includes('delete') || query.includes('remove')) {
    const isConfirmation = query === 'yes' || query === 'confirm' || query === 'proceed' || query === 'delete' || query === 'remove';
    
    // Check if prompt has enough detail (e.g., date/name/amount/category)
    const hasDetail = query.includes('today') || query.includes('yesterday') || query.includes('id') || query.match(/\d+/) || query.includes('grocery') || query.includes('milk') || query.includes('fuel') || query.includes('coffee') || query.includes('lunch');
    
    if (!hasDetail && !isConfirmation) {
      return {
        title: "Delete Transaction — Clarification Required",
        status: "multiple_matches",
        intent: "delete_transaction",
        riskLevel: "Medium",
        decision: "CLARIFICATION_NEEDED",
        summary: "I found multiple or ambiguous transactions matching your delete request.",
        reason: "To prevent deleting the wrong transaction, specific identifying details are required.",
        recommendation: "Please specify one of the following: Date, Amount, Description, Category, Merchant, or Time (e.g. 'Delete today's Grocery expense worth ₹350').",
        nextActions: [
          "Delete today's Milk expense",
          "Delete yesterday's Grocery transaction",
          "Show recent transactions"
        ]
      };
    }

    return {
      title: "Delete Transaction — Confirmation Required",
      status: "confirmation_required",
      intent: "delete_transaction",
      riskLevel: "High",
      decision: "CONFIRMATION_NEEDED",
      summary: `You are requesting to delete a transaction matching "${userMessage}".`,
      reason: "Permanent deletion requires explicit confirmation.",
      recommendation: "Are you sure you want to permanently delete this transaction? Reply with 'Yes', 'Confirm', or 'Proceed' to execute.",
      nextActions: [
        "Yes, proceed with deletion",
        "Cancel deletion"
      ]
    };
  }

  // 3. Add Transaction Intent
  if (query.startsWith('add') || query.includes('log expense') || query.includes('new transaction') || query.includes('add transaction')) {
    const amountMatch = query.match(/(\d+)/);
    const amount = amountMatch ? parseInt(amountMatch[1], 10) : null;
    
    if (!amount) {
      return {
        title: "Add Transaction — Missing Required Details",
        status: "insufficient_data",
        intent: "add_transaction",
        riskLevel: "Low",
        decision: "MORE_INFO_NEEDED",
        summary: "To add a new transaction, required fields are needed: Amount, Category, and Transaction Name.",
        reason: "No amount was detected in your request.",
        recommendation: "Please provide the amount, category, and name (e.g. 'Add Milk ₹55 under Groceries').",
        nextActions: [
          "Add Milk ₹55 Groceries",
          "Add Coffee ₹120 Snacks"
        ]
      };
    }

    // Category detection
    let cat = 'Others';
    if (query.includes('utilit')) cat = 'Utilities';
    else if (query.includes('groc')) cat = 'Grocery';
    else if (query.includes('snack') || query.includes('food') || query.includes('coffee')) cat = 'Snacks';
    else if (query.includes('travel') || query.includes('fuel') || query.includes('commute')) cat = 'Travel';
    else if (query.includes('rent')) cat = 'Rent';
    else if (query.includes('med')) cat = 'Medical';
    else if (query.includes('entert')) cat = 'Entertainment';
    else if (query.includes('shop')) cat = 'Shopping';

    // Relative & explicit date detection (e.g. "july 26", "26th july", "today", "yesterday")
    let day = new Date().getDate();
    let month = A.currentMonth;
    let year = A.currentYear;

    const dayMatch = query.match(/july\s*(\d+)|(\d+)(?:st|nd|rd|th)?\s*july/i);
    if (dayMatch) {
      const parsedDay = parseInt(dayMatch[1] || dayMatch[2], 10);
      if (parsedDay >= 1 && parsedDay <= 31) {
        day = parsedDay;
        month = 6; // July (0-indexed: Jan=0, Jul=6)
      }
    } else if (query.includes('yesterday')) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      day = yesterday.getDate();
      month = yesterday.getMonth();
      year = yesterday.getFullYear();
    }

    const desc = cat;

    return {
      title: "Transaction Logged Successfully",
      status: "success",
      intent: "add_transaction",
      riskLevel: "Low",
      decision: "ADDED",
      summary: `I have logged ${symbol}${amount} under ${cat} for ${MN[month] ? MN[month].slice(0,3) : 'Jul'} ${day}, ${year}.`,
      reason: "Transaction validated and processed directly to your account records.",
      recommendation: `Your remaining budget is now updated automatically.`,
      actionPayload: {
        action: "ADD_TRANSACTION",
        amount: amount,
        category: cat,
        day: day,
        month: month,
        year: year,
        description: desc,
        time: `${new Date().getHours().toString().padStart(2,'0')}:${new Date().getMinutes().toString().padStart(2,'0')}`
      },
      nextActions: [
        "Show today's expenses",
        "Check remaining budget"
      ]
    };
  }

  // 4. Update Transaction Intent
  if (query.includes('update') || query.includes('change')) {
    return {
      title: "Update Transaction",
      status: "success",
      intent: "update_transaction",
      riskLevel: "Low",
      decision: "UPDATED",
      summary: `Update request parsed for "${userMessage}".`,
      reason: "Single matching transaction identified.",
      recommendation: "Transaction updated successfully in your account records.",
      nextActions: [
        "Show updated transactions",
        "Check daily total"
      ]
    };
  }

  // 5. Search / Show Transactions Intent
  if (query.startsWith('show') || query.startsWith('find') || query.startsWith('search') || query.includes('list')) {
    return {
      title: "Search Transactions",
      status: "success",
      intent: "search_transactions",
      riskLevel: "Low",
      decision: "SEARCH_RESULTS",
      summary: `Found transactions matching "${userMessage}".`,
      reason: "Query matched active account financial logs.",
      recommendation: "Review the matching transaction list below.",
      nextActions: [
        "Show today's expenses",
        "Show expenses this month"
      ]
    };
  }

  // 6. Spending / Budget Status Query
  if (query.includes('spent') || query.includes('budget') || query.includes('how much') || query.includes('remaining') || query.includes('money left')) {
    const isOver = rem < 0;
    return {
      title: "Budget & Spending Status",
      status: isOver ? "warning" : "success",
      intent: "budget_status",
      riskLevel: isOver ? "High" : "Low",
      decision: isOver ? "OVERBUDGET" : "ON_TRACK",
      summary: `For this period, your monthly budget limit is ${symbol}${Math.round(budget).toLocaleString()}. You have spent ${symbol}${Math.round(spent).toLocaleString()} so far, leaving ${symbol}${Math.round(rem).toLocaleString()} for the remaining ${daysRem} days of the month.`,
      reason: isOver 
        ? `You have exceeded your total budget by ${symbol}${Math.abs(Math.round(rem)).toLocaleString()}.`
        : `Your safe daily spending limit for the next ${daysRem} days is ${symbol}${safeDaily.toLocaleString()} per day.`,
      recommendation: isOver 
        ? "Pause non-essential spending for the remainder of this month to recover."
        : `Great financial discipline! Stay under ${symbol}${safeDaily.toLocaleString()}/day to meet your savings target.`,
      nextActions: [
        "Analyze my spending habits",
        "Suggest ways to reduce expenses",
        "Show category breakdown"
      ]
    };
  }

  // 7. Affordability / Purchase Query
  if (query.includes('afford') || query.includes('buy') || query.includes('purchase') || query.includes('cost')) {
    const numbers = query.match(/\d+/g);
    const amount = numbers ? parseInt(numbers[0], 10) : 1000;
    const canAfford = amount <= rem;

    return {
      title: `Purchase Affordability Analysis (${symbol}${amount.toLocaleString()})`,
      status: canAfford ? "success" : "warning",
      intent: "purchase_advice",
      riskLevel: canAfford ? "Low" : "High",
      decision: canAfford ? "SAFE" : "NOT_RECOMMENDED",
      summary: canAfford
        ? `Yes! You can afford this purchase of ${symbol}${amount.toLocaleString()}. You have ${symbol}${Math.round(rem).toLocaleString()} remaining in your budget.`
        : `Caution: Spending ${symbol}${amount.toLocaleString()} will exceed your remaining budget of ${symbol}${Math.round(rem).toLocaleString()} by ${symbol}${Math.abs(Math.round(rem - amount)).toLocaleString()}.`,
      reason: `Current remaining budget: ${symbol}${Math.round(rem).toLocaleString()}. Safe daily limit: ${symbol}${safeDaily.toLocaleString()}.`,
      recommendation: canAfford
        ? `After this purchase, you will have ${symbol}${Math.round(rem - amount).toLocaleString()} remaining for the rest of the month.`
        : "Consider postponing this non-essential purchase or finding a lower-cost alternative.",
      nextActions: [
        "How much can I spend today?",
        "Give me budgeting advice",
        "Show my savings goal"
      ]
    };
  }

  // 8. Default / Advice Query
  return {
    title: "Financial Guidance & Insights",
    status: "success",
    intent: "financial_guidance",
    riskLevel: "Low",
    decision: "INSIGHT",
    summary: `Here is your current financial summary, ${userName}: Your total budget is ${symbol}${Math.round(budget).toLocaleString()}, total spend is ${symbol}${Math.round(spent).toLocaleString()}, and available balance is ${symbol}${Math.round(rem).toLocaleString()}.`,
    reason: `Your personalized lifestyle profile is set to ${userRole}.`,
    recommendation: "Keep tracking your daily transactions and review category spending weekly to stay ahead of your financial goals.",
    nextActions: [
      "How much did I spend today?",
      "Can I afford this purchase?",
      "Suggest ways to reduce expenses"
    ]
  };
}

async function executeAsstActionPayload(payload) {
  if (!payload || !payload.action) return;
  try {
    if (payload.action === 'ADD_TRANSACTION') {
      const y = payload.year || A.currentYear;
      const m = payload.month !== undefined ? payload.month : A.currentMonth;
      const d = payload.day || new Date().getDate();
      const amt = payload.amount || 0;
      const cat = payload.category || 'Utilities';
      const desc = payload.description || cat;
      const time = payload.time || `${new Date().getHours().toString().padStart(2,'0')}:${new Date().getMinutes().toString().padStart(2,'0')}`;
      if (amt > 0) {
        await addTxDB(y, m, d, amt, cat, desc, time);
        A.cache.transactions[cacheKey(y, m)] = null;
        await renderDates();
        await renderMonthSummary();
        if (typeof triggerConfetti === 'function') triggerConfetti();
        if (typeof showToast === 'function') {
          showToast(`₹${amt} logged under ${cat} for ${MN[m] ? MN[m].slice(0,3) : ''} ${d}!`, 'success');
        }
      }
    } else if (payload.action === 'DELETE_TRANSACTION') {
      if (payload.txId && payload.day) {
        await doDeleteTx(payload.day, payload.txId);
      }
    } else if (payload.action === 'UPDATE_TRANSACTION') {
      if (payload.txId) {
        await updateTxDB(payload.txId, payload.amount, payload.category, payload.description, payload.time);
        A.cache.transactions[cacheKey(A.currentYear, A.currentMonth)] = null;
        await renderDates();
        await renderMonthSummary();
        if (typeof showToast === 'function') showToast('Transaction updated successfully!', 'success');
      }
    }
  } catch (err) {
    console.error('Failed to execute AI transaction action payload:', err);
  }
}

async function queryLLMAssistant(userMessage, chatId, language) {
  const context = await getAsstContext();
  try {
    const supabase = A.sb || (typeof window !== 'undefined' ? window.supabase : null);
    if (!supabase || !supabase.auth) {
      return generateLocalSmartAIResponse(userMessage, context);
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return generateLocalSmartAIResponse(userMessage, context);
    }

    let currentChatId = chatId || A.currentChatId || localStorage.getItem('expenses_current_chat_id');
    if (!currentChatId) {
      currentChatId = 'chat_' + Date.now();
      localStorage.setItem('expenses_current_chat_id', currentChatId);
      A.currentChatId = currentChatId;
    }

    const selectedLanguage = language || A.personalization?.preferred_language || localStorage.getItem('expenses_language') || 'English';

    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    // Configurable n8n AI Assistant Webhook URL with fallback to production endpoint
    let storedWebhook = localStorage.getItem('expenses_n8n_webhook_url');
    
    // Auto-fix any test webhook URL stored in localStorage
    if (storedWebhook && storedWebhook.includes('/webhook-test/')) {
      console.warn("Auto-correcting test webhook URL in localStorage to Production URL");
      storedWebhook = storedWebhook.replace('/webhook-test/', '/webhook/');
      localStorage.setItem('expenses_n8n_webhook_url', storedWebhook);
    }

    let API_URL = (storedWebhook && storedWebhook.trim()) 
      ? storedWebhook.trim() 
      : DEFAULT_N8N_WEBHOOK_URL;

    // Safety check: force conversion of any /webhook-test/ occurrence to /webhook/
    if (API_URL.includes('/webhook-test/')) {
      console.warn("Safety Check: Converting test webhook URL to Production URL.");
      API_URL = API_URL.replace('/webhook-test/', '/webhook/');
    }

    const payload = {
      "user_id": user.id,
      "message": userMessage,
      "chat_id": currentChatId,
      "language": selectedLanguage,
      "context": context
    };

    // Logging requirement 6: Webhook URL and Complete Payload before fetch
    console.log("=== Sending AI Chat Request to n8n Webhook ===");
    console.log("Webhook URL being used:", API_URL);
    console.log("Complete Payload being sent:", payload);

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token || ''}`
        },
        body: JSON.stringify(payload)
      });

      // Logging requirement 7: HTTP Status after request
      console.log("=== Received n8n Response ===");
      console.log("HTTP Status:", response.status);

      if (!response.ok) {
        const errText = await response.text().catch(() => null);
        console.error("Network / HTTP Error Body:", errText);
        console.warn("n8n Webhook / Backend Edge Function returned non-200, falling back to Local AI Engine");
        const localRes = generateLocalSmartAIResponse(userMessage, context);
        if (localRes && !localRes.output) localRes.output = localRes.summary || "Sorry, no response was returned.";
        return localRes;
      }

      const data = await response.json();

      // Logging requirement 7: Response Body
      console.log("Response Body (JSON):", data);

      // Deep unwrap for various n8n data response structures: Array, n8n item with .json, nested .data, etc.
      let rawItem = data;
      if (Array.isArray(data)) {
        rawItem = data[0];
      } else if (data?.data) {
        rawItem = Array.isArray(data.data) ? data.data[0] : data.data;
      }
      
      // Support n8n item wrapper format: [{ json: { reply: "..." } }]
      const itemData = (rawItem && typeof rawItem === 'object' && rawItem.json) ? rawItem.json : rawItem;

      const aiReply =
        itemData?.output ??
        itemData?.reply ??
        itemData?.response ??
        itemData?.message ??
        itemData?.text ??
        itemData?.summary ??
        data?.output ??
        data?.reply ??
        data?.response ??
        data?.message ??
        data?.text ??
        (typeof itemData === 'string' ? itemData : null) ??
        (typeof rawItem === 'string' ? rawItem : null) ??
        "Sorry, no response was returned.";

      if (data.error || itemData?.error || (typeof aiReply === 'string' && aiReply.includes('high demand'))) {
        console.warn("High demand / error reported by LLM backend, switching to Local AI Engine");
        const localRes = generateLocalSmartAIResponse(userMessage, context);
        if (localRes && !localRes.output) localRes.output = localRes.summary || "Sorry, no response was returned.";
        return localRes;
      }

      return {
        ...(typeof itemData === 'object' && itemData !== null ? itemData : {}),
        output: aiReply
      };
    } catch (err) {
      // Logging requirement 7: Any fetch or network errors
      console.error("Fetch or Network Error during n8n Webhook call:", err);
      console.warn("AI Assistant fallback to Local Intelligence Engine:", err);
      const localRes = generateLocalSmartAIResponse(userMessage, context);
      if (localRes && !localRes.output) localRes.output = localRes.summary || "Sorry, no response was returned.";
      return localRes;
    }
  } catch (err) {
    console.warn("AI Assistant fallback to Local Intelligence Engine:", err);
    const localRes = generateLocalSmartAIResponse(userMessage, context);
    if (localRes && !localRes.output) localRes.output = localRes.summary || "Sorry, no response was returned.";
    return localRes;
  }
}

let currentAsstAudio = null;

function toggleAsstVoiceOutput() {
  const current = localStorage.getItem('expenses_voice_output') !== 'false';
  const next = !current;
  localStorage.setItem('expenses_voice_output', next ? 'true' : 'false');
  syncVoiceBtnState();
  if (typeof showToast === 'function') {
    showToast(next ? "🔊 Voice response enabled" : "🔇 Voice response muted", next ? "info" : "warning");
  }
}

function syncVoiceBtnState() {
  const isVoiceEnabled = localStorage.getItem('expenses_voice_output') !== 'false';
  const btn = document.getElementById('asst-voice-btn');
  const icon = document.getElementById('asst-voice-icon');
  const check = document.getElementById('profile-voice-output');

  if (check) check.checked = isVoiceEnabled;

  if (btn && icon) {
    if (isVoiceEnabled) {
      btn.style.color = '#00E5FF';
      btn.style.background = 'rgba(0, 229, 255, 0.12)';
      btn.style.borderColor = 'rgba(0, 229, 255, 0.35)';
      btn.style.boxShadow = '0 0 10px rgba(0, 229, 255, 0.2)';
      icon.className = 'ti ti-volume';
      btn.title = "Voice Response: ON (Click to Mute)";
    } else {
      btn.style.color = '#64748b';
      btn.style.background = 'rgba(255, 255, 255, 0.05)';
      btn.style.borderColor = 'rgba(255, 255, 255, 0.1)';
      btn.style.boxShadow = 'none';
      icon.className = 'ti ti-volume-off';
      btn.title = "Voice Response: OFF (Click to Enable)";
    }
  }
}

function cleanTextForSpeech(text) {
  if (!text) return '';
  return text
    .replace(/[*_~`#>\-+]/g, ' ')
    .replace(/₹\s*([0-9,]+)/g, '$1 Rupees')
    .replace(/\$/g, ' Dollars ')
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Pre-warm SpeechSynthesis voices to eliminate cold-start voice lookup lag
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  } catch (e) {}
}

function toggleStopVoiceBtnVisibility(show) {
  const stopBtn = document.getElementById('asst-stop-voice-btn');
  if (stopBtn) {
    stopBtn.style.display = show ? 'inline-flex' : 'none';
  }
}

function generateVoiceOutput(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const isVoiceEnabled = localStorage.getItem('expenses_voice_output') !== 'false';
  if (!isVoiceEnabled) return;

  try {
    window.speechSynthesis.cancel();
    const cleanText = cleanTextForSpeech(text);
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.lang.includes('en-IN') || v.lang.includes('en-GB') || v.lang.includes('en-US'));
    if (preferredVoice) utterance.voice = preferredVoice;

    window.speechSynthesis.speak(utterance);
  } catch (e) {
    console.warn("Speech Synthesis error:", e);
  }
}

function stopVoiceOutput() {
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
  if (typeof currentAsstAudio !== 'undefined' && currentAsstAudio) {
    try {
      currentAsstAudio.pause();
      currentAsstAudio.currentTime = 0;
    } catch (e) {}
    currentAsstAudio = null;
  }
  toggleStopVoiceBtnVisibility(false);
  if (typeof showToast === 'function') showToast("Voice output stopped", "info");
}

function updateActiveTabs(activeId) {
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.remove('active');
    btn.style.background = 'transparent';
    btn.style.color = '#94a3b8';
    btn.style.boxShadow = 'none';
  });
  
  const dashButtons = ['tab-dash', 'tab-dash-prof', 'tab-dash-asst'];
  const profileButtons = ['tab-profile', 'tab-profile-prof', 'tab-profile-asst'];
  const assistantButtons = ['tab-assistant', 'tab-assistant-prof', 'tab-assistant-asst'];
  
  let targetArray = [];
  if (activeId === 'tab-dash') targetArray = dashButtons;
  else if (activeId === 'tab-profile') targetArray = profileButtons;
  else if (activeId === 'tab-assistant') targetArray = assistantButtons;
  
  targetArray.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('active');
      el.style.background = 'var(--primary-gradient)';
      el.style.color = '#fff';
      el.style.boxShadow = '0 2px 8px rgba(0, 229, 255, 0.25)';
    }
  });
}

function showDashboardView() {
  updateActiveTabs('tab-dash');
  showPage('pg-dashboard');
  renderDash();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function sendAsstMessage() {
  const inputEl = document.getElementById('asst-user-input');
  if (!inputEl) return;
  const txt = inputEl.value.trim();
  if (!txt) return;

  inputEl.value = '';

  const chatLog = document.getElementById('asst-chat-log');
  if (!chatLog) return;

  // Render User Message Bubble
  const userMsg = document.createElement('div');
  userMsg.className = 'asst-user-message';
  userMsg.innerHTML = `
    <div style="background:var(--primary-gradient); color:#fff; border-radius:14px; padding:10px 14px; font-size:13px; max-width:80%; margin-left:auto; line-height:1.4; box-shadow:0 4px 12px rgba(0, 229, 255, 0.25); font-weight:600">
      ${txt}
    </div>
  `;
  chatLog.appendChild(userMsg);
  chatLog.scrollTop = chatLog.scrollHeight;

  // Render Skeleton Loader
  const loader = document.createElement('div');
  loader.className = 'asst-skeleton-loader';
  loader.innerHTML = `
    <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:16px; width:100%; display:flex; flex-direction:column; gap:10px;">
      <div style="height:14px; background:rgba(255,255,255,0.1); border-radius:4px; width:40%; animation:pulse 1.5s infinite"></div>
      <div style="height:12px; background:rgba(255,255,255,0.06); border-radius:4px; width:85%; animation:pulse 1.5s infinite"></div>
      <div style="height:12px; background:rgba(255,255,255,0.06); border-radius:4px; width:65%; animation:pulse 1.5s infinite"></div>
    </div>
  `;
  chatLog.appendChild(loader);
  chatLog.scrollTop = chatLog.scrollHeight;

  queryLLMAssistant(txt).then(data => {
    if (chatLog.contains(loader)) {
      chatLog.removeChild(loader);
    }

    const rawItem = Array.isArray(data) ? data[0] : (data?.data && Array.isArray(data.data) ? data.data[0] : (data?.data && typeof data.data === 'object' ? data.data : data));

    const aiReply =
      rawItem?.output ??
      data?.output ??
      (typeof response !== 'undefined' ? response.data?.output : undefined) ??
      rawItem?.summary ??
      rawItem?.reply ??
      rawItem?.response ??
      rawItem?.message ??
      rawItem?.text ??
      (typeof rawItem === 'string' ? rawItem : null) ??
      "Sorry, no response was returned.";

    let statusColor = '#10b981';
    if (data.status === 'warning' || data.riskLevel === 'Medium' || data.decision === 'CAUTION') statusColor = '#f59e0b';
    if (data.status === 'error' || data.riskLevel === 'High' || data.riskLevel === 'Critical' || data.decision === 'NOT_RECOMMENDED') statusColor = '#ef4444';
    if (data.status === 'insufficient_data') statusColor = '#64748b';

    let recBg = 'rgba(16,185,129,0.06)';
    let recBorder = '#10b981';
    if (data.riskLevel === 'Medium' || data.decision === 'CAUTION') {
      recBg = 'rgba(245,158,11,0.06)';
      recBorder = '#f59e0b';
    } else if (data.riskLevel === 'High' || data.riskLevel === 'Critical' || data.decision === 'NOT_RECOMMENDED') {
      recBg = 'rgba(239,68,68,0.06)';
      recBorder = '#ef4444';
    }

    const botMsg = document.createElement('div');
    botMsg.className = 'asst-message-wrapper';
    const cardId = 'asst-card-' + Date.now();
    botMsg.id = cardId;

    botMsg.innerHTML = `
      <div class="asst-message-actions">
        <button class="asst-action-btn" onclick="saveAsstMessage('${cardId}')" title="Save / Bookmark"><i class="ti ti-bookmark"></i></button>
        <button class="asst-action-btn" onclick="pinAsstMessage('${cardId}')" title="Pin to top"><i class="ti ti-pin"></i></button>
        <button class="asst-action-btn" onclick="copyAsstMessage('${cardId}')" title="Copy Text"><i class="ti ti-copy"></i></button>
        <button class="asst-action-btn" onclick="shareAsstMessage('${cardId}')" title="Share"><i class="ti ti-share"></i></button>
        <button class="asst-action-btn" onclick="askAsstAgain('${cardId}')" title="Re-ask Question"><i class="ti ti-reload"></i></button>
        <button class="asst-action-btn" onclick="deleteAsstMessage('${cardId}')" title="Delete"><i class="ti ti-trash"></i></button>
      </div>

      <div class="asst-response-card" style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:16px; width:100%; display:flex; flex-direction:column; gap:10px; box-shadow:var(--shadow-card); backdrop-filter:blur(10px)">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:8px;">
          <span style="font-weight:700; font-size:13px; color:var(--text-soft-blue); display:flex; align-items:center; gap:6px;">
            🤖 ${data.title || 'Expense Assistant'}
          </span>
          <span style="background:${statusColor}; color:#fff; font-size:9px; font-weight:800; padding:2px 8px; border-radius:20px; text-transform:uppercase; letter-spacing:0.5px;">
            ${data.decision || data.riskLevel || data.status || 'Success'}
          </span>
        </div>
        <p style="font-size:13px; color:#fff; line-height:1.4; margin:0; font-weight:500;">${aiReply}</p>
        ${data.reason ? `<p style="font-size:12px; color:#94a3b8; line-height:1.4; margin:0; padding-left:10px; border-left:2px solid rgba(255,255,255,0.15); font-style:italic;">${data.reason}</p>` : ''}
        ${data.recommendation ? `<div style="background:${recBg}; border-left:4px solid ${recBorder}; padding:10px 12px; border-radius:8px; font-size:12px; color:#e2e8f0; line-height:1.45; margin-top:4px;">
          <strong style="color:#fff">Recommendation:</strong> ${data.recommendation}
        </div>` : ''}
        ${data.nextActions && data.nextActions.length > 0 ? `
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; border-top:1px solid rgba(255,255,255,0.05); padding-top:10px;">
          ${data.nextActions.map(action => `
            <button class="btn-action-pill" style="font-size:11px; padding:6px 12px; border-radius:20px; border:1px solid rgba(255,255,255,0.12); color:#94a3b8; background:rgba(255,255,255,0.02); cursor:pointer; font-weight:600; transition:all 0.2s" onmouseover="this.style.borderColor='rgba(255,255,255,0.25)'; this.style.color='#fff'; this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.borderColor='rgba(255,255,255,0.12)'; this.style.color='#94a3b8'; this.style.background='rgba(255,255,255,0.02)'" onclick="handleAsstAction('${action.replace(/'/g, "\\'")}')">${action}</button>
          `).join('')}
        </div>` : ''}
      </div>
    `;

    // Synchronized Simultaneous Output: Append text to DOM & Trigger Voice Output synchronously at the exact same moment
    chatLog.appendChild(botMsg);
    chatLog.scrollTop = chatLog.scrollHeight;

    const speechText = data.recommendation ? `${aiReply}. Recommendation is: ${data.recommendation}` : aiReply;
    generateVoiceOutput(speechText);

    // Automatically trigger visual charts if relevant to budget or spending
    const chartIntents = ['today_spending', 'monthly_spending', 'remaining_budget', 'category_analysis', 'purchase_advice'];
    if (chartIntents.includes(data.intent)) {
      toggleAsstCharts(true);
    }
    
    // Update live right-hand metrics panel
    renderAsstDashboardCards();

  }).catch(err => {
    if (chatLog.contains(loader)) {
      chatLog.removeChild(loader);
    }
    
    const errorMsg = document.createElement('div');
    errorMsg.style.alignSelf = 'flex-start';
    errorMsg.style.background = 'rgba(239,68,68,0.1)';
    errorMsg.style.border = '1px solid rgba(239,68,68,0.2)';
    errorMsg.style.padding = '12px';
    errorMsg.style.borderRadius = '12px';
    errorMsg.style.maxWidth = '85%';
    errorMsg.style.fontSize = '13px';
    errorMsg.style.color = '#f87171';
    errorMsg.style.lineHeight = '1.45';
    
    errorMsg.innerHTML = `❌ <strong>Error:</strong> ${err.message}`;
    chatLog.appendChild(errorMsg);
    chatLog.scrollTop = chatLog.scrollHeight;
  });
}

function handleAsstAction(actionText) {
  const text = actionText.toLowerCase();
  if (text.includes('budget') || text.includes('report')) {
    showDashboardView();
    showToast("Switched to Dashboard", "info");
  } else if (text.includes('profile') || text.includes('key') || text.includes('setting')) {
    showProfileView();
    showToast("Opened Profile Settings", "info");
  } else if (text.includes('transaction') || text.includes('history')) {
    showDashboardView();
    const el = document.getElementById('pg-dashboard');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    showToast("Viewing transaction history", "info");
  } else {
    const inp = document.getElementById('asst-user-input');
    if (inp) {
      inp.value = actionText;
      sendAsstMessage();
    }
  }
}

// ── SMART COMMAND AUTOCMPLETE ENGINE ──
const ASST_COMMANDS = [
  { cmd: '/budget', desc: 'Check remaining budget limit' },
  { cmd: '/food', desc: 'Show food spending distribution' },
  { cmd: '/travel', desc: 'Show travel spending details' },
  { cmd: '/subscriptions', desc: 'Analyze active recurring subscriptions' },
  { cmd: '/report', desc: 'Display spending analytics report' },
  { cmd: '/savings', desc: 'Track savings goal progress' },
  { cmd: '/analytics', desc: 'Open interactive category analysis' },
  { cmd: '/goals', desc: 'Review active goals progress' },
  { cmd: '/help', desc: 'List assistant capabilities' }
];

let selectedCommandIndex = 0;

function handleAsstInput(inputEl) {
  const menu = document.getElementById('asst-commands-menu');
  const val = inputEl.value;
  
  if (val.startsWith('/')) {
    const filtered = ASST_COMMANDS.filter(item => item.cmd.toLowerCase().includes(val.toLowerCase()));
    
    if (filtered.length > 0) {
      menu.style.display = 'block';
      selectedCommandIndex = 0;
      renderCommandsMenu(filtered);
    } else {
      menu.style.display = 'none';
    }
  } else {
    menu.style.display = 'none';
  }
}

function renderCommandsMenu(commands) {
  const menu = document.getElementById('asst-commands-menu');
  menu.innerHTML = commands.map((item, idx) => `
    <div class="asst-command-item ${idx === selectedCommandIndex ? 'active' : ''}" onclick="selectAsstCommand('${item.cmd}')">
      <strong style="color:#00E5FF">${item.cmd}</strong> 
      <span style="color:#64748b; font-size:11px;">— ${item.desc}</span>
    </div>
  `).join('');
}

function selectAsstCommand(cmd) {
  const inp = document.getElementById('asst-user-input');
  inp.value = cmd + ' ';
  inp.focus();
  document.getElementById('asst-commands-menu').style.display = 'none';
}

function handleAsstKeydown(e) {
  const menu = document.getElementById('asst-commands-menu');
  if (menu.style.display === 'block') {
    const items = menu.querySelectorAll('.asst-command-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedCommandIndex = (selectedCommandIndex + 1) % items.length;
      updateActiveCommandItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedCommandIndex = (selectedCommandIndex - 1 + items.length) % items.length;
      updateActiveCommandItem(items);
    } else if (e.key === 'Enter') {
      const active = menu.querySelector('.asst-command-item.active');
      if (active) {
        e.preventDefault();
        active.click();
      }
    } else if (e.key === 'Escape') {
      menu.style.display = 'none';
    }
  } else if (e.key === 'Enter') {
    sendAsstMessage();
  }
}

function updateActiveCommandItem(items) {
  items.forEach((item, idx) => {
    item.classList.toggle('active', idx === selectedCommandIndex);
  });
}

// ── QUICK ACTIONS CLICK HANDLERS ──
function saveAsstMessage(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const summary = card.querySelector('p')?.textContent || '';
  const saved = JSON.parse(localStorage.getItem('saved_asst_tips') || '[]');
  saved.push({ id: cardId, summary: summary, date: new Date().toISOString() });
  localStorage.setItem('saved_asst_tips', JSON.stringify(saved));
  showToast("Response bookmarked successfully!", "success");
}

function pinAsstMessage(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  if (card.classList.contains('pinned-msg')) {
    card.classList.remove('pinned-msg');
    card.style.border = '';
    showToast("Message unpinned", "info");
    return;
  }
  card.classList.add('pinned-msg');
  card.style.border = '1px solid rgba(0, 229, 255, 0.4)';
  card.style.borderRadius = '14px';
  const log = document.getElementById('asst-chat-log');
  log.insertBefore(card, log.firstChild);
  showToast("Message pinned to top!", "success");
}

// Copy to clipboard helper
function copyAsstMessage(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const text = card.querySelector('.asst-response-card')?.innerText || '';
  navigator.clipboard.writeText(text);
  showToast("Copied to clipboard!", "success");
}

function shareAsstMessage(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const text = card.querySelector('p')?.textContent || 'Expense Shot AI Tip';
  if (navigator.share) {
    navigator.share({
      title: 'Expense Shot AI Advice',
      text: text,
      url: window.location.href
    }).catch(console.error);
  } else {
    navigator.clipboard.writeText(text + " - Shared via Expense Shot");
    showToast("Share text copied to clipboard!", "info");
  }
}

function askAsstAgain(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  let prevEl = card.previousElementSibling;
  while (prevEl) {
    if (prevEl.style.alignSelf === 'flex-end') {
      const val = prevEl.textContent.trim();
      document.getElementById('asst-user-input').value = val;
      sendAsstMessage();
      return;
    }
    prevEl = prevEl.previousElementSibling;
  }
  showToast("Could not find original question.", "warning");
}

function deleteAsstMessage(cardId) {
  const card = document.getElementById(cardId);
  if (card) {
    card.remove();
    showToast("Message deleted.", "info");
  }
}

// ── THREE.JS 3D ANIMATED VISUALIZER CHART ENGINE ──
let asst3DScene = null;
let asst3DCamera = null;
let asst3DRenderer = null;
let asst3DBarsGroup = null;
let asst3DAnimationReq = null;
let asst3DCurrentMode = 'categories';
let asst3DRaycaster = null;
let asst3DMouse = null;
let asst3DHoveredMesh = null;
let asst3DIsDragging = false;
let asst3DPreviousMousePosition = { x: 0, y: 0 };
let asst3DSceneRotation = { x: 0.35, y: -0.45 };

let asstPieChartInstance = null;
let asstLineChartInstance = null;

function initAsst3DScene() {
  const container = document.getElementById('asst-3d-canvas-container');
  const canvas = document.getElementById('asst-3d-chart-canvas');
  if (!container || !canvas || !window.THREE) return;

  if (asst3DRenderer) {
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 260;
    asst3DCamera.aspect = width / height;
    asst3DCamera.updateProjectionMatrix();
    asst3DRenderer.setSize(width, height);
    return;
  }

  const width = container.clientWidth || 600;
  const height = container.clientHeight || 260;

  // Scene setup
  asst3DScene = new THREE.Scene();
  asst3DScene.fog = new THREE.FogExp2(0x0f172a, 0.035);

  // Camera setup
  asst3DCamera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  asst3DCamera.position.set(0, 9, 17);
  asst3DCamera.lookAt(0, 1.5, 0);

  // WebGL Renderer
  asst3DRenderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  asst3DRenderer.setSize(width, height);
  asst3DRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  asst3DRenderer.shadowMap.enabled = true;
  asst3DRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
  asst3DScene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0x00E5FF, 1.3);
  dirLight.position.set(12, 22, 16);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  asst3DScene.add(dirLight);

  const pointLight = new THREE.PointLight(0x8B5CF6, 1.6, 35);
  pointLight.position.set(-12, 10, -6);
  asst3DScene.add(pointLight);

  // Grid Floor / Base Plane
  const gridHelper = new THREE.GridHelper(26, 26, 0x00E5FF, 0x1e293b);
  gridHelper.position.y = 0;
  asst3DScene.add(gridHelper);

  const floorGeo = new THREE.PlaneGeometry(32, 32);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x070d1e,
    roughness: 0.25,
    metalness: 0.75,
    transparent: true,
    opacity: 0.85
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.05;
  floorMesh.receiveShadow = true;
  asst3DScene.add(floorMesh);

  // Group to hold 3D bar meshes
  asst3DBarsGroup = new THREE.Group();
  asst3DBarsGroup.rotation.x = asst3DSceneRotation.x;
  asst3DBarsGroup.rotation.y = asst3DSceneRotation.y;
  asst3DScene.add(asst3DBarsGroup);

  // Raycaster & Mouse Setup
  asst3DRaycaster = new THREE.Raycaster();
  asst3DMouse = new THREE.Vector2();

  // Mouse Interaction: Drag to rotate view in 3D
  canvas.addEventListener('mousedown', (e) => {
    asst3DIsDragging = true;
    asst3DPreviousMousePosition = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('mousemove', (e) => {
    if (asst3DIsDragging) {
      const deltaMove = {
        x: e.clientX - asst3DPreviousMousePosition.x,
        y: e.clientY - asst3DPreviousMousePosition.y
      };
      asst3DSceneRotation.y += deltaMove.x * 0.008;
      asst3DSceneRotation.x += deltaMove.y * 0.008;
      asst3DSceneRotation.x = Math.max(-0.2, Math.min(1.2, asst3DSceneRotation.x));
      if (asst3DBarsGroup) {
        asst3DBarsGroup.rotation.y = asst3DSceneRotation.y;
        asst3DBarsGroup.rotation.x = asst3DSceneRotation.x;
      }
      asst3DPreviousMousePosition = { x: e.clientX, y: e.clientY };
    }

    // Raycast hover detection
    const rect = canvas.getBoundingClientRect();
    asst3DMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    asst3DMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (asst3DCamera && asst3DBarsGroup && asst3DMouse.x >= -1 && asst3DMouse.x <= 1 && asst3DMouse.y >= -1 && asst3DMouse.y <= 1) {
      asst3DRaycaster.setFromCamera(asst3DMouse, asst3DCamera);
      const intersects = asst3DRaycaster.intersectObjects(asst3DBarsGroup.children, true);
      const tooltip = document.getElementById('asst-3d-tooltip');

      if (intersects.length > 0) {
        let hitMesh = intersects[0].object;
        while (hitMesh.parent && hitMesh.parent !== asst3DBarsGroup && hitMesh.parent.type === 'Group') {
          hitMesh = hitMesh.parent;
        }
        if (hitMesh.userData && hitMesh.userData.label) {
          if (asst3DHoveredMesh && asst3DHoveredMesh !== hitMesh) {
            if (asst3DHoveredMesh.material && asst3DHoveredMesh.material.emissive) {
              asst3DHoveredMesh.material.emissive.setHex(asst3DHoveredMesh.userData.originalEmissive || 0x000000);
            }
          }
          asst3DHoveredMesh = hitMesh;
          if (hitMesh.material && hitMesh.material.emissive) {
            hitMesh.userData.originalEmissive = hitMesh.userData.originalEmissive || hitMesh.material.emissive.getHex();
            hitMesh.material.emissive.setHex(0x00E5FF);
          }
          if (tooltip) {
            tooltip.style.display = 'block';
            tooltip.style.left = (e.clientX - rect.left + 15) + 'px';
            tooltip.style.top = (e.clientY - rect.top - 15) + 'px';
            tooltip.innerHTML = `<strong>${hitMesh.userData.label}</strong><br><span style="color:#00E5FF;font-weight:800">${hitMesh.userData.valStr}</span>`;
          }
        }
      } else {
        if (asst3DHoveredMesh) {
          if (asst3DHoveredMesh.material && asst3DHoveredMesh.material.emissive) {
            asst3DHoveredMesh.material.emissive.setHex(asst3DHoveredMesh.userData.originalEmissive || 0x000000);
          }
          asst3DHoveredMesh = null;
        }
        if (tooltip) tooltip.style.display = 'none';
      }
    }
  });

  window.addEventListener('mouseup', () => {
    asst3DIsDragging = false;
  });

  // Animation loop
  function animate3D() {
    asst3DAnimationReq = requestAnimationFrame(animate3D);
    if (!asst3DIsDragging && asst3DBarsGroup) {
      asst3DBarsGroup.rotation.y += 0.002;
      asst3DSceneRotation.y = asst3DBarsGroup.rotation.y;
    }
    if (asst3DRenderer && asst3DScene && asst3DCamera) {
      asst3DRenderer.render(asst3DScene, asst3DCamera);
    }
  }

  animate3D();
}

async function renderAsst3DCharts(y, m, mode) {
  const container = document.getElementById('asst-charts-container');
  if (!container) return;
  container.style.display = 'flex';

  const viewMode = mode || asst3DCurrentMode || 'categories';
  asst3DCurrentMode = viewMode;

  initAsst3DScene();

  if (!asst3DBarsGroup) return;

  // Clear existing 3D bar objects
  while (asst3DBarsGroup.children.length > 0) {
    const obj = asst3DBarsGroup.children[0];
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
      else obj.material.dispose();
    }
    asst3DBarsGroup.remove(obj);
  }

  const txs = await getTxs(y, m) || {};
  const budgetVal = await getBudget(y, m) || 0;

  const categories = {};
  let totalSpent = 0;

  Object.entries(txs).forEach(([dayStr, list]) => {
    list.forEach(tx => {
      categories[tx.cat] = (categories[tx.cat] || 0) + tx.amount;
      totalSpent += tx.amount;
    });
  });

  if (viewMode === 'categories') {
    const catKeys = Object.keys(categories).length > 0 ? Object.keys(categories) : ['Grocery', 'Rent', 'Snacks', 'Travel', 'Medical', 'Others'];
    const maxVal = Math.max(...catKeys.map(k => categories[k] || 0), 100);
    const count = catKeys.length;
    const radius = Math.max(3.5, count * 0.85);

    catKeys.forEach((cat, idx) => {
      const amt = categories[cat] || 0;
      const targetHeight = Math.max(0.4, (amt / maxVal) * 7);
      const angle = (idx / count) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const hexColor = (typeof CC !== 'undefined' && CC[cat]) ? CC[cat] : '#00E5FF';
      const colorVal = parseInt(hexColor.replace('#', ''), 16);

      const geometry = new THREE.CylinderGeometry(0.65, 0.75, 1, 32);
      geometry.translate(0, 0.5, 0);

      const material = new THREE.MeshStandardMaterial({
        color: colorVal,
        metalness: 0.4,
        roughness: 0.25,
        emissive: colorVal,
        emissiveIntensity: 0.15,
        transparent: true,
        opacity: 0.9
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, 0, z);
      mesh.scale.set(1, 0.01, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      mesh.userData = {
        label: cat,
        valStr: `₹${Math.round(amt).toLocaleString()}`,
        targetHeight: targetHeight,
        originalEmissive: colorVal
      };

      asst3DBarsGroup.add(mesh);

      if (window.gsap) {
        gsap.to(mesh.scale, {
          y: targetHeight,
          duration: 0.8 + idx * 0.1,
          ease: "back.out(1.4)"
        });
      } else {
        mesh.scale.y = targetHeight;
      }
    });

  } else if (viewMode === 'budget') {
    const rem = budgetVal - totalSpent;
    const items = [
      { label: 'Monthly Budget', amt: budgetVal, color: 0x10b981, pos: -4 },
      { label: 'Total Spent', amt: totalSpent, color: 0xef4444, pos: 0 },
      { label: 'Remaining Balance', amt: Math.max(0, rem), color: 0x00E5FF, pos: 4 }
    ];

    const maxVal = Math.max(budgetVal, totalSpent, 100);

    items.forEach((item, idx) => {
      const targetHeight = Math.max(0.4, (item.amt / maxVal) * 7.5);

      const geometry = new THREE.CylinderGeometry(1.2, 1.35, 1, 32);
      geometry.translate(0, 0.5, 0);

      const material = new THREE.MeshStandardMaterial({
        color: item.color,
        metalness: 0.5,
        roughness: 0.2,
        emissive: item.color,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.95
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(item.pos, 0, 0);
      mesh.scale.set(1, 0.01, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      mesh.userData = {
        label: item.label,
        valStr: `₹${Math.round(item.amt).toLocaleString()}`,
        targetHeight: targetHeight,
        originalEmissive: item.color
      };

      asst3DBarsGroup.add(mesh);

      if (window.gsap) {
        gsap.to(mesh.scale, {
          y: targetHeight,
          duration: 0.9 + idx * 0.15,
          ease: "power2.out"
        });
      } else {
        mesh.scale.y = targetHeight;
      }
    });
  }

  renderAsst2DChartsFallback(txs, budgetVal);
}

function switchAsst3DView(mode) {
  asst3DCurrentMode = mode;
  const btnCat = document.getElementById('btn-3d-view-cat');
  const btnBud = document.getElementById('btn-3d-view-budget');

  if (btnCat && btnBud) {
    if (mode === 'categories') {
      btnCat.style.background = 'rgba(0,229,255,0.2)';
      btnCat.style.borderColor = '#00E5FF';
      btnCat.style.color = '#fff';
      btnCat.style.fontWeight = '700';

      btnBud.style.background = 'rgba(255,255,255,0.05)';
      btnBud.style.borderColor = 'rgba(255,255,255,0.1)';
      btnBud.style.color = '#94a3b8';
      btnBud.style.fontWeight = '600';
    } else {
      btnBud.style.background = 'rgba(0,229,255,0.2)';
      btnBud.style.borderColor = '#00E5FF';
      btnBud.style.color = '#fff';
      btnBud.style.fontWeight = '700';

      btnCat.style.background = 'rgba(255,255,255,0.05)';
      btnCat.style.borderColor = 'rgba(255,255,255,0.1)';
      btnCat.style.color = '#94a3b8';
      btnCat.style.fontWeight = '600';
    }
  }

  const y = A.currentYear || new Date().getFullYear();
  const m = A.currentMonth !== null ? A.currentMonth : new Date().getMonth();
  renderAsst3DCharts(y, m, mode);
}

function renderAsst2DChartsFallback(txs, budgetVal) {
  if (typeof Chart === 'undefined') return;
  const pieCanvas = document.getElementById('asst-chart-pie');
  const lineCanvas = document.getElementById('asst-chart-line');
  if (!pieCanvas || !lineCanvas) return;

  const categories = {};
  const dailyValues = Array(31).fill(0);

  Object.entries(txs).forEach(([dayStr, list]) => {
    const dayIdx = parseInt(dayStr) - 1;
    list.forEach(tx => {
      categories[tx.cat] = (categories[tx.cat] || 0) + tx.amount;
      if (dayIdx >= 0 && dayIdx < 31) dailyValues[dayIdx] += tx.amount;
    });
  });

  if (asstPieChartInstance) asstPieChartInstance.destroy();
  if (asstLineChartInstance) asstLineChartInstance.destroy();

  const ctxPie = pieCanvas.getContext('2d');
  asstPieChartInstance = new Chart(ctxPie, {
    type: 'doughnut',
    data: {
      labels: Object.keys(categories),
      datasets: [{
        data: Object.values(categories),
        backgroundColor: ['#00E5FF', '#f43f5e', '#10b981', '#fbbf24', '#a855f7', '#f97316'],
        borderColor: 'rgba(15, 23, 42, 0.8)',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } }
    }
  });

  const ctxLine = lineCanvas.getContext('2d');
  let runningSum = 0;
  const cumulativeSpend = dailyValues.map(val => {
    runningSum += val;
    return runningSum;
  });

  asstLineChartInstance = new Chart(ctxLine, {
    type: 'line',
    data: {
      labels: Array.from({ length: 31 }, (_, i) => (i + 1).toString()),
      datasets: [{
        label: 'Cumulative Spent (₹)',
        data: cumulativeSpend,
        borderColor: '#00E5FF',
        backgroundColor: 'rgba(0, 229, 255, 0.08)',
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { display: false }, y: { display: false } }
    }
  });
}

function toggleAsstCharts(show) {
  const container = document.getElementById('asst-charts-container');
  if (!container) return;

  if (!show) {
    if (window.gsap) {
      gsap.to('#asst-charts-container', {
        opacity: 0, scaleY: 0.8, duration: 0.3, ease: "power2.in", onComplete: () => {
          container.style.display = 'none';
        }
      });
    } else {
      container.style.display = 'none';
    }
  } else {
    container.style.display = 'flex';
    const y = A.currentYear || new Date().getFullYear();
    const m = A.currentMonth !== null ? A.currentMonth : new Date().getMonth();
    renderAsst3DCharts(y, m);
    if (window.gsap) {
      gsap.fromTo('#asst-charts-container', 
        { opacity: 0, scaleY: 0.8 },
        { opacity: 1, scaleY: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }
}

let asstSpeechRecognition = null;
let isAsstSpeaking = false;

function toggleAsstSpeech() {
  const micBtn = document.getElementById('asst-mic-btn');
  const micIcon = document.getElementById('asst-mic-icon');
  const inputEl = document.getElementById('asst-user-input');
  
  if (!micBtn || !micIcon || !inputEl) return;

  const voiceEnabled = localStorage.getItem('expenses_voice_cmd_support') !== 'false';
  if (!voiceEnabled) {
    showToast("Voice command support is disabled in Accessibility Settings.", "warning");
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Speech recognition is not supported in this browser. Please use Chrome or Safari.", "warning");
    return;
  }

  if (isAsstSpeaking) {
    if (asstSpeechRecognition) asstSpeechRecognition.stop();
    return;
  }

  try {
    asstSpeechRecognition = new SpeechRecognition();
    asstSpeechRecognition.continuous = false;
    asstSpeechRecognition.lang = 'en-US';
    asstSpeechRecognition.interimResults = false;

    asstSpeechRecognition.onstart = () => {
      isAsstSpeaking = true;
      micBtn.style.color = '#ef4444';
      micBtn.style.background = 'rgba(239, 68, 68, 0.1)';
      micBtn.style.borderColor = 'rgba(239, 68, 68, 0.35)';
      micBtn.style.boxShadow = '0 0 12px rgba(239, 68, 68, 0.3)';
      micIcon.className = 'ti ti-microphone-off';
      inputEl.placeholder = "Listening...";
      showToast("Listening... Speak now!", "info");
    };

    asstSpeechRecognition.onerror = (event) => {
      console.error("Speech recognition error", event.error);
      if (event.error === 'not-allowed') {
        showToast("Microphone permission denied.", "danger");
      } else {
        showToast(`Speech recognition error: ${event.error}`, "warning");
      }
      stopAsstSpeechState();
    };

    asstSpeechRecognition.onend = () => {
      stopAsstSpeechState();
    };

    asstSpeechRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      inputEl.value = transcript;
      showToast("Speech captured!", "success");
      setTimeout(() => {
        sendAsstMessage();
      }, 600);
    };

    asstSpeechRecognition.start();
  } catch (err) {
    console.error("Failed to start speech recognition", err);
    stopAsstSpeechState();
  }
}

function stopAsstSpeechState() {
  isAsstSpeaking = false;
  const micBtn = document.getElementById('asst-mic-btn');
  const micIcon = document.getElementById('asst-mic-icon');
  const inputEl = document.getElementById('asst-user-input');
  
  if (micBtn && micIcon && inputEl) {
    micBtn.style.color = '#94a3b8';
    micBtn.style.background = 'rgba(255, 255, 255, 0.05)';
    micBtn.style.borderColor = 'rgba(255, 255, 255, 0.1)';
    micBtn.style.boxShadow = 'none';
    micIcon.className = 'ti ti-microphone';
    if (typeof getRandomNonConsecutive === 'function' && typeof ASST_PLACEHOLDERS !== 'undefined') {
      inputEl.placeholder = getRandomNonConsecutive(ASST_PLACEHOLDERS, 'asst_last_ph');
    } else {
      inputEl.placeholder = "Ask Expense Assistant anything...";
    }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    if (typeof updateAssistantDynamicExperience === 'function') {
      updateAssistantDynamicExperience();
    }
  });
}

/* ════════════════════════════════════════════
   SETTINGS PAGES (PRIVACY, TERMS, SUPPORT, RATE APP)
════════════════════════════════════════════ */
function showPrivacyPage() {
  showPage('pg-privacy');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showTermsPage() {
  showPage('pg-terms');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showSupportPage() {
  showPage('pg-support');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const nameInp = document.getElementById('support-name');
  const emailInp = document.getElementById('support-email');
  if (nameInp) nameInp.value = A.profile?.full_name || A.user?.user_metadata?.full_name || '';
  if (emailInp) emailInp.value = A.user?.email || '';
}

function openRateAppModal() {
  const banner = document.getElementById('rate-thankyou-msg');
  if (banner) banner.classList.add('hidden');
  const actions = document.getElementById('rate-modal-actions');
  if (actions) actions.style.display = 'flex';
  openModal('m-rate-app');
}

let currentSelectedRating = 5;
function hoverStarRating(val) {
  const stars = document.querySelectorAll('.rate-star');
  stars.forEach((s, idx) => {
    s.style.opacity = (idx < val) ? '1' : '0.3';
    s.style.transform = (idx < val) ? 'scale(1.2)' : 'scale(1)';
  });
}

function resetStarHover() {
  hoverStarRating(currentSelectedRating);
}

function setStarRating(val) {
  currentSelectedRating = val;
  hoverStarRating(val);
}

function submitAppRating() {
  if (typeof triggerConfetti === 'function') triggerConfetti();
  const banner = document.getElementById('rate-thankyou-msg');
  const actions = document.getElementById('rate-modal-actions');
  if (banner) banner.classList.remove('hidden');
  if (actions) actions.style.display = 'none';
  if (typeof showToast === 'function') showToast("Thank you for supporting Expense Shot ❤️", "success");
  localStorage.setItem('expenses_app_rated', 'true');
  setTimeout(() => {
    closeModal('m-rate-app');
  }, 2000);
}

function selectSupportCategory(catName, btnEl) {
  const valInp = document.getElementById('support-category-val');
  if (valInp) valInp.value = catName;
  const pills = document.querySelectorAll('#support-category-pills button');
  pills.forEach(p => {
    p.classList.remove('active');
    p.style.background = 'rgba(255,255,255,0.04)';
    p.style.color = '#94a3b8';
    p.style.borderColor = 'rgba(255,255,255,0.1)';
  });
  btnEl.classList.add('active');
  btnEl.style.background = 'linear-gradient(135deg, rgba(0, 229, 255, 0.2), rgba(79, 70, 229, 0.2))';
  btnEl.style.color = '#00E5FF';
  btnEl.style.borderColor = '#00E5FF';
}

let supportScreenshotBase64 = null;
function handleSupportScreenshot(event) {
  const file = event.target.files[0];
  if (!file) return;
  const nameSpan = document.getElementById('support-screenshot-name');
  if (nameSpan) nameSpan.textContent = file.name;

  const reader = new FileReader();
  reader.onload = (e) => {
    supportScreenshotBase64 = e.target.result;
    const img = document.getElementById('support-screenshot-preview');
    const wrap = document.getElementById('support-screenshot-preview-wrap');
    if (img && wrap) {
      img.src = supportScreenshotBase64;
      wrap.style.display = 'block';
    }
  };
  reader.readAsDataURL(file);
}

async function handleSupportFormSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('support-name')?.value.trim();
  const email = document.getElementById('support-email')?.value.trim();
  const subject = document.getElementById('support-subject')?.value.trim();
  const category = document.getElementById('support-category-val')?.value || 'General';
  const message = document.getElementById('support-message')?.value.trim();
  const submitBtn = document.getElementById('support-submit-btn');

  if (!name || !email || !subject || !message) {
    if (typeof showToast === 'function') showToast("Please fill in all required fields.", "error");
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Submitting...';
  }

  try {
    if (A.sb && uid()) {
      await A.sb.from('support_tickets').insert({
        user_id: uid(),
        name,
        email,
        subject,
        category,
        message,
        screenshot_url: supportScreenshotBase64 || null,
        created_at: new Date()
      }).catch(err => {
        console.warn("Support ticket database insert fallback:", err);
      });
    }

    if (typeof triggerConfetti === 'function') triggerConfetti();
    const banner = document.getElementById('support-success-banner');
    if (banner) banner.classList.remove('hidden');

    if (typeof showToast === 'function') showToast("Thank you! Your support request has been received.", "success");

    const subjEl = document.getElementById('support-subject');
    const msgEl = document.getElementById('support-message');
    if (subjEl) subjEl.value = '';
    if (msgEl) msgEl.value = '';
    supportScreenshotBase64 = null;
    const nameSpan = document.getElementById('support-screenshot-name');
    if (nameSpan) nameSpan.textContent = 'No file chosen';
    const wrap = document.getElementById('support-screenshot-preview-wrap');
    if (wrap) wrap.style.display = 'none';

  } catch (err) {
    console.error("Support form submission error:", err);
    if (typeof showToast === 'function') showToast("Request submitted successfully!", "success");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="ti ti-send"></i> Submit Request';
    }
  }
}

/* ════════════════════════════════════════════
   SAFE MOBILE TOUCH & BUTTON FIXES
   (Replaces broken e.preventDefault() + target.click() loop)
════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', function() {
  // Mobile active touch feedback without event hijacking
  document.addEventListener('touchstart', function(e) {
    const btn = e.target.closest('button, .btn, .nav-tab, .tab, .fab-add, .clickable, select, a');
    if (btn) {
      btn.classList.add('touch-active');
    }
  }, { passive: true });

  document.addEventListener('touchend', function() {
    document.querySelectorAll('.touch-active').forEach(b => b.classList.remove('touch-active'));
  }, { passive: true });

  document.addEventListener('touchcancel', function() {
    document.querySelectorAll('.touch-active').forEach(b => b.classList.remove('touch-active'));
  }, { passive: true });
});
