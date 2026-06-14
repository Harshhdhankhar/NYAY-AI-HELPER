import { useState, useRef, useCallback } from "react";
import { Upload, FileText, AlertTriangle, CheckCircle, XCircle, Shield, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface AnalysisClause {
  title: string;
  content: string;
  risk: "safe" | "moderate" | "high";
}

interface AnalysisResult {
  documentType: string;
  confidence: number;
  clauses: AnalysisClause[];
  riskScore: number;
  riskLevel: "safe" | "moderate" | "high_risk";
  missingClauses: string[];
  complianceIssues: string[];
  summary: string;
  recommendations: string[];
  redactedCount: number;
  wasRedacted: boolean;
}

export default function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analyzeFile = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    setAnalysisResult(null);
    setFileError(null);
    setIsPending(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/documents/analyze", {
        method: "POST",
        body: formData,
        // No Content-Type header — browser sets multipart/form-data boundary automatically
      });

      const data = await res.json();

      if (!res.ok) {
        setFileError(data?.error ?? `Server error ${res.status}`);
        return;
      }

      setAnalysisResult(data as AnalysisResult);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }, []);

  const handleFileSelect = (selectedFile: File) => {
    analyzeFile(selectedFile);
  };

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const onDragLeave = () => setIsDragging(false);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
  };

  const reset = () => {
    setAnalysisResult(null);
    setFile(null);
    setFileError(null);
    setIsPending(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case "safe": return "text-green-400 bg-green-500/10 border-green-500/30";
      case "moderate": return "text-yellow-400 bg-yellow-500/10 border-yellow-500/30";
      case "high":
      case "high_risk": return "text-red-400 bg-red-500/10 border-red-500/30";
      default: return "text-muted-foreground bg-muted border-border";
    }
  };

  const getRiskLabel = (level: string) => {
    switch (level) {
      case "safe": return "SAFE";
      case "moderate": return "MODERATE";
      case "high": return "HIGH RISK";
      case "high_risk": return "HIGH RISK";
      default: return level.toUpperCase();
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 h-full flex flex-col">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Document Risk Analyzer</h1>
          <p className="text-muted-foreground">
            Upload contracts or legal documents to instantly identify high-risk clauses and missing terms.
          </p>
        </div>
        {(analysisResult || fileError) && (
          <Button variant="outline" size="sm" onClick={reset} className="gap-2 shrink-0">
            <RefreshCw className="w-4 h-4" />
            Analyze Another
          </Button>
        )}
      </div>

      {/* Error state */}
      {fileError && !isPending && (
        <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl p-4 text-sm mb-4">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-1">Analysis Failed</p>
            <p className="text-red-400/80">{fileError}</p>
          </div>
        </div>
      )}

      {/* Upload zone */}
      {!analysisResult && !isPending && (
        <div
          className={`flex-1 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer min-h-64 ${
            isDragging
              ? "border-primary bg-primary/5 scale-[1.01]"
              : "border-border hover:border-primary/50 bg-card/50"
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
            accept=".txt,.pdf,.docx,.doc"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <div className="w-20 h-20 bg-primary/10 border border-primary/20 rounded-full flex items-center justify-center mb-6">
            <Upload className="w-9 h-9 text-primary" />
          </div>
          <h3 className="text-xl font-semibold mb-2">Drop your legal document here</h3>
          <p className="text-sm text-muted-foreground mb-1">PDF, DOCX, and TXT files supported</p>
          <p className="text-xs text-muted-foreground/60 mb-6">Max 10 MB · Scanned image-only PDFs are not supported</p>
          <Button
            variant="default"
            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
          >
            Browse Files
          </Button>
          <div className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="w-4 h-4 text-primary/70" />
            Aadhaar, PAN, phone numbers &amp; emails are automatically redacted before analysis
          </div>
        </div>
      )}

      {/* Loading state */}
      {isPending && (
        <div className="flex-1 flex flex-col items-center justify-center bg-card rounded-2xl border border-border min-h-64">
          <Loader2 className="w-12 h-12 animate-spin text-primary mb-5" />
          <h3 className="text-xl font-semibold mb-2">Analyzing Document</h3>
          <p className="text-muted-foreground text-sm">
            {file?.name && <span className="font-medium text-foreground">{file.name}</span>}
            {" "}— extracting text, redacting sensitive data, running AI analysis…
          </p>
        </div>
      )}

      {/* Results */}
      {analysisResult && !isPending && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
          {/* Left: summary panel */}
          <div className="lg:col-span-1 flex flex-col gap-4 overflow-y-auto pb-4">
            {/* Overview card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex justify-between items-center gap-2">
                  <span>Overview</span>
                  <Badge variant="outline" className="text-xs font-normal max-w-[160px] truncate">
                    {analysisResult.documentType}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Risk score */}
                <div className={`flex flex-col items-center justify-center py-5 rounded-xl border ${getRiskColor(analysisResult.riskLevel)}`}>
                  <span className="text-5xl font-bold tabular-nums mb-2">
                    {analysisResult.riskScore}
                  </span>
                  <span className="text-xs font-semibold tracking-widest">
                    {getRiskLabel(analysisResult.riskLevel)}
                  </span>
                </div>

                {/* Confidence */}
                <div>
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Confidence</span>
                    <span>{Math.round(analysisResult.confidence * 100)}%</span>
                  </div>
                  <Progress value={analysisResult.confidence * 100} className="h-1.5" />
                </div>

                {/* File info */}
                {file && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-lg p-2">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{file.name}</span>
                  </div>
                )}

                {/* Redaction notice */}
                {analysisResult.wasRedacted && (
                  <div className="flex items-start gap-2 bg-primary/10 text-primary p-3 rounded-lg text-xs border border-primary/20">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{analysisResult.redactedCount} sensitive item{analysisResult.redactedCount !== 1 ? "s" : ""} redacted before analysis</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Missing clauses */}
            {analysisResult.missingClauses.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-yellow-400" />
                    Missing Clauses
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {analysisResult.missingClauses.map((c, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{c}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Compliance issues */}
            {analysisResult.complianceIssues.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-orange-400" />
                    Compliance Issues
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {analysisResult.complianceIssues.map((issue, i) => (
                      <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                        <span className="text-orange-400 mt-0.5">•</span>
                        {issue}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: detailed analysis */}
          <Card className="lg:col-span-2 flex flex-col overflow-hidden">
            <CardHeader className="border-b border-border/50 bg-muted/20 shrink-0">
              <CardTitle className="text-base">Clause Analysis</CardTitle>
            </CardHeader>
            <ScrollArea className="flex-1">
              <div className="p-6 space-y-8">
                {/* Summary */}
                <div>
                  <h3 className="font-semibold text-lg mb-3">Executive Summary</h3>
                  <p className="text-muted-foreground leading-relaxed">{analysisResult.summary}</p>
                </div>

                <Separator />

                {/* Clauses */}
                {analysisResult.clauses.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-lg mb-4">Analyzed Clauses</h3>
                    <div className="space-y-3">
                      {analysisResult.clauses.map((clause, i) => (
                        <div key={i} className="border border-border/50 rounded-xl p-4 bg-background/50">
                          <div className="flex justify-between items-start mb-2 gap-2">
                            <h4 className="font-medium text-sm">{clause.title}</h4>
                            <Badge className={`text-xs border shrink-0 ${getRiskColor(clause.risk)}`}>
                              {getRiskLabel(clause.risk)}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground leading-relaxed pl-3 border-l-2 border-border">
                            {clause.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Separator />

                {/* Recommendations */}
                {analysisResult.recommendations.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-lg mb-4">Recommendations</h3>
                    <div className="space-y-3">
                      {analysisResult.recommendations.map((rec, i) => (
                        <div key={i} className="flex gap-3 bg-primary/5 border border-primary/15 p-3 rounded-xl">
                          <CheckCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                          <span className="text-sm text-muted-foreground">{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </Card>
        </div>
      )}
    </div>
  );
}
