import { useState, useEffect } from "react";
import { useGenerateDocument, useExportDocumentPdf } from "@workspace/api-client-react";
import { DocumentGenerateInputDocumentType } from "@workspace/api-client-react/src/generated/api.schemas";
import { FileText, Download, Check, Loader2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const DOC_TYPES = [
  { id: "nda", title: "Non-Disclosure Agreement", desc: "Standard mutual NDA for Indian jurisdiction." },
  { id: "service_agreement", title: "Service Agreement", desc: "Contract for freelance or agency services." },
  { id: "bail_application", title: "Bail Application", desc: "Standard format under CrPC." }
];

const FIELDS_BY_TYPE: Record<string, { key: string, label: string }[]> = {
  nda: [
    { key: "partyOne", label: "Party One Name" },
    { key: "partyTwo", label: "Party Two Name" },
    { key: "purpose", label: "Purpose of Disclosure" },
    { key: "state", label: "Jurisdiction State" }
  ],
  service_agreement: [
    { key: "clientName", label: "Client Name" },
    { key: "providerName", label: "Service Provider" },
    { key: "services", label: "Description of Services" },
    { key: "compensation", label: "Compensation Details" }
  ],
  bail_application: [
    { key: "courtName", label: "Court Name" },
    { key: "accusedName", label: "Accused Name" },
    { key: "firNumber", label: "FIR Number" },
    { key: "policeStation", label: "Police Station" }
  ]
};

export default function Documents() {
  const [selectedType, setSelectedType] = useState<string>("nda");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [generatedDoc, setGeneratedDoc] = useState<any>(null);
  const [debouncedFields, setDebouncedFields] = useState(fields);

  const generateDoc = useGenerateDocument();
  const exportPdf = useExportDocumentPdf();

  // Debounce form changes to trigger generation
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFields(fields);
    }, 1000);
    return () => clearTimeout(timer);
  }, [fields]);

  useEffect(() => {
    // Generate document when type or fields change
    const requiredFields = FIELDS_BY_TYPE[selectedType].map(f => ({
      key: f.key,
      value: debouncedFields[f.key] || `[${f.label}]`
    }));

    generateDoc.mutate({
      data: {
        documentType: selectedType as DocumentGenerateInputDocumentType,
        fields: requiredFields
      }
    }, {
      onSuccess: (data) => {
        setGeneratedDoc(data);
      }
    });
  }, [selectedType, debouncedFields]);

  const handleExport = () => {
    if (!generatedDoc) return;
    
    exportPdf.mutate({
      data: {
        content: generatedDoc.content,
        title: generatedDoc.title
      }
    }, {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(new Blob([blob as unknown as ArrayBuffer], { type: 'application/pdf' }));
        const a = document.createElement('a'); 
        a.href = url; 
        a.download = `${generatedDoc.title.replace(/\s+/g, '_')}.pdf`; 
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="bg-primary/10 border-b border-primary/20 p-2 text-center text-xs text-primary flex items-center justify-center gap-2">
        <Info className="w-3 h-3" />
        AI assists with templates for informational purposes, not full legal drafting. Review carefully.
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
        {/* Left Panel: Selector */}
        <div className="md:col-span-3 border-r border-border/50 bg-card/50 overflow-y-auto p-4 space-y-4">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-2">Document Type</h3>
          <div className="space-y-2">
            {DOC_TYPES.map(doc => (
              <Card 
                key={doc.id}
                className={`p-3 cursor-pointer transition-all ${selectedType === doc.id ? 'border-primary bg-primary/5' : 'hover:border-border'}`}
                onClick={() => {
                  setSelectedType(doc.id);
                  setFields({}); // reset
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-medium text-sm">{doc.title}</h4>
                    <p className="text-xs text-muted-foreground mt-1">{doc.desc}</p>
                  </div>
                  {selectedType === doc.id && <Check className="w-4 h-4 text-primary" />}
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Center Panel: Form */}
        <div className="md:col-span-4 border-r border-border/50 bg-background overflow-y-auto p-6">
          <h3 className="font-semibold text-lg mb-6">Document Details</h3>
          <div className="space-y-4">
            {FIELDS_BY_TYPE[selectedType].map(field => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>{field.label}</Label>
                <Input 
                  id={field.key}
                  value={fields[field.key] || ""}
                  onChange={(e) => setFields(prev => ({ ...prev, [field.key]: e.target.value }))}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel: Preview */}
        <div className="md:col-span-5 bg-muted/20 overflow-hidden flex flex-col">
          <div className="h-14 border-b border-border/50 flex items-center justify-between px-4 bg-card">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              <span className="font-medium text-sm">Live Preview</span>
              {generateDoc.isPending && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground ml-2" />}
            </div>
            <Button 
              size="sm" 
              onClick={handleExport} 
              disabled={!generatedDoc || exportPdf.isPending}
              className="h-8"
            >
              {exportPdf.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Download className="w-4 h-4 mr-2" />}
              Export PDF
            </Button>
          </div>
          
          <ScrollArea className="flex-1 p-8">
            <Card className="min-h-[800px] bg-white p-8 md:p-12 shadow-sm text-black">
              {generatedDoc ? (
                <div className="font-serif">
                  <h1 className="text-2xl font-bold text-center mb-8">{generatedDoc.title}</h1>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                    {generatedDoc.content}
                  </div>
                  
                  {generatedDoc.clauses && generatedDoc.clauses.length > 0 && (
                    <div className="mt-8 space-y-4">
                      {generatedDoc.clauses.map((clause: string, i: number) => (
                        <div key={i} className="text-sm leading-relaxed text-gray-800">
                          {clause}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-gray-400 font-serif italic">
                  Generating document preview...
                </div>
              )}
            </Card>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
