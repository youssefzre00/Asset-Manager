import { useState } from "react";
import { 
  useListEmployees, 
  useCreateEmployee, 
  useUpdateEmployee, 
  useDeleteEmployee,
  useImportEmployees,
  getListEmployeesQueryKey,
  Employee
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Pencil, Trash2, Search } from "lucide-react";
import { ExcelImportPreview } from "@/components/ExcelImportPreview";
import { ExcelExportButton } from "@/components/ExcelExportButton";
import { useToast } from "@/hooks/use-toast";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Employees() {
  const { data: employees = [], isLoading } = useListEmployees();
  const [search, setSearch] = useState("");
  
  const filteredEmployees = employees.filter(e => 
    e.name.toLowerCase().includes(search.toLowerCase()) || 
    (e.displayId && e.displayId.toLowerCase().includes(search.toLowerCase()))
  );

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();
  const deleteMutation = useDeleteEmployee();
  const importMutation = useImportEmployees();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState({ name: "", customId: "" });

  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleOpenForm = (employee?: Employee) => {
    if (employee) {
      setEditingEmployee(employee);
      setFormData({ name: employee.name, customId: employee.customId ? String(employee.customId) : "" });
    } else {
      setEditingEmployee(null);
      setFormData({ name: "", customId: "" });
    }
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    const payload: { name: string; customId?: number } = { name: formData.name };
    if (formData.customId.trim()) {
      const parsed = parseInt(formData.customId.trim(), 10);
      if (!isNaN(parsed)) payload.customId = parsed;
    }

    if (editingEmployee) {
      updateMutation.mutate(
        { id: editingEmployee.id, data: payload },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
            setIsFormOpen(false);
            toast({ title: "Employee updated successfully" });
          }
        }
      );
    } else {
      createMutation.mutate(
        { data: payload },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
            setIsFormOpen(false);
            toast({ title: "Employee created successfully" });
          }
        }
      );
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteMutation.mutate(
      { id: deleteId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
          setDeleteId(null);
          toast({ title: "Employee deleted successfully" });
        }
      }
    );
  };

  const handleImport = (data: any[]) => {
    if (data.length === 0) return;
    const keys = Object.keys(data[0]);
    const _n = (s: string) => s.toLowerCase().trim().replace(/[\s_\-]+/g, "");

    const knownNameKeys = ["name", "nom", "employee", "fullname", "fullname", "employeename", "employeename"];
    const knownIdKeys = ["id", "customid", "employeeid", "matricule", "code", "numero", "no"];

    let nameKey = keys.find(k => knownNameKeys.includes(_n(k)));
    let idKey = keys.find(k => knownIdKeys.includes(_n(k)));

    interface EmpEntry { name: string; customId?: number }
    const entries: EmpEntry[] = [];

    if (nameKey) {
      data.forEach(row => {
        const name = String(row[nameKey!] ?? "").trim();
        const rawId = idKey ? row[idKey!] : undefined;
        const customId = rawId != null && !isNaN(Number(rawId)) && Number(rawId) > 0
          ? Number(rawId) : undefined;
        if (name) entries.push({ name, ...(customId ? { customId } : {}) });
      });
    } else {
      let numericKey: string | undefined;
      let stringKey: string | undefined;

      for (const key of keys) {
        const colVals = data.map(r => r[key]);
        const numericVals = colVals.filter(v => typeof v === "number" && !isNaN(v) && v > 0);
        const stringVals = colVals.filter(v => typeof v === "string" && v.trim().length > 1 && isNaN(Number(v.trim())));

        if (!numericKey && numericVals.length >= data.length * 0.5) numericKey = key;
        if (!stringKey && stringVals.length >= data.length * 0.4) stringKey = key;
      }

      if (!numericKey) {
        const numColKeys = keys.filter(k => !isNaN(Number(k.trim())) && Number(k.trim()) > 0);
        if (numColKeys.length > 0) numericKey = numColKeys[0];
      }

      if (stringKey) {
        const firstName = stringKey.trim();
        const firstId = numericKey && !isNaN(Number(numericKey)) ? Number(numericKey) : undefined;
        if (firstName) entries.push({ name: firstName, ...(firstId ? { customId: firstId } : {}) });

        data.forEach(row => {
          const name = String(row[stringKey!] ?? "").trim();
          const rawId = numericKey ? row[numericKey!] : undefined;
          const customId = rawId != null && typeof rawId === "number" && !isNaN(rawId) && rawId > 0
            ? rawId : undefined;
          if (name && isNaN(Number(name))) entries.push({ name, ...(customId ? { customId } : {}) });
        });
      }
    }

    const seenNames = new Set<string>();
    const seenIds = new Set<number>();
    const deduped = entries.filter(e => {
      if (seenNames.has(e.name)) return false;
      if (e.customId && seenIds.has(e.customId)) return false;
      seenNames.add(e.name);
      if (e.customId) seenIds.add(e.customId);
      return true;
    });

    if (deduped.length === 0) {
      toast({ title: "No employees found in file", variant: "destructive" });
      return;
    }

    importMutation.mutate(
      { data: { employees: deduped as any } },
      {
        onSuccess: (res) => {
          queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
          toast({ 
            title: `Import successful`,
            description: `Imported ${res.imported} employees.${res.errors.length > 0 ? ` Errors: ${res.errors.join(", ")}` : ""}`
          });
        }
      }
    );
  };

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
        <div className="flex gap-2">
          <ExcelImportPreview 
            onImport={handleImport}
            expectedColumns={["id (optional)", "name"]}
            title="Import Employees"
            isImporting={importMutation.isPending}
          />
          <ExcelExportButton 
            data={employees.map(e => ({ id: e.customId ?? e.id, name: e.name }))} 
            filename="employees" 
          />
          <Button onClick={() => handleOpenForm()}>Add Employee</Button>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-card rounded-lg border min-h-0">
        <div className="p-4 border-b">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search employees..." 
              className="pl-9 h-9" 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-muted/50 z-10">
              <TableRow>
                <TableHead className="w-[150px]">ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="w-[100px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              ) : filteredEmployees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No employees found.</TableCell>
                </TableRow>
              ) : (
                filteredEmployees.map(employee => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-mono text-sm">{employee.displayId || employee.id}</TableCell>
                    <TableCell className="font-medium">{employee.name}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => handleOpenForm(employee)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(employee.id)}>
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
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{editingEmployee ? "Edit Employee" : "Add Employee"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="customId">Employee ID <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input 
                  id="customId" 
                  type="number"
                  placeholder="e.g. 29"
                  value={formData.customId} 
                  onChange={e => setFormData({ ...formData, customId: e.target.value })} 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input 
                  id="name" 
                  value={formData.name} 
                  onChange={e => setFormData({ ...formData, name: e.target.value })} 
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the employee.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleDelete} disabled={deleteMutation.isPending}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
