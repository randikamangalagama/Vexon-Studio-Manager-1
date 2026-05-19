import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Plus, Wrench, AlertTriangle, Search, Edit, Trash2, Package, ShoppingCart, Clock } from "lucide-react";
import { format, parseISO, isBefore, addDays } from "date-fns";

type Equipment = {
  id: number; name: string; brand: string | null; model: string | null;
  category: string; serialNumber: string | null; purchaseDate: string | null;
  purchasePrice: number | null; status: string; condition: string | null;
  nextMaintenance: string | null; notes: string | null; isOwned: boolean;
  createdAt: string;
};

const CATEGORIES = ["camera_body", "lens", "lighting", "audio", "drone", "stabilizer", "memory_storage", "computer", "accessories", "other"];
const CATEGORY_LABELS: Record<string, string> = {
  camera_body: "Camera Body", lens: "Lens", lighting: "Lighting", audio: "Audio",
  drone: "Drone", stabilizer: "Stabilizer / Gimbal", memory_storage: "Memory & Storage",
  computer: "Computer / Editing", accessories: "Accessories", other: "Other",
};
const STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  in_use: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  maintenance: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  needs_repair: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  retired: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
};
const STATUS_LABELS: Record<string, string> = {
  available: "Available", in_use: "In Use", maintenance: "Maintenance",
  needs_repair: "Needs Repair", retired: "Retired",
};
const CONDITION_COLORS: Record<string, string> = {
  excellent: "text-emerald-400", good: "text-primary", fair: "text-yellow-400", poor: "text-red-400",
};

const EMPTY_FORM = {
  name: "", brand: "", model: "", category: "camera_body", serialNumber: "",
  purchaseDate: "", purchasePrice: "", status: "available", condition: "excellent",
  nextMaintenance: "", notes: "", isOwned: true,
};

export default function Equipment() {
  const { toast } = useToast();
  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/equipment");
      setItems(await res.json());
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  function openAdd(owned: boolean) {
    setEditing(null);
    setForm({ ...EMPTY_FORM, isOwned: owned, status: owned ? "available" : "available" });
    setDialogOpen(true);
  }

  function openEdit(item: Equipment) {
    setEditing(item);
    setForm({
      name: item.name, brand: item.brand || "", model: item.model || "",
      category: item.category, serialNumber: item.serialNumber || "",
      purchaseDate: item.purchaseDate || "", purchasePrice: item.purchasePrice != null ? String(item.purchasePrice) : "",
      status: item.status, condition: item.condition || "excellent",
      nextMaintenance: item.nextMaintenance || "", notes: item.notes || "", isOwned: item.isOwned,
    });
    setDialogOpen(true);
  }

  async function save() {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const body = {
        ...form,
        purchasePrice: form.purchasePrice ? Number(form.purchasePrice) : null,
        serialNumber: form.serialNumber || null, brand: form.brand || null, model: form.model || null,
        purchaseDate: form.purchaseDate || null, nextMaintenance: form.nextMaintenance || null,
        notes: form.notes || null,
      };
      if (editing) {
        await fetch(`/api/equipment/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        toast({ title: "Equipment updated" });
      } else {
        await fetch("/api/equipment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        toast({ title: "Equipment added" });
      }
      setDialogOpen(false);
      load();
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function remove(id: number) {
    if (!confirm("Delete this equipment item?")) return;
    await fetch(`/api/equipment/${id}`, { method: "DELETE" });
    toast({ title: "Deleted" });
    load();
  }

  function filtered(owned: boolean) {
    return items.filter((i) => {
      if (i.isOwned !== owned) return false;
      if (search && !i.name.toLowerCase().includes(search.toLowerCase()) && !i.brand?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterCat !== "all" && i.category !== filterCat) return false;
      if (filterStatus !== "all" && i.status !== filterStatus) return false;
      return true;
    });
  }

  function isMaintenanceSoon(date: string | null) {
    if (!date) return false;
    const d = parseISO(date);
    return isBefore(d, addDays(new Date(), 14));
  }

  const owned = filtered(true);
  const wishlist = filtered(false);
  const maintenanceDue = items.filter((i) => i.isOwned && isMaintenanceSoon(i.nextMaintenance));

  const totalValue = items.filter((i) => i.isOwned && i.purchasePrice).reduce((s, i) => s + (i.purchasePrice || 0), 0);
  const needsAttention = items.filter((i) => i.isOwned && (i.status === "needs_repair" || i.status === "maintenance")).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Equipment Manager</h1>
          <p className="text-muted-foreground mt-1">Track your gear inventory, maintenance schedules, and wishlist.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Total Items</div>
          <div className="text-2xl font-bold mt-1">{items.filter((i) => i.isOwned).length}</div>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Portfolio Value</div>
          <div className="text-2xl font-bold mt-1 text-primary">Rs. {totalValue.toLocaleString()}</div>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Maintenance Due</div>
          <div className={`text-2xl font-bold mt-1 ${maintenanceDue.length > 0 ? "text-yellow-400" : ""}`}>{maintenanceDue.length}</div>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Needs Attention</div>
          <div className={`text-2xl font-bold mt-1 ${needsAttention > 0 ? "text-orange-400" : ""}`}>{needsAttention}</div>
        </CardContent></Card>
      </div>

      {/* Maintenance Alerts */}
      {maintenanceDue.length > 0 && (
        <Card className="border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-yellow-400 font-medium mb-2">
              <AlertTriangle className="w-4 h-4" />Maintenance Due Soon
            </div>
            <div className="flex flex-wrap gap-2">
              {maintenanceDue.map((i) => (
                <span key={i.id} className="text-xs bg-yellow-500/10 text-yellow-300 border border-yellow-500/20 px-3 py-1 rounded-full">
                  {i.name} — {i.nextMaintenance ? format(parseISO(i.nextMaintenance), "MMM d") : "overdue"}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-card p-4 rounded-lg border">
        <div className="flex-1 min-w-[180px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search equipment..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="owned">
        <TabsList>
          <TabsTrigger value="owned" className="flex items-center gap-2">
            <Package className="w-4 h-4" />Gear Inventory ({items.filter((i) => i.isOwned).length})
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />Wishlist / To Purchase ({items.filter((i) => !i.isOwned).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="owned" className="mt-4">
          <div className="flex justify-end mb-3">
            <Button onClick={() => openAdd(true)}><Plus className="w-4 h-4 mr-2" />Add Equipment</Button>
          </div>
          {loading ? <div className="text-center p-8 text-muted-foreground animate-pulse">Loading...</div> : owned.length === 0 ? (
            <Card><CardContent className="p-12 text-center">
              <Wrench className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground">No equipment found. Add your first item.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3">
              {owned.map((item) => <EquipmentCard key={item.id} item={item} onEdit={openEdit} onDelete={remove} maintenanceSoon={isMaintenanceSoon(item.nextMaintenance)} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="wishlist" className="mt-4">
          <div className="flex justify-end mb-3">
            <Button variant="outline" onClick={() => openAdd(false)}><Plus className="w-4 h-4 mr-2" />Add to Wishlist</Button>
          </div>
          {loading ? <div className="text-center p-8 text-muted-foreground animate-pulse">Loading...</div> : wishlist.length === 0 ? (
            <Card><CardContent className="p-12 text-center">
              <ShoppingCart className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground">No items on wishlist yet.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3">
              {wishlist.map((item) => <EquipmentCard key={item.id} item={item} onEdit={openEdit} onDelete={remove} maintenanceSoon={false} />)}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Equipment" : form.isOwned ? "Add Equipment" : "Add to Wishlist"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 mt-2">
            <div className="col-span-2">
              <label className="text-sm font-medium mb-1 block">Name *</label>
              <Input placeholder="e.g. Sony A7 III" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Brand</label>
              <Input placeholder="Sony, Canon, DJI..." value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Model</label>
              <Input placeholder="Model number" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Category</label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Serial Number</label>
              <Input placeholder="SN-XXXX" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Purchase Date</label>
              <Input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Purchase Price (Rs.)</label>
              <Input type="number" placeholder="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
            </div>
            {form.isOwned && (
              <>
                <div>
                  <label className="text-sm font-medium mb-1 block">Status</label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Condition</label>
                  <Select value={form.condition} onValueChange={(v) => setForm({ ...form, condition: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="excellent">Excellent</SelectItem>
                      <SelectItem value="good">Good</SelectItem>
                      <SelectItem value="fair">Fair</SelectItem>
                      <SelectItem value="poor">Poor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Next Maintenance Date</label>
                  <Input type="date" value={form.nextMaintenance} onChange={(e) => setForm({ ...form, nextMaintenance: e.target.value })} />
                </div>
              </>
            )}
            <div className={form.isOwned ? "" : "col-span-2"}>
              <label className="text-sm font-medium mb-1 block">Notes</label>
              <Input placeholder="Any additional notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="col-span-2">
              <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Saving..." : editing ? "Save Changes" : "Add Item"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EquipmentCard({ item, onEdit, onDelete, maintenanceSoon }: {
  item: Equipment; onEdit: (i: Equipment) => void; onDelete: (id: number) => void; maintenanceSoon: boolean;
}) {
  return (
    <Card className={`transition-colors ${maintenanceSoon ? "border-yellow-500/30" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-base">{item.name}</span>
              {item.brand && <span className="text-xs text-muted-foreground">{item.brand}{item.model ? ` • ${item.model}` : ""}</span>}
              <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[item.status] || "bg-muted text-muted-foreground"}`}>
                {STATUS_LABELS[item.status] || item.status}
              </span>
              {maintenanceSoon && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />Maintenance Due
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
              <span className="capitalize">{CATEGORY_LABELS[item.category] || item.category}</span>
              {item.condition && <span className={CONDITION_COLORS[item.condition] || ""}>{item.condition.charAt(0).toUpperCase() + item.condition.slice(1)} condition</span>}
              {item.serialNumber && <span className="font-mono text-xs">SN: {item.serialNumber}</span>}
              {item.purchasePrice && <span>Rs. {Number(item.purchasePrice).toLocaleString()}</span>}
              {item.nextMaintenance && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Maintenance: {format(parseISO(item.nextMaintenance), "MMM d, yyyy")}</span>}
            </div>
            {item.notes && <p className="text-xs text-muted-foreground mt-2 italic">{item.notes}</p>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" onClick={() => onEdit(item)}><Edit className="w-4 h-4" /></Button>
            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}><Trash2 className="w-4 h-4" /></Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
