import { Router } from "express";
import { db, ordersTable, clientsTable, budgetEntriesTable, monthlyReportsTable } from "@workspace/db";
import { eq, and } from "@workspace/db";
import { format } from "date-fns";

const router = Router();

async function buildReport(year: number, month: number) {
  const monthName = format(new Date(year, month - 1, 1), "MMMM yyyy");

  const orders = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id));

  const monthOrders = orders.filter((r) => {
    const d = new Date(r.order.eventDate);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).map((r) => ({
    ...r.order,
    clientName: r.clientName ?? "",
    amount: Number(r.order.amount),
    depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
    balanceDue: Number(r.order.amount) - (r.order.depositPaid ? Number(r.order.depositPaid) : 0),
    duration: r.order.duration ? Number(r.order.duration) : undefined,
    createdAt: r.order.createdAt.toISOString(),
  }));

  const budgetEntries = await db.select().from(budgetEntriesTable);
  const monthBudget = budgetEntries.filter((e) => {
    const d = new Date(e.date);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).map((e) => ({ ...e, amount: Number(e.amount), createdAt: e.createdAt.toISOString() }));

  const incomeEntries = monthBudget.filter((e) => e.type === "income");
  const expenseEntries = monthBudget.filter((e) => e.type === "expense");
  const totalIncome = incomeEntries.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenseEntries.reduce((s, e) => s + e.amount, 0);
  const completedOrders = monthOrders.filter((o) => o.status === "completed" || o.status === "fully_completed").length;

  const newClients = await db.select().from(clientsTable);
  const newClientsCount = newClients.filter((c) => {
    const d = new Date(c.createdAt);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).length;

  const incomeByCategory: Record<string, number> = {};
  const expenseByCategory: Record<string, number> = {};
  for (const e of incomeEntries) incomeByCategory[e.category] = (incomeByCategory[e.category] || 0) + e.amount;
  for (const e of expenseEntries) expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount;

  return {
    year, month, monthName,
    generatedAt: new Date().toISOString(),
    summary: {
      totalIncome,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
      totalOrders: monthOrders.length,
      completedOrders,
      newClients: newClientsCount,
    },
    orders: monthOrders,
    budgetEntries: monthBudget,
    expenseByCategory: Object.entries(expenseByCategory).map(([category, amount]) => ({ category, amount })),
    incomeByCategory: Object.entries(incomeByCategory).map(([category, amount]) => ({ category, amount })),
  };
}

router.get("/monthly/:year/:month", async (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month);
  const report = await buildReport(year, month);
  res.json(report);
});

router.post("/monthly/:year/:month/generate", async (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month);
  const report = await buildReport(year, month);

  await db.insert(monthlyReportsTable).values({
    year,
    month,
    totalIncome: report.summary.totalIncome,
    totalExpenses: report.summary.totalExpenses,
    netProfit: report.summary.netProfit,
    totalOrders: report.summary.totalOrders,
    completedOrders: report.summary.completedOrders,
    reportData: report as any,
  }).onConflictDoUpdate({
    target: [monthlyReportsTable.year, monthlyReportsTable.month],
    set: {
      generatedAt: new Date(),
      totalIncome: report.summary.totalIncome,
      totalExpenses: report.summary.totalExpenses,
      netProfit: report.summary.netProfit,
      totalOrders: report.summary.totalOrders,
      completedOrders: report.summary.completedOrders,
      reportData: report as any,
    },
  });

  res.json(report);
});

router.get("/export/database", async (req, res) => {
  const [clients, ordersRaw, budgetRaw] = await Promise.all([
    db.select().from(clientsTable),
    db.select({ order: ordersTable, clientName: clientsTable.name })
      .from(ordersTable)
      .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id)),
    db.select().from(budgetEntriesTable),
  ]);

  res.json({
    exportedAt: new Date().toISOString(),
    clients: clients.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    orders: ordersRaw.map((r) => ({
      ...r.order,
      clientName: r.clientName ?? "",
      amount: Number(r.order.amount),
      depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
      createdAt: r.order.createdAt.toISOString(),
    })),
    budgetEntries: budgetRaw.map((e) => ({ ...e, amount: Number(e.amount), createdAt: e.createdAt.toISOString() })),
  });
});

export default router;
