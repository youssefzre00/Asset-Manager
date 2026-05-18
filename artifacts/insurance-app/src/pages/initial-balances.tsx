import { useState, useRef, useEffect } from "react";
import {
  useListEmployees,
  useListProviders,
  useListInitialBalances,
  useUpsertInitialBalance,
  getListInitialBalancesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";


export default function InitialBalances() {
  const { data: employees = [] } = useListEmployees();
  const { data: providers = [] } = useListProviders();
  const { data: balances = [], isLoading } = useListInitialBalances();

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const upsertMutation = useUpsertInitialBalance();

  const [editingCell, setEditingCell] = useState<{
    employeeId: number;
    providerId: number;
  } | null>(null);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingCell]);

  const handleEdit = (
    employeeId: number,
    providerId: number,
    currentAmount: number,
  ) => {
    setEditingCell({ employeeId, providerId });
    setEditValue(currentAmount.toString());
  };

  const handleSave = () => {
    if (!editingCell) return;

    const amount = parseFloat(editValue);
    if (isNaN(amount)) {
      setEditingCell(null);
      return;
    }

    const { employeeId, providerId } = editingCell;

    upsertMutation.mutate(
      { data: { employeeId, providerId, amount } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getListInitialBalancesQueryKey(),
          });
          setEditingCell(null);
        },
        onError: () => {
          toast({ title: "Failed to save balance", variant: "destructive" });
        },
      },
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      setEditingCell(null);
    }
  };

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Initial Balances</h1>
      </div>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="py-4 border-b">
          <CardTitle className="text-base font-semibold">
            Editable Grid (Click to edit, Enter to save)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-auto flex-1 relative">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">
              Loading balances...
            </div>
          ) : employees.length === 0 || providers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No employees or providers found. Please add them first.
            </div>
          ) : (
            <Table className="border-collapse">
              <TableHeader className="sticky top-0 bg-muted/50 z-10 shadow-sm">
                <TableRow>
                  <TableHead className="w-[200px] border-r font-semibold">
                    Employee \ Provider
                  </TableHead>
                  {providers.map((p) => (
                    <TableHead
                      key={p.id}
                      className="text-right border-r whitespace-nowrap min-w-[120px] text-xs"
                    >
                      {p.displayId ? `${p.displayId} - ` : ""}
                      {p.name}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((emp) => (
                  <TableRow key={emp.id} className="hover:bg-muted/30">
                    <TableCell className="border-r font-medium text-xs bg-muted/10 sticky left-0 shadow-[1px_0_0_0_#e2e8f0]">
                      {emp.displayId ? `${emp.displayId} - ` : ""}
                      {emp.name}
                    </TableCell>
                    {providers.map((prov) => {
                      const balanceRecord = balances.find(
                        (b) =>
                          b.employeeId === emp.id && b.providerId === prov.id,
                      );
                      const amount = balanceRecord?.amount || 0;
                      const isEditing =
                        editingCell?.employeeId === emp.id &&
                        editingCell?.providerId === prov.id;

                      return (
                        <TableCell
                          key={prov.id}
                          className={`text-right border-r font-mono text-xs cursor-text p-0 relative ${isEditing ? "bg-background" : "hover:bg-accent/50"}`}
                          onClick={() =>
                            !isEditing && handleEdit(emp.id, prov.id, amount)
                          }
                        >
                          {isEditing ? (
                            <Input
                              ref={inputRef}
                              type="number"
                              className="h-full w-full absolute inset-0 rounded-none border-none text-right font-mono text-xs focus-visible:ring-1 focus-visible:ring-inset"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={handleSave}
                              onKeyDown={handleKeyDown}
                              step="any"
                            />
                          ) : (
                            <div className="px-4 py-2 w-full h-full">
                              {amount === 0
                                ? "-"
                                : `${new Intl.NumberFormat("fr-TN", {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 20,
                                  }).format(amount)} TND`}
                            </div>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
