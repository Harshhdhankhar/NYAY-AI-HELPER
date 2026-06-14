import { useState, useRef } from "react";
import { Upload, FileText, AlertTriangle, CheckCircle, XCircle, FileWarning, Shield, Loader2 } from "lucide-react";
import { useAnalyzeDocument } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

export default function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analyzeDoc = useAnalyzeDocument();

  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileProcess = async (selectedFile: File) => {
    setFile(selectedFile);
    setAnalysisResult(null);
    setFileError(null);

    // Always read as text — works for .txt and text-based PDFs/DOCX
    // For binary PDFs, readAsText still extracts embedded text strings
    const content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve("");
      reader.readAsText(selectedFile, "utf-8");
    });

    if (!content || content.trim().length < 30) {
      setFileError(
        "Could not read this file. For best results, upload a .txt file or a text-based PDF. Scanned PDFs (image-only) are not supported."
      );
      return;
    }

    analyzeDoc.mutate(
      { data: { content, filename: selectedFile.name } },
      {
        onSuccess: (data) => setAnalysisResult(data),
        onError: (err: any) => {
          const msg = err?.response?.data?.error || err?.message || "Analysis failed. Please try a different file.";
          setFileError(msg);
        },
      }
    );
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'safe': return 'text-green-500 bg-green-500/10';
      case 'moderate': return 'text-yellow-500 bg-yellow-500/10';
      case 'high_risk':
      case 'high': return 'text-red-500 bg-red-500/10';
      default: return 'text-muted-foreground bg-muted';
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 h-full flex flex-col">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Document Risk Analyzer</h1>
        <p className="text-muted-foreground">Upload contracts or legal documents to instantly identify high-risk clauses and missing terms.</p>
      </div>

      {!analysisResult && !analyzeDoc.isPending ? (
        <div className="flex-1 flex flex-col gap-4">
          {fileError && (
            <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl p-4 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium mb-1">Analysis Failed</p>
                <p className="text-red-400/80">{fileError}</p>
                <button
                  className="mt-2 text-xs underline opacity-70 hover:opacity-100"
                  onClick={() => { setFileError(null); setFile(null); }}
                >
                  Try another file
                </button>
              </div>
            </div>
          )}
          <div
            className={`flex-1 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
              isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 bg-card/50"
            }`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".txt,.pdf,.docx"
              onChange={(e) => { if (e.target.files?.[0]) handleFileProcess(e.target.files[0]); e.target.value = ""; }}
            />
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <Upload className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Drop your document here</h3>
            <p className="text-sm text-muted-foreground mb-1">Supports TXT, text-based PDF, and DOCX files</p>
            <p className="text-xs text-muted-foreground/60 mb-6">Scanned (image-only) PDFs are not supported</p>
            <Button variant="secondary" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>Browse Files</Button>

            <div className="mt-12 flex items-center text-xs text-muted-foreground gap-2">
              <Shield className="w-4 h-4 text-primary" />
              Sensitive information is automatically redacted before analysis
            </div>
          </div>
        </div>
      ) : analyzeDoc.isPending ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-card rounded-2xl border border-border">
          <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
          <h3 className="text-xl font-semibold mb-2">Analyzing Document...</h3>
          <p className="text-muted-foreground">Scanning clauses, checking compliance, and calculating risk score.</p>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
          {/* Left Summary Panel */}
          <div className="lg:col-span-1 flex flex-col gap-6 overflow-y-auto pb-6">
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex justify-between items-center">
                  Overview
                  <Badge variant="outline">{analysisResult.documentType}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-6 flex flex-col items-center justify-center py-4 bg-muted/30 rounded-xl border border-border/50">
                  <span className="text-4xl font-bold mb-2">{analysisResult.riskScore}</span>
                  <Badge className={getRiskColor(analysisResult.riskLevel)}>{analysisResult.riskLevel.toUpperCase().replace('_', ' ')}</Badge>
                </div>

                <div className="space-y-4 text-sm">
                  <div>
                    <span className="text-muted-foreground block mb-1">Confidence Score</span>
                    <Progress value={analysisResult.confidence * 100} className="h-2" />
                  </div>
                  {analysisResult.wasRedacted && (
                    <div className="bg-primary/10 text-primary p-3 rounded-md flex items-start gap-2 text-xs">
                      <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>{analysisResult.redactedCount} sensitive entities were redacted before analysis.</div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-md flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-500" /> Missing Clauses
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {analysisResult.missingClauses.map((c: string, i: number) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{c}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Right Detailed Panel */}
          <Card className="lg:col-span-2 flex flex-col overflow-hidden">
            <CardHeader className="border-b border-border/50 bg-muted/20">
              <div className="flex justify-between items-center">
                <CardTitle>Clause Analysis</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => { setAnalysisResult(null); setFile(null); }}>
                  Analyze Another
                </Button>
              </div>
            </CardHeader>
            <ScrollArea className="flex-1 p-6">
              <div className="space-y-8">
                <div>
                  <h3 className="font-semibold text-lg mb-2">Executive Summary</h3>
                  <p className="text-muted-foreground leading-relaxed">{analysisResult.summary}</p>
                </div>
                
                <Separator />
                
                <div>
                  <h3 className="font-semibold text-lg mb-4">Analyzed Clauses</h3>
                  <div className="space-y-4">
                    {analysisResult.clauses.map((clause: any, i: number) => (
                      <div key={i} className="border border-border/50 rounded-lg p-4 bg-background">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium">{clause.title}</h4>
                          <Badge className={getRiskColor(clause.risk)}>{clause.risk.toUpperCase()}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground font-serif italic border-l-2 border-border pl-3 my-3">"{clause.content}"</p>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="font-semibold text-lg mb-4">Recommendations</h3>
                  <div className="grid gap-3">
                    {analysisResult.recommendations.map((rec: string, i: number) => (
                      <div key={i} className="flex gap-3 bg-muted/30 p-3 rounded-lg border border-border/50">
                        <CheckCircle className="w-5 h-5 text-primary shrink-0" />
                        <span className="text-sm">{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </Card>
        </div>
      )}
    </div>
  );
}
