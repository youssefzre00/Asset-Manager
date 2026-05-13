import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { exportExcel } from "@/lib/excel";

interface ExcelExportButtonProps<T> {
  data: T[];
  filename: string;
  disabled?: boolean;
}

export function ExcelExportButton<T>({ data, filename, disabled }: ExcelExportButtonProps<T>) {
  const handleExport = () => {
    exportExcel(data, filename);
  };

  return (
    <Button variant="outline" onClick={handleExport} disabled={disabled || data.length === 0}>
      <Download className="w-4 h-4 mr-2" />
      Export
    </Button>
  );
}
