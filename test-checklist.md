# ExpenseShot (Budget Detector) - Manual QA Test Checklist

---

## 1. Authentication & Session

- [ ] **Sign Up with New User Credentials**
  - **Step**: Click "Sign up free" on the landing page, enter a valid email address and password (>= 6 chars), and submit.
  - **Expected Result**: Account is created. If Supabase email confirmation is enabled, a prompt to check email appears; otherwise, the user is automatically logged in and redirected to the dashboard.

- [ ] **Sign Up Validation Errors**
  - **Step**: Attempt signup with an invalid email format (e.g. `user@test`) or a password under 6 characters.
  - **Expected Result**: Submission is blocked. An error message appears in red below the input field detailing the validation rule.

- [ ] **Log In with Valid Credentials**
  - **Step**: Click "Log in", enter registered user credentials, and submit.
  - **Expected Result**: User session is established, and the main dashboard view (`#pg-dash`) is displayed showing user metrics.

- [ ] **Log In with Invalid Credentials**
  - **Step**: Enter a registered email with an incorrect password.
  - **Expected Result**: Login fails. An error message ("Invalid login credentials") is displayed in red without page refresh or freezing.

- [ ] **Password Reset Request (Supabase / Local)**
  - **Step**: Click "Forgot password?" on the login page, enter a registered email, and click "Send reset email".
  - **Expected Result**: A success message ("Reset email sent") appears. In local fallback mode, a 6-digit code flow opens.

- [ ] **Session Persistence Across Refresh**
  - **Step**: Log into the application and refresh the browser page (F5 / Cmd+R).
  - **Expected Result**: User remains logged in on the dashboard view without being forced to re-authenticate.

- [ ] **Log Out Flow**
  - **Step**: Click the user profile / avatar menu and select "Log out".
  - **Expected Result**: Active Supabase session is terminated, local state is cleared, and user is redirected back to the landing page (`#pg-landing`).

---

## 2. Expense & Income Transactions

- [ ] **Add Valid UPI Expense Transaction**
  - **Step**: Click "+ Add Transaction", enter Amount (e.g. `₹450`), select Category (e.g. `Groceries`), enter Description ("Supermarket shopping"), select Date/Time, and save.
  - **Expected Result**: Transaction is saved to Supabase, appears instantly at the top of the transaction history list, and dashboard total spent updates.

- [ ] **Add Transaction with ₹0 Amount (Edge Case)**
  - **Step**: Attempt to add a transaction with Amount `0`.
  - **Expected Result**: Validation blocks entry with alert/toast ("Amount must be greater than 0").

- [ ] **Add Transaction with Negative Amount (Edge Case)**
  - **Step**: Attempt to add a transaction with Amount `-250`.
  - **Expected Result**: Validation blocks entry with error feedback ("Please enter a valid positive amount").

- [ ] **Add Transaction with Extremely Large Amount (Edge Case)**
  - **Step**: Enter Amount `999999999` and save.
  - **Expected Result**: Transaction saves cleanly. Currency formatting renders properly (e.g. `₹99,99,99,999`) without breaking card or table layouts.

- [ ] **Add Transaction with Long Description & Notes (XSS & Overflow Edge Case)**
  - **Step**: Enter Description `<script>alert('xss')</script> Shopping for dinner with groceries & vegetables`.
  - **Expected Result**: Description is safely escaped and displayed as plain text without executing code or overflowing cell containers.

- [ ] **Edit Existing Transaction**
  - **Step**: Click the "Edit" button on a transaction row, update amount from `₹450` to `₹550`, and save.
  - **Expected Result**: Updated transaction values persist in Supabase and update total dashboard metrics immediately.

- [ ] **Delete Transaction**
  - **Step**: Click the "Delete" trash icon on a transaction row and confirm deletion.
  - **Expected Result**: Transaction row is removed from list, deleted from Supabase, and total spent metric updates accordingly.

- [ ] **Empty State Verification**
  - **Step**: View transactions list when zero transactions exist for the selected month.
  - **Expected Result**: Empty state illustration / text ("No transactions found for this period") renders cleanly without console errors or broken chart components.

---

## 3. Budget Settings & Alert Tiers

- [ ] **Configure Monthly Category Budget**
  - **Step**: Navigate to Budget section, set Monthly Budget for "Groceries" to `₹5,000`, and click Save.
  - **Expected Result**: Budget is saved to Supabase, progress bar renders showing current spending vs limit (e.g. `₹1,200 / ₹5,000`), and percentage updates.

- [ ] **Budget Tier: Safe / Normal (< 80%)**
  - **Step**: Log total spending of `₹3,500` against a `₹5,000` budget (70%).
  - **Expected Result**: Progress bar displays green theme; alert status shows "On Track" or green badge.

- [ ] **Budget Tier: Warning (80% to 99%)**
  - **Step**: Add transactions totaling `₹4,200` against a `₹5,000` budget (84%).
  - **Expected Result**: Progress bar updates to warning color (orange/yellow); dashboard banner displays warning tier alert.

- [ ] **Budget Tier: Exactly at Limit (100% Boundary)**
  - **Step**: Add transactions bringing total spent to exactly `₹5,000` against a `₹5,000` budget.
  - **Expected Result**: Progress bar reaches 100%; alert status switches to "Limit Reached" / critical red tier.

- [ ] **Budget Tier: Over Budget (> 100%)**
  - **Step**: Add an additional transaction of `₹500` bringing total spent to `₹5,500` (110%).
  - **Expected Result**: Progress bar turns critical red (100% full or overflow indicator); budget alert status displays "Exceeded by ₹500".

---

## 4. Analytics & Chart Visualizations

- [ ] **Dashboard Chart Render**
  - **Step**: Open Dashboard with logged transactions.
  - **Expected Result**: Chart.js monthly trend line chart and category pie chart render without console warnings or canvas reuse errors.

- [ ] **Month Switching & Dynamic Re-render**
  - **Step**: Switch active month filter using calendar dropdown / jump buttons (e.g. from July to June).
  - **Expected Result**: Previous Chart.js instances are destroyed cleanly, new month data is fetched, and charts update smoothly without error `Canvas is already in use`.

- [ ] **Zero Data Chart Render (Empty Month)**
  - **Step**: Navigate to a month with zero transactions.
  - **Expected Result**: Charts handle zero values gracefully (showing zero line or empty placeholder) without throwing `NaN` calculation errors.

---

## 5. CSV Data Export

- [ ] **Export Transactions to CSV with Valid Data**
  - **Step**: Click "Export CSV" button with active transactions logged.
  - **Expected Result**: Browser downloads a `.csv` file containing header columns (`Date, Category, Description, Amount`) and matching transaction records.

- [ ] **CSV Export with Special Characters (Commas & Quotes)**
  - **Step**: Log a transaction with description `Supermarket, "Organic Produce" & Snacks`, then export CSV.
  - **Expected Result**: Description field is properly double-quoted in CSV format (`"Supermarket, ""Organic Produce"" & Snacks"`); opening the file in Excel loads all data in correct columns without row shifting.

- [ ] **CSV Export with 0 Transactions**
  - **Step**: Click "Export CSV" when zero transactions are logged for the period.
  - **Expected Result**: Export produces CSV header file or displays a toast ("No transactions available to export") without freezing app thread.

---

## 6. Email Notifications (Resend Integration)

- [ ] **Automatic Email Alert Trigger on Budget Exceeded**
  - **Step**: Log a transaction pushing category spending past 100% budget limit.
  - **Expected Result**: Supabase Edge Function `send-budget-alert` is invoked via HTTP trigger, and a alert email is delivered via Resend to user's registered email address.

- [ ] **Email Audit Log Insert**
  - **Step**: Trigger a budget alert email and inspect Supabase database logs.
  - **Expected Result**: Record is created in `alert_logs` table matching user ID, period, and tier payload.

---

## 7. Mobile-Specific & Responsive Layouts

- [ ] **iPhone SE (375px) Screen Layout Integrity**
  - **Step**: Open developer tools, emulate iPhone SE (375px x 667px), and navigate all pages (Landing, Dashboard, Budget, Analytics, Modals).
  - **Expected Result**: Content wraps cleanly; no horizontal page scroll bar appears; cards, inputs, and action buttons fit within 375px viewport.

- [ ] **Touch Target Sizing (WCAG 44x44px Rule)**
  - **Step**: Inspect touch targets for modal close icons (`.modal-close-light`), step dots, and action buttons on mobile viewport.
  - **Expected Result**: Interactive elements maintain a minimum tappable area of 44x44px, allowing easy mobile finger taps.

- [ ] **Mobile Touch Input Controls (No Hover Dependence)**
  - **Step**: Perform edit, delete, and view actions on transaction items on a mobile touch emulator.
  - **Expected Result**: All action buttons are visible and accessible directly without requiring mouse hover states.

- [ ] **Mobile Pinch-to-Zoom Accessibility**
  - **Step**: Attempt pinch-to-zoom gesture on mobile viewport.
  - **Expected Result**: Browser allows user to zoom into page text (viewport meta tag permits user scaling).

- [ ] **Mobile Safari / Private Browsing Storage Fallback**
  - **Step**: Open app in Safari Private Browsing mode with third-party cookies disabled.
  - **Expected Result**: App initializes smoothly without crashing on `DOMException: SecurityError` when reading storage.
