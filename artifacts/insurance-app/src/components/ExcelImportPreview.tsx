import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseExcel } from "@/lib/excel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload } from "lucide-react";

interface ExcelImportPreviewProps<T> {
  onImport: (data: T[]) => void;
  columns: { key: keyof T; label: string }[];
  title?: string;
  isImporting?: boolean;
}

export function ExcelImportPreview<T extends Record<string, any>>({ 
  onImport, 
  columns, 
  title = "Import Data",
  isImporting = false
}: ExcelImportPreviewProps<T>) {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<T[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      try {
        const data = await parseExcel<T>(selectedFile);
        setPreviewData(data.slice(0, 10)); // Preview first 10 rows
        setIsOpen(true);
      } catch (error) {
        console.error("Failed to parse Excel file", error);
      }
    }
    // Reset the input so the same file can be selected again if needed
    e.target.value = '';
  };

  const handleConfirm = async () => {
    if (!file) return;
    try {
      const data = await parseExcel<T>(file);
      onImport(data);
      setIsOpen(false);
      setFile(null);
      setPreviewData([]);
    } catch (error) {
      console.error("Failed to import Excel file", error);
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
        />
        <Button variant="outline" className="pointer-events-none">
          <Upload className="w-4 h-4 mr-2" />
          Import
        </Button>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{title} Preview (First 10 rows)</DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-auto py-4">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map(col => (
                    <TableHead key={col.key as string}>{col.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="text-center py-4 text-muted-foreground">
                      No data found
                    </TableCell>
                  </TableRow>
                ) : (
                  previewData.map((row, i) => (
                    <TableRow key={i}>
                      {columns.map(col => (
                        <TableCell key={col.key as string}>
                          {row[col.key] !== undefined ? String(row[col.key]) : ""}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isImporting}>Cancel</Button>
            <Button onClick={handleConfirm} disabled={isImporting}>
              {isImporting ? "Importing..." : "Confirm Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
