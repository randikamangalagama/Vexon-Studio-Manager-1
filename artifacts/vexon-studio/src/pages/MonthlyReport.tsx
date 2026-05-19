import { useState, useEffect } from "react";
import { useGetMonthlyReport, getGetMonthlyReportQueryKey, useGenerateMonthlyReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, getDaysInMonth } from "date-fns";
import { Download, FileBarChart, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function printReport(report: any, year: number) {
  const html = `
    <html><head><title>Vexon Studios — ${report.monthName} ${year} Report</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #111; background: white; }
      .page { max-width: 900px; margin: 0 auto; padding: 60px; }
      .header { border-bottom: 3px solid #111; padding-bottom: 24px; margin-bottom: 30px; }
      h1 { font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: -1px; }
      .subtitle { color: #666; margin-top: 6px; font-size: 14px; }
      .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 30px; }
      .kpi { border: 1px solid #eee; border-radius: 8px; padding: 16px 20px; }
      .kpi .label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; margin-bottom: 6px; }
      .kpi .value { font-size: 24px; font-weight: 700; }
      .kpi.income .value { color: #15803d; }
      .kpi.expense .value { color: #b91c1c; }
      .kpi.profit .value { color: #d97706; }
      h2 { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #666; margin-bottom: 12px; margin-top: 28px; border-bottom: 1px solid #eee; padding-bottom: 6px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { text-align: left; padding: 10px 12px; background: #f5f5f5; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #666; }
      td { padding: 10px 12px; border-bottom: 1px solid #f0f0f0; }
      .income { color: #15803d; }
      .expense { color: #b91c1c; }
      .footer { margin-top: 50px; border-top: 1px solid #eee; padding-top: 16px; font-size: 11px; color: #999; }
    </style></head><body><div class="page">
    <div class="header">
      <h1>Vexon Studios</h1>
      <div class="subtitle">Monthly Performance Report — ${report.monthName}</div>
      <div class="subtitle" style="margin-top:4px">Generated: ${format(new Date(), "MMMM d, yyyy")}</div>
    </div>
    <div class="kpis">
      <div class="kpi income"><div class="label">Total Income</div><div class="value">Rs. ${report.summary.totalIncome.toLocaleString()}</div></div>
      <div class="kpi expense"><div class="label">Total Expenses</div><div class="value">Rs. ${report.summary.totalExpenses.toLocaleString()}</div></div>
      <div class="kpi profit"><div class="label">Net Profit</div><div class="value">Rs. ${report.summary.netProfit.toLocaleString()}</div></div>
      <div class="kpi"><div class="label">Total Orders</div><div class="value">${report.summary.totalOrders}</div></div>
      <div class="kpi"><div class="label">Completed</div><div class="value">${report.summary.completedOrders}</div></div>
      <div class="kpi"><div class="label">New Clients</div><div class="value">${report.summary.newClients}</div></div>
    </div>
    <h2>Orders This Month</h2>
    <table>
      <tr><th>Code</th><th>Client</th><th>Service</th><th>Event Date</th><th>Status</th><th style="text-align:right">Amount</th></tr>
      ${report.orders.map((o: any) => `
        <tr>
          <td style="font-family:monospace">${o.orderCode}</td>
          <td>${o.clientName}</td>
          <td>${o.subType || o.serviceType}</td>
          <td>${format(new Date(o.eventDate), 'MMM d, yyyy')}</td>
          <td>${o.status.replace('_',' ')}</td>
          <td style="text-align:right;font-weight:600">Rs. ${o.amount.toLocaleString()}</td>
        </tr>
      `).join('')}
    </table>
    <h2>Transactions</h2>
    <table>
      <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Mode</th><th style="text-align:right">Amount</th></tr>
      ${report.budgetEntries.map((e: any) => `
        <tr>
          <td>${format(new Date(e.date), 'MMM d')}</td>
          <td class="${e.type}">${e.type.toUpperCase()}</td>
          <td>${e.category}</td>
          <td>${e.description}</td>
          <td>${e.paymentMode?.replace('_',' ')}</td>
          <td style="text-align:right;font-weight:600" class="${e.type}">${e.type === 'income' ? '+' : '-'}Rs. ${e.amount.toLocaleString()}</td>
        </tr>
      `).join('')}
    </table>
    <div class="footer">Vexon Studios Management System — Confidential</div>
    </div><script>window.print();</script></body></html>
  `;
  const w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}

export default function MonthlyReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const { toast } = useToast();
  const isLastDay = now.getDate() === getDaysInMonth(now);

  const { data: report, refetch, isLoading } = useGetMonthlyReport(
    year, month,
    { query: { queryKey: getGetMonthlyReportQueryKey(year, month) } }
  );
  const generate = useGenerateMonthlyReport();

  const handleGenerate = () => {
    generate.mutate({ year, month }, {
      onSuccess: () => { toast({ title: "Report generated" }); refetch(); },
      onError: () => toast({ title: "Failed to generate", variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold">Monthly Report</h1>
          <p className="text-muted-foreground mt-1">Performance summary for any month.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => <SelectItem key={i} value={(i + 1).toString()}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026].map((y) => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleGenerate} disabled={generate.isPending}>
            <RefreshCw className={`w-4 h-4 mr-2 ${generate.isPending ? "animate-spin" : ""}`} />
            Generate
          </Button>
          {report && (
            <Button onClick={() => printReport(report, year)}>
              <Download className="w-4 h-4 mr-2" />Download PDF
            </Button>
          )}
        </div>
      </div>

      {isLastDay && (
        <div className="bg-primary/10 border border-primary/30 rounded-xl p-4 flex items-center gap-3">
          <FileBarChart className="w-5 h-5 text-primary" />
          <div>
            <div className="font-semibold text-primary">End of Month</div>
            <div className="text-sm text-muted-foreground">Today is the last day of the month. Generate and download your monthly report.</div>
          </div>
          <Button size="sm" className="ml-auto" onClick={handleGenerate}>Generate Now</Button>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground animate-pulse">Loading report...</div>
      ) : !report ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileBarChart className="w-12 h-12 mx-auto mb-4 opacity-20" />
          <p>No report data yet. Click "Generate" to build the report for {MONTHS[month - 1]} {year}.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Card className="border-emerald-500/20"><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Income</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-emerald-500">Rs. {report.summary.totalIncome.toLocaleString()}</div></CardContent>
            </Card>
            <Card className="border-red-400/20"><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Expenses</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-red-400">Rs. {report.summary.totalExpenses.toLocaleString()}</div></CardContent>
            </Card>
            <Card className="border-primary/30"><CardHeader className="pb-2"><CardTitle className="text-sm text-primary">Net Profit</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-primary">Rs. {report.summary.netProfit.toLocaleString()}</div></CardContent>
            </Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Orders</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{report.summary.totalOrders}</div></CardContent>
            </Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Completed</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold text-emerald-500">{report.summary.completedOrders}</div></CardContent>
            </Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">New Clients</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{report.summary.newClients}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Orders This Month</CardTitle></CardHeader>
            <CardContent>
              {report.orders.length === 0 ? <div className="text-muted-foreground text-sm py-4">No orders this period.</div> : (
                <div className="divide-y">
                  {report.orders.map((o: any) => (
                    <div key={o.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium">{o.clientName}</div>
                        <div className="text-xs text-muted-foreground">{o.orderCode} · {o.subType} · {format(new Date(o.eventDate), "MMM d")}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">Rs. {o.amount.toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">{o.status.replace("_", " ")}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Transactions</CardTitle></CardHeader>
            <CardContent>
              {report.budgetEntries.length === 0 ? <div className="text-muted-foreground text-sm py-4">No transactions this period.</div> : (
                <div className="divide-y">
                  {report.budgetEntries.map((e: any, i: number) => (
                    <div key={i} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium text-sm">{e.description}</div>
                        <div className="text-xs text-muted-foreground">{e.category} · {format(new Date(e.date), "MMM d")} · {e.paymentMode?.replace("_", " ")}</div>
                      </div>
                      <div className={`font-bold ${e.type === "income" ? "text-emerald-500" : "text-red-400"}`}>
                        {e.type === "income" ? "+" : "-"}Rs. {e.amount.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
