import { Router } from "express";
import { db, budgetEntriesTable, ordersTable } from "@workspace/db";
import { eq } from "@workspace/db";

const router = Router();

function mapEntry(e: typeof budgetEntriesTable.$inferSelect, orderCode?: string) {
  return { ...e, amount: Number(e.amount), orderCode: orderCode ?? undefined, createdAt: e.createdAt.toISOString() };
}

function filterEntries(entries: typeof budgetEntriesTable.$inferSelect[], q: any) {
  let f = entries;
  if (q.month) f = f.filter((e) => new Date(e.date).getMonth() + 1 === Number(q.month));
  if (q.year) f = f.filter((e) => new Date(e.date).getFullYear() === Number(q.year));
  if (q.type) f = f.filter((e) => e.type === q.type);
  if (q.paymentMode) f = f.filter((e) => e.paymentMode === q.paymentMode);
  if (q.pocketName) f = f.filter((e) => e.pocketName === q.pocketName);
  if (q.search) {
    const s = String(q.search).toLowerCase();
    f = f.filter((e) => e.description.toLowerCase().includes(s) || e.category.toLowerCase().includes(s) || (e.reference && e.reference.toLowerCase().includes(s)));
  }
  return f;
}

router.get("/summary", async (req, res) => {
  const entries = await db.select().from(budgetEntriesTable);
  const filtered = filterEntries(entries, req.query);
  const income = filtered.filter((e) => e.type === "income");
  const expense = filtered.filter((e) => e.type === "expense");
  const totalIncome = income.reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = expense.reduce((s, e) => s + Number(e.amount), 0);
  const ibc: Record<string, number> = {};
  const ebc: Record<string, number> = {};
  for (const e of income) ibc[e.category] = (ibc[e.category] || 0) + Number(e.amount);
  for (const e of expense) ebc[e.category] = (ebc[e.category] || 0) + Number(e.amount);
  res.json({
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses,
    cashIncome: income.filter((e) => e.paymentMode === "cash").reduce((s, e) => s + Number(e.amount), 0),
    bankTransferIncome: income.filter((e) => e.paymentMode === "bank_transfer").reduce((s, e) => s + Number(e.amount), 0),
    cashExpenses: expense.filter((e) => e.paymentMode === "cash").reduce((s, e) => s + Number(e.amount), 0),
    bankTransferExpenses: expense.filter((e) => e.paymentMode === "bank_transfer").reduce((s, e) => s + Number(e.amount), 0),
    incomeByCategory: Object.entries(ibc).map(([category, amount]) => ({ category, amount })),
    expenseByCategory: Object.entries(ebc).map(([category, amount]) => ({ category, amount })),
  });
});

router.get("/pockets", async (req, res) => {
  const { month, year } = req.query;
  const allEntries = await db.select().from(budgetEntriesTable);
  let filtered = allEntries;
  if (month) filtered = filtered.filter((e) => new Date(e.date).getMonth() + 1 === Number(month));
  if (year) filtered = filtered.filter((e) => new Date(e.date).getFullYear() === Number(year));

  const totalIncome = filtered.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = filtered.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);
  const netProfit = totalIncome - totalExpenses;
  const profitShare = netProfit / 2;

  const pockets = ["Dilshan", "Tharusha"].map((name) => {
    const pocketEntries = filtered.filter((e) => e.pocketName === name);
    const received = pocketEntries.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
    return {
      name,
      totalReceived: received,
      profitShare,
      pendingReceivable: Math.max(0, profitShare - received),
      entries: pocketEntries.map((e) => mapEntry(e)),
    };
  });
  res.json(pockets);
});

router.get("/", async (req, res) => {
  const entries = await db.select().from(budgetEntriesTable).orderBy(budgetEntriesTable.date);
  const filtered = filterEntries(entries, req.query);
  const mapped = await Promise.all(filtered.map(async (e) => {
    let orderCode: string | undefined;
    if (e.orderId) {
      const [o] = await db.select({ orderCode: ordersTable.orderCode }).from(ordersTable).where(eq(ordersTable.id, e.orderId));
      orderCode = o?.orderCode;
    }
    return mapEntry(e, orderCode);
  }));
  res.json(mapped);
});

router.post("/", async (req, res) => {
  const b = req.body;
  const [entry] = await db.insert(budgetEntriesTable).values({
    type: b.type, category: b.category, description: b.description,
    amount: Number(b.amount) || 0, date: b.date, paymentMode: b.paymentMode,
    reference: b.reference, orderId: b.orderId, pocketName: b.pocketName || null,
  }).returning();
  res.status(201).json(mapEntry(entry));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const b = req.body;
  const [entry] = await db.update(budgetEntriesTable).set({
    type: b.type, category: b.category, description: b.description,
    amount: Number(b.amount) || 0, date: b.date, paymentMode: b.paymentMode,
    reference: b.reference, orderId: b.orderId, pocketName: b.pocketName || null,
  }).where(eq(budgetEntriesTable.id, id)).returning();
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapEntry(entry));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(budgetEntriesTable).where(eq(budgetEntriesTable.id, id));
  res.json({ success: true });
});

export default router;
