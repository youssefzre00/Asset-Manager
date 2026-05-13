import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseExcel } from "@/lib/excel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Upload } from "lucide-react";

interface ExcelImportPreviewProps<T> {
  onImport: (data: T[]) => void;
  expectedColumns?: string[];
  title?: string;
  isImporting?: boolean;
}

export function ExcelImportPreview<T extends Record<string, unknown>>({
  onImport,
  expectedColumns,
  title = "Import Data",
  isImporting = false,
}: ExcelImportPreviewProps<T>) {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<T[]>([]);
  const [rawColumns, setRawColumns] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      try {
        const data = await parseExcel<T>(selectedFile);
        const cols = data.length > 0 ? Object.keys(data[0] as Record<string, unknown>) : [];
        setRawColumns(cols);
        setPreviewData(data.slice(0, 10));
        setIsOpen(true);
      } catch (error) {
        console.error("Failed to parse file", error);
      }
    }
    e.target.value = "";
  };

  const handleConfirm = async () => {
    if (!file) return;
    try {
      const data = await parseExcel<T>(file);
      onImport(data);
      setIsOpen(false);
      setFile(null);
      setPreviewData([]);
      setRawColumns([]);
    } catch (error) {
      console.error("Failed to import file", error);
    }
  };

  return (
    <>
      <div className="relative">
        <Input
          type="file"
          accept=".xlsx,.csv"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          onChange={handleFileChange}
          data-testid="input-file-import"
        />
        <Button variant="outline" className="pointer-events-none">
          <Upload className="w-4 h-4 mr-2" />
          Import
        </Button>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{title} — Preview (first 10 rows)</DialogTitle>
          </DialogHeader>

          {expectedColumns && expectedColumns.length > 0 && (
            <p className="text-xs text-muted-foreground px-1">
              Expected columns: <span className="font-mono">{expectedColumns.join(", ")}</span>
            </p>
          )}

          <div className="flex-1 overflow-auto py-2">
            {rawColumns.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No data found in file.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {rawColumns.map((col) => (
                      <TableHead key={col} className="whitespace-nowrap">{col}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.map((row, i) => (
                    <TableRow key={i}>
                      {rawColumns.map((col) => (
                        <TableCell key={col}>
                          {row[col as keyof T] !== undefined
                            ? String(row[col as keyof T])
                            : ""}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isImporting}>
              Cancel
            </Button>
            <Button onClick={handleConfirm} disabled={isImporting || rawColumns.length === 0} data-testid="button-confirm-import">
              {isImporting ? "Importing..." : `Confirm Import (${previewData.length} rows shown)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
