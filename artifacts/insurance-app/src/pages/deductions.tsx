import { useState } from "react";
import {
  useListDeductions,
  useCreateDeduction,
  useDeleteDeduction,
  useImportDeductions,
  getListDeductionsQueryKey,
  useListEmployees,
  useListProviders,
} from "@workspace/api-client-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pencil, Trash2 } from "lucide-react";
import { ExcelImportPreview } from "@/components/ExcelImportPreview";
import { getField } from "@/lib/excel";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function Deductions() {
  const [cycleTab, setCycleTab] = useState<string>("all");
  const [employeeId, setEmployeeId] = useState<string>("all");
  const [providerId, setProviderId] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: employees = [] } = useListEmployees();
  const { data: providers = [] } = useListProviders();

  const { data: deductions = [], isLoading } = useListDeductions({
    cycle: cycleTab !== "all" ? (Number(cycleTab) as any) : undefined,
    employeeId: employeeId !== "all" ? Number(employeeId) : undefined,
    providerId: providerId !== "all" ? Number(providerId) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useCreateDeduction();
  const deleteMutation = useDeleteDeduction();
  const importMutation = useImportDeductions();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split("T")[0],
    cycle: "10",
    employeeId: "",
    providerId: "",
    amount: "",
  });
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editFormData, setEditFormData] = useState({
    date: "",
    cycle: "10",
    employeeId: "",
    providerId: "",
    amount: "",
  });
  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: {
        date: string;
        cycle: 10 | 25;
        employeeId: number;
        providerId: number;
        amount: number;
      };
    }) => {
      const res = await fetch(`/api/deductions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update deduction");
      return res.json();
    },
  });

  const [editSearch, setEditSearch] = useState("");

  const filteredEmployeesEdit = employees.filter((e) =>
    e.name.toLowerCase().includes(editSearch.toLowerCase()),
  );
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.date ||
      !formData.employeeId ||
      !formData.providerId ||
      !formData.amount
    )
      return;

    createMutation.mutate(
      {
        data: {
          date: formData.date,
          cycle: Number(formData.cycle) as any,
          employeeId: Number(formData.employeeId),
          providerId: Number(formData.providerId),
          amount: parseFloat(formData.amount),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getListDeductionsQueryKey(),
          });
          setIsFormOpen(false);
          setFormData({
            date: new Date().toISOString().split("T")[0],
            cycle: cycleTab,
            employeeId: "",
            providerId: "",
            amount: "",
          });
          toast({ title: "Deduction created successfully" });
        },
      },
    );
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getListDeductionsQueryKey(),
          });
          toast({ title: "Deduction deleted successfully" });
        },
      },
    );
  };
  const [search, setSearch] = useState("");

  const filteredEmployees = employees.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleImport = (data: any[]) => {
    const formattedData = data
      .map((row) => ({
        date: String(getField(row, "date", "Date", "DATE") ?? "").trim(),
        cycle: Number(getField(row, "cycle", "Cycle", "CYCLE") ?? cycleTab) as
          | 10
          | 25,
        employeeId: Number(
          getField(
            row,
            "employee_id",
            "employeeId",
            "Employee ID",
            "EmployeeID",
            "id employe",
            "matricule",
          ) ?? 0,
        ),
        providerId: Number(
          getField(
            row,
            "provider_id",
            "providerId",
            "Provider ID",
            "ProviderID",
            "id prestataire",
          ) ?? 0,
        ),
        amount: parseFloat(
          String(
            getField(row, "amount", "Amount", "montant", "Montant") ?? "0",
          ),
        ),
      }))
      .filter(
        (f) =>
          f.date &&
          f.employeeId &&
          f.providerId &&
          !isNaN(f.amount) &&
          f.amount > 0,
      );

    importMutation.mutate(
      { data: { deductions: formattedData } },
      {
        onSuccess: (res) => {
          queryClient.invalidateQueries({
            queryKey: getListDeductionsQueryKey(),
          });
          toast({
            title: `Import successful`,
            description: `Imported ${res.imported} deductions. ${res.errors.length > 0 ? `Errors: ${res.errors.join(", ")}` : ""}`,
          });
        },
      },
    );
  };
  const handleOpenEdit = (item: any) => {
    setEditingItem(item);
    // The list API returns employeeName/providerName but not raw IDs.
    // Resolve IDs by matching names against the loaded lists.
    const matchedEmployee = employees.find((e) => e.name === item.employeeName);
    const matchedProvider = providers.find((p) => p.name === item.providerName);
    setEditFormData({
      date: format(new Date(item.date), "yyyy-MM-dd"),
      cycle: String(item.cycle),
      employeeId: matchedEmployee
        ? String(matchedEmployee.id)
        : String(item.employeeId ?? ""),
      providerId: matchedProvider
        ? String(matchedProvider.id)
        : String(item.providerId ?? ""),
      amount: String(item.amount),
    });
    setEditSearch("");
    setIsEditOpen(true);
  };
  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (
      !editFormData.date ||
      !editFormData.employeeId ||
      !editFormData.providerId ||
      !editFormData.amount
    )
      return;

    updateMutation.mutate(
      {
        id: editingItem.id,
        data: {
          date: editFormData.date,
          cycle: Number(editFormData.cycle) as any,
          employeeId: Number(editFormData.employeeId),
          providerId: Number(editFormData.providerId),
          amount: parseFloat(editFormData.amount),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getListDeductionsQueryKey(),
          });
          setIsEditOpen(false);
          setEditingItem(null);
          toast({ title: "deduction updated successfully" });
        },
      },
    );
  };
  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Déductions</h1>
        <div className="flex gap-2">
          <ExcelImportPreview
            onImport={handleImport}
            expectedColumns={[
              "date",
              "cycle",
              "employee_id",
              "provider_id",
              "amount",
            ]}
            title="Import Déductions"
            isImporting={importMutation.isPending}
          />
          <Button
            onClick={() => {
              setFormData((prev) => ({ ...prev, cycle: cycleTab }));
              setIsFormOpen(true);
            }}
          >
            Add Déduction
          </Button>
        </div>
      </div>

      <Tabs
        value={cycleTab}
        onValueChange={setCycleTab}
        className="flex-1 flex flex-col min-h-0"
      >
        <TabsList className="grid w-full grid-cols-3 max-w-[450px]">
          <TabsTrigger value="all">All Cycles</TabsTrigger>
          <TabsTrigger value="10">Cycle 10</TabsTrigger>
          <TabsTrigger value="25">Cycle 25</TabsTrigger>
        </TabsList>

        <div className="flex flex-wrap gap-4 p-4 bg-card rounded-lg border flex-shrink-0 mt-4">
          <div className="space-y-1">
            <Label className="text-xs">Employee</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="All Employees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Employees</SelectItem>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={e.id.toString()}>
                    {e.displayId ? `${e.displayId} - ` : ""}
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Provider</Label>
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="All Providers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Providers</SelectItem>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id.toString()}>
                    {p.displayId ? `${p.displayId} - ` : ""}
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Date From</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-[140px] h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Date To</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-[140px] h-8 text-xs"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs ml-auto self-end"
            onClick={() => {
              setEmployeeId("all");
              setProviderId("all");
              setDateFrom("");
              setDateTo("");
            }}
          >
            Reset Filters
          </Button>
        </div>

        <TabsContent
          value="all"
          className="flex-1 mt-4 overflow-hidden rounded-lg border bg-card data-[state=active]:flex flex-col"
        >
          <DeductionsTable
            deductions={deductions}
            isLoading={isLoading}
            onDelete={handleDelete}
            onEdit={handleOpenEdit}
            showCycle
          />
        </TabsContent>
        <TabsContent
          value="10"
          className="flex-1 mt-4 overflow-hidden rounded-lg border bg-card data-[state=active]:flex flex-col"
        >
          <DeductionsTable
            deductions={deductions}
            isLoading={isLoading}
            onEdit={handleOpenEdit}
            onDelete={handleDelete}
          />
        </TabsContent>
        <TabsContent
          value="25"
          className="flex-1 mt-4 overflow-hidden rounded-lg border bg-card data-[state=active]:flex flex-col"
        >
          <DeductionsTable
            deductions={deductions}
            isLoading={isLoading}
            onEdit={handleOpenEdit}
            onDelete={handleDelete}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Add Déduction</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Cycle</Label>
                <Select
                  value={formData.cycle}
                  onValueChange={(v) => setFormData({ ...formData, cycle: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Cycle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">Cycle 10</SelectItem>
                    <SelectItem value="25">Cycle 25</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Employee</Label>
                <Select
                  value={formData.employeeId}
                  onValueChange={(v) =>
                    setFormData({ ...formData, employeeId: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Employee" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="p-2">
                      <input
                        className="w-full border px-2 py-1 text-sm rounded"
                        placeholder="Search employee..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>

                    {filteredEmployees.map((e) => (
                      <SelectItem key={e.id} value={e.id.toString()}>
                        {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select
                  value={formData.providerId}
                  onValueChange={(v) =>
                    setFormData({ ...formData, providerId: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) =>
                    setFormData({ ...formData, amount: e.target.value })
                  }
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <form onSubmit={handleUpdate}>
            <DialogHeader>
              <DialogTitle>Edit Remboursement</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={editFormData.date}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Cycle</Label>
                <Select
                  value={editFormData.cycle}
                  onValueChange={(v) =>
                    setEditFormData({ ...editFormData, cycle: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Cycle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">Cycle 10</SelectItem>
                    <SelectItem value="25">Cycle 25</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Employee</Label>
                <Select
                  value={editFormData.employeeId}
                  onValueChange={(v) =>
                    setEditFormData({ ...editFormData, employeeId: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Employee" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="p-2">
                      <input
                        className="w-full border px-2 py-1 text-sm rounded"
                        placeholder="Search employee..."
                        value={editSearch}
                        onChange={(e) => setEditSearch(e.target.value)}
                      />
                    </div>
                    {filteredEmployeesEdit.map((e) => (
                      <SelectItem key={e.id} value={e.id.toString()}>
                        {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select
                  value={editFormData.providerId}
                  onValueChange={(v) =>
                    setEditFormData({ ...editFormData, providerId: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editFormData.amount}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, amount: e.target.value })
                  }
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DeductionsTable({
  deductions,
  isLoading,
  onDelete,
  onEdit,
  showCycle = false,
}: {
  deductions: any[];
  isLoading: boolean;
  onEdit: (item: any) => void;
  onDelete: (id: number) => void;
  showCycle?: boolean;
}) {
  const colSpan = showCycle ? 6 : 5;
  return (
    <div className="flex-1 overflow-auto">
      <Table>
        <TableHeader className="sticky top-0 bg-muted/50 z-10">
          <TableRow>
            <TableHead className="w-[150px]">Date</TableHead>
            {showCycle && <TableHead className="w-[100px]">Cycle</TableHead>}
            <TableHead>Employee</TableHead>
            <TableHead>Provider</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="w-[80px] text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell
                colSpan={colSpan}
                className="text-center py-8 text-muted-foreground"
              >
                Loading...
              </TableCell>
            </TableRow>
          ) : deductions.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={colSpan}
                className="text-center py-8 text-muted-foreground"
              >
                No records found.
              </TableCell>
            </TableRow>
          ) : (
            deductions.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-mono text-xs">
                  {format(new Date(item.date), "yyyy-MM-dd")}
                </TableCell>
                {showCycle && (
                  <TableCell className="text-xs font-medium">
                    Cycle {item.cycle}
                  </TableCell>
                )}
                <TableCell className="text-sm">{item.employeeName}</TableCell>
                <TableCell className="text-sm">{item.providerName}</TableCell>
                <TableCell className="text-right font-mono text-sm text-warning">
                  {new Intl.NumberFormat("fr-TN", {
                    style: "currency",
                    currency: "TND",
                    minimumFractionDigits: 3,
                  }).format(item.amount)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => onEdit(item)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => onDelete(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
