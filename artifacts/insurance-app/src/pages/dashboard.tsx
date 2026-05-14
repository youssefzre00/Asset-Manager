import { useState } from "react";
import * as XLSX from "xlsx";
import {
  useGetDashboardKpis,
  useGetDashboardMatrix,
  useListEmployees,
  useListProviders,
  getGetDashboardKpisQueryKey,
  getGetDashboardMatrixQueryKey,
  useGetDrilldown,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download } from "lucide-react";
import { format } from "date-fns";

function exportMatrixToExcel(
  matrix: { employees: any[]; providers: any[]; cells: any[] },
  kpis: any,
  cycle: string,
  dateFrom: string,
  dateTo: string,
) {
  const wb = XLSX.utils.book_new();

  const fmt = (n: number) =>
    new Intl.NumberFormat("fr-TN", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(n);

  // ── Sheet 1: Exposure Matrix ───────────────────────────────────────────────
  const filterLabel = [
    `Cycle: ${cycle === "all" ? "All Cycles" : `Cycle ${cycle}`}`,
    dateFrom ? `From: ${dateFrom}` : null,
    dateTo ? `To: ${dateTo}` : null,
  ]
    .filter(Boolean)
    .join("  |  ");

  const providerHeaders = matrix.providers.map(
    (p: any) => `${p.displayId ? `${p.displayId} - ` : ""}${p.name}`,
  );

  const matrixRows: any[][] = [
    [`Exposure Matrix — ${filterLabel}`],
    [],
    ["Employee \\ Provider", ...providerHeaders, "Total (TND)"],
  ];

  const providerTotals = new Array(matrix.providers.length).fill(0);
  let grandTotal = 0;

  for (const emp of matrix.employees) {
    const empLabel = `${emp.customId ? `${emp.customId} - ` : ""}${emp.name}`;
    let rowTotal = 0;
    const rowValues = matrix.providers.map((prov: any, idx: number) => {
      const cell = matrix.cells.find(
        (c: any) => c.employeeId === emp.id && c.providerId === prov.id,
      );
      const bal = cell?.balance ?? 0;
      providerTotals[idx] += bal;
      rowTotal += bal;
      return bal === 0 ? 0 : bal;
    });
    grandTotal += rowTotal;
    matrixRows.push([empLabel, ...rowValues, rowTotal]);
  }

  // Totals footer row
  matrixRows.push(["TOTAL", ...providerTotals, grandTotal]);

  // ── Sheet 2: KPI Summary ───────────────────────────────────────────────────
  const kpiRows = [
    ["KPI Summary"],
    [],
    ["Metric", "Amount (TND)"],
    ["Total Factures", kpis?.totalFactures ?? 0],
    ["Remb. Cycle 10", kpis?.totalRemboursementsCycle10 ?? 0],
    ["Remb. Cycle 25", kpis?.totalRemboursementsCycle25 ?? 0],
    ["Total Déductions", kpis?.totalDeductions ?? 0],
    ["Global Exposure", kpis?.globalExposure ?? 0],
    [],
    ["Filters", filterLabel],
    ["Exported at", new Date().toLocaleString("fr-TN")],
  ];

  const wsMatrix = XLSX.utils.aoa_to_sheet(matrixRows);
  const wsKpi = XLSX.utils.aoa_to_sheet(kpiRows);

  // Column widths
  wsMatrix["!cols"] = [
    { wch: 35 },
    ...matrix.providers.map(() => ({ wch: 16 })),
    { wch: 16 },
  ];
  wsKpi["!cols"] = [{ wch: 25 }, { wch: 20 }];

  XLSX.utils.book_append_sheet(wb, wsMatrix, "Exposure Matrix");
  XLSX.utils.book_append_sheet(wb, wsKpi, "KPI Summary");

  const dateSuffix = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `dashboard-matrix-${dateSuffix}.xlsx`);
}

export default function Dashboard() {
  const [cycle, setCycle] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const cycleParam = cycle === "all" ? undefined : (Number(cycle) as any);

  const { data: kpis } = useGetDashboardKpis({
    cycle: cycleParam,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const { data: matrix } = useGetDashboardMatrix({
    cycle: cycleParam,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const [drilldownCell, setDrilldownCell] = useState<{
    employeeId: number;
    providerId: number;
  } | null>(null);

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      </div>

      {/* Filters */}
      <Card className="flex-shrink-0">
        <CardContent className="py-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Cycle</Label>
              <Select value={cycle} onValueChange={setCycle}>
                <SelectTrigger className="w-[120px] h-8 text-xs">
                  <SelectValue placeholder="All Cycles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Cycles</SelectItem>
                  <SelectItem value="10">Cycle 10</SelectItem>
                  <SelectItem value="25">Cycle 25</SelectItem>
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
              className="h-8 text-xs ml-auto"
              onClick={() => {
                setCycle("all");
                setDateFrom("");
                setDateTo("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 flex-shrink-0">
        <KpiCard
          title="Total Factures"
          value={kpis?.totalFactures}
          format="currency"
        />
        <KpiCard
          title="Remb. (Cycle 10)"
          value={kpis?.totalRemboursementsCycle10}
          format="currency"
        />
        <KpiCard
          title="Remb. (Cycle 25)"
          value={kpis?.totalRemboursementsCycle25}
          format="currency"
        />
        <KpiCard
          title="Total Deductions"
          value={kpis?.totalDeductions}
          format="currency"
        />
        <KpiCard
          title="Global Exposure"
          value={kpis?.globalExposure}
          format="currency"
          highlight
        />
      </div>

      {/* Matrix */}
      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="py-4 border-b flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base font-semibold">
            Exposure Matrix (Employee × Provider)
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            disabled={!matrix || matrix.employees.length === 0}
            onClick={() =>
              matrix &&
              exportMatrixToExcel(matrix, kpis, cycle, dateFrom, dateTo)
            }
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-auto flex-1 relative">
          {!matrix ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Loading matrix...
            </div>
          ) : matrix.employees.length === 0 || matrix.providers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              No data available for the matrix.
            </div>
          ) : (
            <Table className="border-collapse">
              <TableHeader className="sticky top-0 bg-muted/50 z-10 shadow-sm">
                <TableRow>
                  <TableHead className="w-[200px] border-r font-semibold">
                    Employee \ Provider
                  </TableHead>
                  {matrix.providers.map((p) => (
                    <TableHead
                      key={p.id}
                      className="text-right border-r whitespace-nowrap min-w-[100px] text-xs"
                    >
                      {p.displayId ? `${p.displayId} - ` : ""}
                      {p.name}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {matrix.employees.map((emp) => (
                  <TableRow key={emp.id} className="hover:bg-muted/30">
                    <TableCell className="border-r font-medium text-xs bg-muted/10 sticky left-0 shadow-[1px_0_0_0_#e2e8f0]">
                      {emp.customId ? `${emp.customId} - ` : ""}
                      {emp.name}
                    </TableCell>
                    {matrix.providers.map((prov) => {
                      const cell = matrix.cells.find(
                        (c) =>
                          c.employeeId === emp.id && c.providerId === prov.id,
                      );
                      const balance = cell?.balance || 0;
                      let colorClass = "text-muted-foreground";
                      let bgClass = "";

                      if (balance > 500) {
                        colorClass = "text-success-foreground font-semibold";
                        bgClass = "bg-success/10 hover:bg-success/20";
                      } else if (balance > 100) {
                        colorClass = "text-warning-foreground font-semibold";
                        bgClass = "bg-warning/10 hover:bg-warning/20";
                      } else if (balance > 0) {
                        colorClass = "text-destructive font-semibold";
                        bgClass = "bg-destructive/10 hover:bg-destructive/20";
                      } else if (balance < 0) {
                        colorClass = "text-destructive font-bold";
                        bgClass = "bg-destructive/20 hover:bg-destructive/30";
                      }

                      return (
                        <TableCell
                          key={prov.id}
                          className={`text-right border-r font-mono text-xs cursor-pointer transition-colors ${colorClass} ${bgClass}`}
                          onClick={() =>
                            setDrilldownCell({
                              employeeId: emp.id,
                              providerId: prov.id,
                            })
                          }
                        >
                          {balance === 0
                            ? "-"
                            : new Intl.NumberFormat("fr-TN", {
                                style: "currency",
                                currency: "TND",
                                minimumFractionDigits: 3,
                              }).format(balance)}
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

      <DrilldownModal
        cell={drilldownCell}
        onClose={() => setDrilldownCell(null)}
        cycle={cycleParam}
        dateFrom={dateFrom}
        dateTo={dateTo}
      />
    </div>
  );
}
function KpiCard({
  title,
  value,
  format = "number",
  highlight = false,
}: {
  title: string;
  value?: number;
  format?: "number" | "currency";
  highlight?: boolean;
}) {
  const formatted =
    value !== undefined
      ? format === "currency"
        ? new Intl.NumberFormat("fr-TN", {
            style: "currency",
            currency: "TND",
            minimumFractionDigits: 3,
          }).format(value)
        : new Intl.NumberFormat("fr-TN").format(value)
      : "-";

  return (
    <Card
      className={
        highlight ? "border-primary bg-primary text-primary-foreground" : ""
      }
    >
      <CardContent className="p-4 flex flex-col justify-center min-h-[90px]">
        <p className={`text-xs font-medium mb-1 opacity-80`}>{title}</p>
        <p className="text-xl font-bold font-mono truncate">{formatted}</p>
      </CardContent>
    </Card>
  );
}

function DrilldownModal({
  cell,
  onClose,
  cycle,
  dateFrom,
  dateTo,
}: {
  cell: { employeeId: number; providerId: number } | null;
  onClose: () => void;
  cycle?: any;
  dateFrom?: string;
  dateTo?: string;
}) {
  const { data: drilldown, isLoading } = useGetDrilldown(
    cell
      ? {
          employeeId: cell.employeeId,
          providerId: cell.providerId,
          cycle,
          dateFrom,
          dateTo,
        }
      : { employeeId: 0, providerId: 0 },
    { query: { enabled: !!cell } },
  );

  return (
    <Dialog open={!!cell} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {drilldown ? (
              <span>
                Transaction History: {drilldown.employee.name} &times;{" "}
                {drilldown.provider.name}
              </span>
            ) : (
              "Loading drilldown..."
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto min-h-0 -mx-6 px-6 py-2">
          {isLoading && (
            <div className="text-center py-8 text-muted-foreground">
              Loading...
            </div>
          )}

          {drilldown && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <Card className="bg-muted/50 border-none shadow-none">
                  <CardContent className="p-4 flex justify-between items-center">
                    <span className="text-sm font-medium">Initial Balance</span>
                    <span className="text-lg font-mono font-bold">
                      {new Intl.NumberFormat("fr-TN", {
                        style: "currency",
                        currency: "TND",
                        minimumFractionDigits: 3,
                      }).format(drilldown.initialBalance)}
                    </span>
                  </CardContent>
                </Card>
                <Card className="bg-primary/10 border-primary/20 shadow-none">
                  <CardContent className="p-4 flex justify-between items-center">
                    <span className="text-sm font-medium text-primary">
                      Current Exposure
                    </span>
                    <span className="text-xl font-mono font-bold text-primary">
                      {new Intl.NumberFormat("fr-TN", {
                        style: "currency",
                        currency: "TND",
                        minimumFractionDigits: 3,
                      }).format(drilldown.balance)}
                    </span>
                  </CardContent>
                </Card>
              </div>

              <div className="border rounded-md">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Cycle</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {drilldown.transactions.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-muted-foreground py-8"
                        >
                          No transactions found
                        </TableCell>
                      </TableRow>
                    ) : (
                      drilldown.transactions.map((t) => (
                        <TableRow key={`${t.type}-${t.id}`}>
                          <TableCell className="font-mono text-xs">
                            {format(new Date(t.date), "yyyy-MM-dd")}
                          </TableCell>
                          <TableCell className="capitalize text-xs font-medium">
                            <span
                              className={
                                t.type === "facture"
                                  ? "text-destructive"
                                  : t.type === "remboursement"
                                    ? "text-success"
                                    : "text-warning"
                              }
                            >
                              {t.type}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {t.cycle ? `Cycle ${t.cycle}` : "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {new Intl.NumberFormat("fr-TN", {
                              style: "currency",
                              currency: "TND",
                              minimumFractionDigits: 3,
                            }).format(t.amount)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
