import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const payload = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY") || "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Content-Type": "application/json",
    };

    // 1. Direct Client Invocation (Real-time Budget Alert from app.js)
    if (payload.to && payload.alertType && payload.message) {
      const { to, name, alertType, tierPrefix, message, month, year, periodLabel, spent, limit, over, pctOver } = payload;
      const subject = `${(alertType || 'ALERT').toUpperCase()} Alert — ExpenseShot (${month} ${year})`;
      const icon = alertType === 'red' ? '🚨' : alertType === 'yellow' ? '🟡' : '⚠️';
      const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a;">${icon} ${tierPrefix || alertType}</h2>
          <p>Hi ${name || 'User'},</p>
          <p style="font-size: 16px; font-weight: 600; color: #334155;">${message}</p>
          <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Period:</strong> ${periodLabel || ''}</p>
            <p style="margin: 4px 0;"><strong>Amount Spent:</strong> ₹${spent ? Math.round(spent).toLocaleString() : 0}</p>
            <p style="margin: 4px 0;"><strong>Period Limit:</strong> ₹${limit ? Math.round(limit).toLocaleString() : 0}</p>
            <p style="margin: 4px 0; color: #ef4444;"><strong>Overspend:</strong> ₹${over ? Math.round(over).toLocaleString() : 0} (${pctOver}% over limit)</p>
          </div>
          <p style="font-size: 13px; color: #64748b;">ExpenseShot Budget Detector</p>
        </div>
      `;

      if (resendApiKey) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "ExpenseShot <onboarding@resend.dev>", to, subject, html })
        });
        const resData = await res.json();
        return new Response(JSON.stringify({ ok: res.ok, resData }), { headers: corsHeaders });
      }

      console.log("[SIMULATED EMAIL SENT]:", { to, subject, message });
      return new Response(JSON.stringify({ ok: true, simulated: true }), { headers: corsHeaders });
    }

    // 2. Direct Client Monthly Report Request
    if (payload.action === 'send-monthly-report' && payload.to) {
      const { to, name, month, year, budget, spent, csvContent } = payload;
      const subject = `Monthly Report of your Budget — ${month} ${year}`;
      const remaining = Number(budget) - Number(spent);
      const isOver = remaining < 0;
      const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a;">📊 Monthly Budget Report</h2>
          <p>Dear ${name || 'User'},</p>
          <p>Here is your spending report for <strong>${month} ${year}</strong>:</p>
          <ul>
            <li><strong>Budget:</strong> ₹${Math.round(budget || 0).toLocaleString()}</li>
            <li><strong>Total Spent:</strong> ₹${Math.round(spent || 0).toLocaleString()}</li>
            ${isOver 
              ? `<li style="color:#ef4444"><strong>Overspent Amount:</strong> ₹${Math.round(Math.abs(remaining)).toLocaleString()}</li>` 
              : `<li style="color:#10b981"><strong>Remaining Savings:</strong> ₹${Math.round(remaining).toLocaleString()}</li>`}
          </ul>
          <p style="font-size: 13px; color: #64748b;">Attached is your detailed transaction log (.csv).</p>
        </div>
      `;

      if (resendApiKey) {
        const attachments = csvContent ? [{ content: csvContent, filename: `${month.toLowerCase()}_${year}_budget_report.csv` }] : [];
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "ExpenseShot <onboarding@resend.dev>", to, subject, html, attachments })
        });
        const resData = await res.json();
        return new Response(JSON.stringify({ ok: res.ok, resData }), { headers: corsHeaders });
      }

      return new Response(JSON.stringify({ ok: true, simulated: true }), { headers: corsHeaders });
    }

    // 3. Automated Cron Job (1st day of month)
    if (payload.action === 'send-automated-monthly-reports') {
      const { data: { users }, error: authErr } = await supabase.auth.admin.listUsers();
      if (authErr || !users) return new Response(JSON.stringify({ error: "Failed to fetch users" }), { status: 500, headers: corsHeaders });

      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const now = new Date();
      let prevMonth = now.getMonth() - 1;
      let prevYear = now.getFullYear();
      if (prevMonth < 0) { prevMonth = 11; prevYear -= 1; }
      const prevMonthName = monthNames[prevMonth];
      const results = [];

      for (const user of users) {
        const user_id = user.id;
        const toEmail = user.email;
        if (!toEmail) continue;

        const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user_id).single();
        const fullName = profile?.full_name || toEmail;

        const { data: budgetData } = await supabase.from("budgets").select("amount").eq("user_id", user_id).eq("year", prevYear).eq("month", prevMonth).single();
        const budgetVal = budgetData ? Number(budgetData.amount) : 0;

        const { data: txs } = await supabase.from("transactions").select("day,category,amount,description").eq("user_id", user_id).eq("year", prevYear).eq("month", prevMonth);
        
        let totalSpent = 0;
        let csv = 'Day,Category,Amount,Description\n';
        (txs || []).forEach(t => {
          const amt = Number(t.amount || 0);
          totalSpent += amt;
          const desc = (t.description || '').replace(/"/g, '""');
          csv += `${t.day},"${t.category}",${amt},"${desc}"\n`;
        });

        const remaining = budgetVal - totalSpent;
        const isOverspent = remaining < 0;
        const csvBase64 = btoa(unescape(encodeURIComponent(csv)));
        const subject = `Monthly Report of your Budget — ${prevMonthName} ${prevYear}`;
        const html = `
          <h2>Monthly Report of your Budget</h2>
          <p>Dear ${fullName},</p>
          <p>Here is your budget report for <strong>${prevMonthName} ${prevYear}</strong>:</p>
          <ul>
            <li><strong>Budget:</strong> ₹${Math.round(budgetVal).toLocaleString()}</li>
            <li><strong>Spent:</strong> ₹${Math.round(totalSpent).toLocaleString()}</li>
            ${isOverspent 
              ? `<li style="color:#ef4444"><strong>Overspent Amount:</strong> ₹${Math.round(Math.abs(remaining)).toLocaleString()}</li>` 
              : `<li style="color:#10b981"><strong>Remaining Savings:</strong> ₹${Math.round(remaining).toLocaleString()}</li>`}
          </ul>
        `;

        if (resendApiKey) {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: "ExpenseShot <onboarding@resend.dev>",
              to: toEmail, subject, html,
              attachments: [{ content: csvBase64, filename: `${prevMonthName.toLowerCase()}_${prevYear}_budget_report.csv` }]
            })
          });
          results.push({ email: toEmail, sent: res.ok });
        }
      }
      return new Response(JSON.stringify({ ok: true, results }), { headers: corsHeaders });
    }

    // 4. Database Webhook (Real-time Transaction Insert/Update)
    if (payload.record && payload.table === 'transactions') {
      const { user_id, year, month, day } = payload.record;
      const { data: userAuth } = await supabase.auth.admin.getUserById(user_id);
      if (!userAuth || !userAuth.user) return new Response("User not found", { status: 404, headers: corsHeaders });
      const toEmail = userAuth.user.email;

      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user_id).single();
      const fullName = profile?.full_name || toEmail;

      const { data: budgetData } = await supabase.from("budgets").select("amount").eq("user_id", user_id).eq("year", year).eq("month", month).single();
      if (!budgetData) return new Response(JSON.stringify({ ok: true, msg: "No budget set" }), { headers: corsHeaders });
      const budgetAmount = Number(budgetData.amount);

      const { data: txs } = await supabase.from("transactions").select("day,amount").eq("user_id", user_id).eq("year", year).eq("month", month);

      const period = day <= 10 ? 1 : day <= 20 ? 2 : 3;
      const monthDays = new Date(year, month + 1, 0).getDate();
      const periodLabel = period === 1 ? 'Day 1–10' : period === 2 ? 'Day 11–20' : `Day 21–${monthDays}`;
      const limit = Math.floor(budgetAmount / 3);
      const periodLimit = period === 3 ? (budgetAmount - limit * 2) : limit;

      let spent = 0;
      (txs || []).forEach(tx => {
        const p = tx.day <= 10 ? 1 : tx.day <= 20 ? 2 : 3;
        if (p === period) spent += Number(tx.amount);
      });

      const over = spent - periodLimit;
      const pctOver = periodLimit > 0 ? (over / periodLimit) * 100 : 0;
      let alertType = 'green';
      if (pctOver > 37.5) alertType = 'red';
      else if (pctOver > 15) alertType = 'yellow';
      else if (pctOver > 12.5) alertType = 'orange';

      if (alertType === 'green') return new Response(JSON.stringify({ ok: true }), { headers: corsHeaders });

      const tierRank: Record<string, number> = { orange: 1, yellow: 2, red: 3 };
      const { data: lastLogs } = await supabase.from("alert_logs").select("alert_type").eq("user_id", user_id).eq("year", year).eq("month", month).eq("period", period).order("created_at", { ascending: false }).limit(1);
      const lastTier = lastLogs?.[0]?.alert_type;
      const lastRank = lastTier ? tierRank[lastTier] : 0;
      const curRank = tierRank[alertType];

      if (curRank <= lastRank) return new Response(JSON.stringify({ ok: true, msg: "Already sent" }), { headers: corsHeaders });

      const tierPrefix = alertType === 'orange' ? '⚠️ Orange Alert' : alertType === 'yellow' ? '🟡 Yellow Alert' : '🚨 Red Alert';
      const alertMsg = `${tierPrefix}! You've spent ${pctOver.toFixed(1)}% over your ${periodLabel} limit (₹${Math.round(over).toLocaleString()} extra).`;

      await supabase.from("alert_logs").insert({ user_id, year, month, period, alert_type: alertType, message: alertMsg, email_sent_to: toEmail });

      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const subject = `${alertType.toUpperCase()} Alert — ExpenseShot (${monthNames[month]} ${year})`;
      const html = `<h2>${alertType === 'red' ? '🚨' : alertType === 'yellow' ? '🟡' : '⚠️'} ${alertMsg}</h2><p>Spent: ₹${Math.round(spent)} / Limit: ₹${Math.round(periodLimit)}</p>`;

      if (resendApiKey) {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "ExpenseShot <onboarding@resend.dev>", to: toEmail, subject, html })
        });
      }

      return new Response(JSON.stringify({ ok: true }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ ok: true, message: "No action taken" }), { headers: corsHeaders });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
