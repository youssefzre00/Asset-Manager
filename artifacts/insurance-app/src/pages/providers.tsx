import { useState } from "react";
import { 
  useListProviders, 
  useCreateProvider, 
  useUpdateProvider, 
  useDeleteProvider,
  useImportProviders,
  getListProvidersQueryKey,
  Provider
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

export default function Providers() {
  const { data: providers = [], isLoading } = useListProviders();
  const [search, setSearch] = useState("");
  
  const filteredProviders = providers.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    (p.displayId && p.displayId.toLowerCase().includes(search.toLowerCase()))
  );

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useCreateProvider();
  const updateMutation = useUpdateProvider();
  const deleteMutation = useDeleteProvider();
  const importMutation = useImportProviders();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [formData, setFormData] = useState({ name: "" });

  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleOpenForm = (provider?: Provider) => {
    if (provider) {
      setEditingProvider(provider);
      setFormData({ name: provider.name });
    } else {
      setEditingProvider(null);
      setFormData({ name: "" });
    }
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    if (editingProvider) {
      updateMutation.mutate(
        { id: editingProvider.id, data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListProvidersQueryKey() });
            setIsFormOpen(false);
            toast({ title: "Provider updated successfully" });
          }
        }
      );
    } else {
      createMutation.mutate(
        { data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListProvidersQueryKey() });
            setIsFormOpen(false);
            toast({ title: "Provider created successfully" });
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
          queryClient.invalidateQueries({ queryKey: getListProvidersQueryKey() });
          setDeleteId(null);
          toast({ title: "Provider deleted successfully" });
        }
      }
    );
  };

  const handleImport = (data: any[]) => {
    if (data.length === 0) return;
    const keys = Object.keys(data[0]);
    const names: string[] = [];

    const knownKeys = ["name", "nom", "provider", "fullname", "full name", "providername", "provider name"];
    const _n = (s: string) => s.toLowerCase().trim().replace(/[\s_\-]+/g, "");
    const nameKey = keys.find(k => knownKeys.includes(_n(k)));

    if (nameKey) {
      data.forEach(row => {
        const v = String(row[nameKey] ?? "").trim();
        if (v) names.push(v);
      });
    } else {
      for (const key of keys) {
        const colVals = data.map(r => r[key]);
        const strVals = colVals.filter(v => typeof v === "string" && v.trim().length > 1 && isNaN(Number(v.trim())));
        if (strVals.length >= data.length * 0.4) {
          if (isNaN(Number(key.trim())) && key.trim().length > 1) names.push(key.trim());
          strVals.forEach(v => { const s = String(v).trim(); if (s) names.push(s); });
          break;
        }
      }
    }

    const formattedData = [...new Set(names)].filter(n => n.length > 0).map(name => ({ name }));
    importMutation.mutate(
      { data: { providers: formattedData } },
      {
        onSuccess: (res) => {
          queryClient.invalidateQueries({ queryKey: getListProvidersQueryKey() });
          toast({ 
            title: `Import successful`,
            description: `Imported ${res.imported} providers. ${res.errors.length > 0 ? `Errors: ${res.errors.join(", ")}` : ''}`
          });
        }
      }
    );
  };

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Providers</h1>
        <div className="flex gap-2">
          <ExcelImportPreview 
            onImport={handleImport}
            expectedColumns={["name"]}
            title="Import Providers"
            isImporting={importMutation.isPending}
          />
          <ExcelExportButton 
            data={providers.map(p => ({ id: p.displayId, name: p.name }))} 
            filename="providers" 
          />
          <Button onClick={() => handleOpenForm()}>Add Provider</Button>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-card rounded-lg border min-h-0">
        <div className="p-4 border-b">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search providers..." 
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
              ) : filteredProviders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No providers found.</TableCell>
                </TableRow>
              ) : (
                filteredProviders.map(provider => (
                  <TableRow key={provider.id}>
                    <TableCell className="font-mono text-sm">{provider.displayId || provider.id}</TableCell>
                    <TableCell className="font-medium">{provider.name}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => handleOpenForm(provider)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(provider.id)}>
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
              <DialogTitle>{editingProvider ? "Edit Provider" : "Add Provider"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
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
              This action cannot be undone. This will permanently delete the provider.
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