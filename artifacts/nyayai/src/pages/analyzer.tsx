import { useState, useRef, useCallback, useEffect } from "react";
import {
  Upload, FileText, AlertTriangle, CheckCircle, XCircle, Shield,
  Loader2, RefreshCw, ChevronDown, MessageSquare, Download,
  BookOpen, Gavel, Scale, Send, Sparkles, TrendingUp, TrendingDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// ─── Types ──────────────────────────────────────────────────────────────────

interface AnalysisSummary {
  documentOverview: string;
  legalIssue: string;
  keyParties: string;
  outcome: string;
  importantObservations: string[];
}

interface AnalysisClause {
  title: string;
  content: string;
  risk: "safe" | "moderate" | "high";
  explanation: string;
  legalImpact: string;
  recommendation: string;
}

interface MissingClause {
  name: string;
  importance: string;
  riskIfAbsent: string;
  suggestion: string;
}

interface LegalReference {
  title: string;
  citation: string;
  relevance: string;
}

interface Recommendation {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
}

interface ScoreBreakdownItem {
  label: string;
  points: number;
  direction: "increase" | "decrease";
}

interface AnalysisResult {
  documentType: string;
  confidence: number;
  summary: AnalysisSummary;
  riskScore: number;
  riskLevel: "safe" | "moderate" | "high_risk";
  scoreBreakdown: ScoreBreakdownItem[];
  clauses: AnalysisClause[];
  missingClauses: MissingClause[];
  complianceIssues: string[];
  legalReferences: LegalReference[];
  recommendations: Recommendation[];
  redactionDetails: { total: number; types: string[] };
  aiConsensus: { groqConfidence: number; kanoonConfidence: number; ecourtConfidence: number; hasConflict: boolean };
}

interface ChatMessage { role: "user" | "assistant"; content: string }

// ─── Helpers ─────────────────────────────────────────────────────────────────

const riskMeta = {
  safe: { label: "SAFE", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", gauge: "#4ade80", badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  moderate: { label: "MODERATE", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", gauge: "#fbbf24", badge: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  high: { label: "HIGH RISK", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", gauge: "#f87171", badge: "bg-red-500/15 text-red-400 border-red-500/30" },
  high_risk: { label: "HIGH RISK", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", gauge: "#f87171", badge: "bg-red-500/15 text-red-400 border-red-500/30" },
};

const priorityMeta = {
  high: { label: "HIGH", cls: "bg-red-500/15 text-red-400 border-red-500/30" },
  medium: { label: "MEDIUM", cls: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  low: { label: "LOW", cls: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
};

function getRisk(r: string) { return riskMeta[r as keyof typeof riskMeta] ?? riskMeta.moderate; }
function getPriority(p: string) { return priorityMeta[p as keyof typeof priorityMeta] ?? priorityMeta.medium; }

// ─── Risk Gauge SVG ──────────────────────────────────────────────────────────

function RiskGauge({ score, level }: { score: number; level: string }) {
  const r = 52, cx = 64, cy = 64;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.75;
  const fillLen = (score / 100) * arc;
  const meta = getRisk(level);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="130" height="130" viewBox="0 0 128 128" className="-rotate-[225deg]">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)"
          strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${arc} ${circ - arc}`} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={meta.gauge}
          strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${fillLen} ${circ - fillLen}`}
          style={{ transition: "stroke-dasharray 1.2s cubic-bezier(.4,0,.2,1)", filter: `drop-shadow(0 0 8px ${meta.gauge}88)` }} />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl font-bold tabular-nums ${meta.color}`}>{score}</span>
        <span className="text-[10px] font-semibold tracking-widest text-muted-foreground mt-0.5">{meta.label}</span>
      </div>
    </div>
  );
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function AnalysisSkeleton({ filename }: { filename: string }) {
  return (
    <div className="flex-1 flex flex-col gap-4 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 bg-card/80 border border-border rounded-xl p-4">
        <Loader2 className="w-5 h-5 animate-spin text-primary shrink-0" />
        <div>
          <p className="font-medium text-sm">Analyzing <span className="text-primary">{filename}</span></p>
          <p className="text-xs text-muted-foreground mt-0.5">Extracting text → Redacting PII → Running AI analysis → Computing risk score…</p>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1">
        <div className="space-y-4">
          <Card className="bg-card/60">
            <CardContent className="p-4 space-y-3">
              <Skeleton className="h-5 w-32" />
              <div className="flex justify-center py-4"><Skeleton className="h-32 w-32 rounded-full" /></div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/4" />
            </CardContent>
          </Card>
          <Card className="bg-card/60">
            <CardContent className="p-4 space-y-2">
              <Skeleton className="h-4 w-24 mb-3" />
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-3 w-full" />)}
            </CardContent>
          </Card>
        </div>
        <Card className="lg:col-span-2 bg-card/60">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/5" />
            <Separator />
            {[...Array(4)].map((_, i) => (
              <div key={i} className="border border-border/40 rounded-xl p-4 space-y-2">
                <div className="flex justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-5 w-20 rounded-full" /></div>
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Upload Zone ─────────────────────────────────────────────────────────────

function UploadZone({ onFile }: { onFile: (f: File) => void }) {
  const [dragging, setDragging] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`flex-1 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all duration-300 cursor-pointer min-h-72 ${
        dragging ? "border-primary bg-primary/5 scale-[1.01]" : "border-border/60 hover:border-primary/60 bg-card/30"
      }`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files?.[0]) onFile(e.dataTransfer.files[0]); }}
      onClick={() => ref.current?.click()}
    >
      <input ref={ref} type="file" className="hidden" accept=".txt,.pdf,.docx,.doc"
        onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ""; }} />

      <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 transition-all duration-300 ${dragging ? "bg-primary/20 scale-110" : "bg-primary/10 border border-primary/20"}`}>
        <Upload className={`w-9 h-9 transition-colors ${dragging ? "text-primary" : "text-primary/70"}`} />
      </div>

      <h3 className="text-xl font-semibold mb-2">{dragging ? "Release to analyze" : "Drop your legal document here"}</h3>
      <p className="text-sm text-muted-foreground mb-1">PDF, DOCX, and TXT supported · Max 10 MB</p>
      <p className="text-xs text-muted-foreground/50 mb-6">Scanned image-only PDFs are not supported</p>

      <Button variant="default" size="lg" onClick={(e) => { e.stopPropagation(); ref.current?.click(); }}
        className="bg-primary/90 hover:bg-primary shadow-lg shadow-primary/20">
        Browse Files
      </Button>

      <div className="mt-8 flex flex-col items-center gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-primary/70" />
          <span>Aadhaar · PAN · Phone · Email automatically redacted before AI analysis</span>
        </div>
        <span className="text-muted-foreground/40">Powered by Groq · Indian Kanoon · eCourts</span>
      </div>
    </div>
  );
}

// ─── Chat Panel ───────────────────────────────────────────────────────────────

function ChatPanel({ analysisResult }: { analysisResult: AnalysisResult }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: `I've analyzed this ${analysisResult.documentType}. Ask me anything about its clauses, risks, or legal implications.` }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const contextStr = JSON.stringify({
    documentType: analysisResult.documentType,
    riskScore: analysisResult.riskScore,
    riskLevel: analysisResult.riskLevel,
    summary: analysisResult.summary,
    clauses: analysisResult.clauses.map(c => ({ title: c.title, risk: c.risk, explanation: c.explanation, recommendation: c.recommendation })),
    missingClauses: analysisResult.missingClauses.map(m => m.name),
    complianceIssues: analysisResult.complianceIssues,
    legalReferences: analysisResult.legalReferences.map(r => r.citation),
    recommendations: analysisResult.recommendations,
  });

  const send = async () => {
    const msg = input.trim();
    if (!msg || loading) return;
    setInput("");
    const newHistory: ChatMessage[] = [...messages, { role: "user", content: msg }];
    setMessages(newHistory);
    setLoading(true);
    try {
      const res = await fetch("/api/documents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, analysisContext: contextStr, history: messages.slice(1) }),
      });
      const data = await res.json();
      setMessages([...newHistory, { role: "assistant", content: data.reply || data.error || "No response." }]);
    } catch {
      setMessages([...newHistory, { role: "assistant", content: "Network error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const SUGGESTIONS = ["What's the biggest risk here?", "Which clauses can be challenged in court?", "What is missing from this document?"];

  return (
    <div className="flex flex-col h-full min-h-96">
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1 pb-3" style={{ maxHeight: "420px" }}>
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
              </div>
            )}
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
              m.role === "user"
                ? "bg-primary text-primary-foreground rounded-tr-none"
                : "bg-muted/60 border border-border/50 text-foreground rounded-tl-none"
            }`}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-2">
            <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
              <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
            </div>
            <div className="bg-muted/60 border border-border/50 rounded-2xl rounded-tl-none px-4 py-3">
              <div className="flex gap-1.5 items-center h-4">
                {[0, 200, 400].map(d => (
                  <div key={d} className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: `${d}ms` }} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div className="flex gap-2 flex-wrap mb-3">
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { setInput(s); }}
              className="text-xs bg-muted/40 hover:bg-primary/10 border border-border/50 hover:border-primary/30 text-muted-foreground hover:text-primary rounded-full px-3 py-1.5 transition-all">
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2 mt-auto pt-3 border-t border-border/40">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Ask about this document…"
          className="min-h-[44px] max-h-24 resize-none text-sm"
          rows={1}
        />
        <Button size="icon" onClick={send} disabled={!input.trim() || loading} className="shrink-0 h-11 w-11">
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyze = useCallback(async (f: File) => {
    setFile(f);
    setResult(null);
    setError(null);
    setIsPending(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/documents/analyze", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? `Server error ${res.status}`); return; }
      setResult(data as AnalysisResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }, []);

  const reset = () => { setResult(null); setFile(null); setError(null); setIsPending(false); };

  const exportReport = () => {
    if (!result) return;
    const lines: string[] = [
      `NYAYAI LEGAL INTELLIGENCE REPORT`,
      `${"=".repeat(60)}`,
      `Document: ${result.documentType}`,
      `Confidence: ${Math.round(result.confidence * 100)}%`,
      `Risk Score: ${result.riskScore}/100 (${result.riskLevel.replace("_", " ").toUpperCase()})`,
      ``,
      `EXECUTIVE SUMMARY`,
      `-`.repeat(40),
      result.summary.documentOverview,
      ``,
      `Legal Issue: ${result.summary.legalIssue}`,
      `Key Parties: ${result.summary.keyParties}`,
      `Outcome: ${result.summary.outcome}`,
      ``,
      `CLAUSES ANALYZED`,
      `-`.repeat(40),
      ...result.clauses.map(c => [`• ${c.title} [${c.risk.toUpperCase()}]`, `  ${c.content}`, `  Risk: ${c.explanation}`, `  Legal Impact: ${c.legalImpact}`, `  Fix: ${c.recommendation}`, ``].join("\n")),
      `MISSING CLAUSES`,
      `-`.repeat(40),
      ...result.missingClauses.map(m => `• ${m.name}: ${m.riskIfAbsent}`),
      ``,
      `LEGAL REFERENCES`,
      `-`.repeat(40),
      ...result.legalReferences.map(r => `• ${r.citation}: ${r.relevance}`),
      ``,
      `RECOMMENDATIONS`,
      `-`.repeat(40),
      ...result.recommendations.map(r => `• [${r.priority.toUpperCase()}] ${r.action} — ${r.timeline}`),
      ``,
      `Generated by NyayAI | For informational purposes only | Not legal advice`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NyayAI_Analysis_${result.documentType.replace(/\s+/g, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TooltipProvider>
      <div className="max-w-7xl mx-auto p-5 h-full flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Scale className="w-6 h-6 text-primary" />
              Legal Intelligence Dashboard
            </h1>
            <p className="text-muted-foreground text-sm mt-1">AI-powered document analysis · Indian law grounded · Clause-level risk intelligence</p>
          </div>
          {(result || error) && (
            <div className="flex gap-2">
              {result && (
                <Button variant="outline" size="sm" onClick={exportReport} className="gap-2">
                  <Download className="w-3.5 h-3.5" />Export Report
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={reset} className="gap-2">
                <RefreshCw className="w-3.5 h-3.5" />New Analysis
              </Button>
            </div>
          )}
        </div>

        {/* Error */}
        {error && !isPending && (
          <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl p-4 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div><p className="font-medium">Analysis Failed</p><p className="text-red-400/80 mt-0.5">{error}</p></div>
          </div>
        )}

        {!result && !isPending && <UploadZone onFile={analyze} />}
        {isPending && file && <AnalysisSkeleton filename={file.name} />}

        {/* Results */}
        {result && !isPending && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 overflow-hidden min-h-0">
            {/* ── Left Panel ── */}
            <ScrollArea className="h-full">
              <div className="space-y-3 pr-1 pb-4">
                {/* Document card */}
                <Card className="bg-card/80 backdrop-blur border-border/60">
                  <CardContent className="p-4 text-center">
                    <div className="flex justify-center mb-3"><RiskGauge score={result.riskScore} level={result.riskLevel} /></div>
                    <Badge variant="outline" className="text-xs mb-2 max-w-full truncate">{result.documentType}</Badge>
                    <div className="mt-1">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>AI Confidence</span><span>{Math.round(result.confidence * 100)}%</span>
                      </div>
                      <Progress value={result.confidence * 100} className="h-1.5" />
                    </div>
                    {file && (
                      <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground bg-muted/30 rounded-lg px-2.5 py-1.5">
                        <FileText className="w-3 h-3 shrink-0" /><span className="truncate">{file.name}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Score Breakdown */}
                {result.scoreBreakdown.length > 0 && (
                  <Card className="bg-card/80 backdrop-blur border-border/60">
                    <CardHeader className="p-3 pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Risk Score Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0 space-y-2.5">
                      {result.scoreBreakdown.map((item, i) => (
                        <div key={i}>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-muted-foreground truncate flex-1 pr-2">{item.label}</span>
                            <span className={`font-semibold shrink-0 flex items-center gap-0.5 ${item.direction === "increase" ? "text-red-400" : "text-emerald-400"}`}>
                              {item.direction === "increase" ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              {item.direction === "increase" ? "+" : "-"}{item.points}
                            </span>
                          </div>
                          <div className="h-1 bg-muted/40 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-700 ${item.direction === "increase" ? "bg-red-500/60" : "bg-emerald-500/60"}`}
                              style={{ width: `${Math.min(100, (item.points / 56) * 100)}%` }} />
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* AI Consensus */}
                <Card className="bg-card/80 backdrop-blur border-border/60">
                  <CardHeader className="p-3 pb-2">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />Multi-Source AI Consensus
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 pt-0 space-y-2.5">
                    {[
                      { label: "Groq (Reasoning)", val: result.aiConsensus.groqConfidence, desc: "Clause analysis + risk scoring" },
                      { label: "Indian Kanoon", val: result.aiConsensus.kanoonConfidence, desc: "Case law references" },
                      { label: "eCourts", val: result.aiConsensus.ecourtConfidence, desc: "Procedural metadata" },
                    ].map(({ label, val, desc }) => (
                      <Tooltip key={label}>
                        <TooltipTrigger asChild>
                          <div className="cursor-default">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-muted-foreground">{label}</span>
                              <span className="font-semibold text-foreground">{val}%</span>
                            </div>
                            <Progress value={val} className="h-1.5" />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right"><p className="text-xs">{desc}</p></TooltipContent>
                      </Tooltip>
                    ))}
                    {result.aiConsensus.hasConflict && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-400 mt-1">
                        <AlertTriangle className="w-3 h-3" />Conflict detected between sources
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Redaction */}
                <Card className="bg-card/80 backdrop-blur border-border/60">
                  <CardHeader className="p-3 pb-2">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-primary" />Data Protection
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 pt-0 space-y-1.5">
                    {result.redactionDetails.total === 0 ? (
                      <p className="text-xs text-muted-foreground">No sensitive data detected</p>
                    ) : (
                      <>
                        <p className="text-xs text-muted-foreground mb-2">{result.redactionDetails.total} item{result.redactionDetails.total !== 1 ? "s" : ""} redacted before AI analysis</p>
                        {result.redactionDetails.types.map(t => (
                          <div key={t} className="flex items-center gap-1.5 text-xs text-emerald-400">
                            <CheckCircle className="w-3 h-3" />{t} redacted
                          </div>
                        ))}
                      </>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="text-xs text-muted-foreground/50 mt-2 cursor-default">Regex + pattern matching</p>
                      </TooltipTrigger>
                      <TooltipContent side="right"><p className="text-xs">Pattern-based PII redaction · Aadhaar · PAN · Phone · Email · PIN</p></TooltipContent>
                    </Tooltip>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>

            {/* ── Right: Tabs ── */}
            <div className="min-h-0 flex flex-col">
              <Tabs defaultValue="summary" className="flex-1 flex flex-col min-h-0">
                <TabsList className="shrink-0 bg-card/60 border border-border/60 mb-3 h-9">
                  <TabsTrigger value="summary" className="text-xs">Summary</TabsTrigger>
                  <TabsTrigger value="clauses" className="text-xs">
                    Clauses <Badge variant="secondary" className="ml-1.5 h-4 text-[10px]">{result.clauses.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="issues" className="text-xs">
                    Issues <Badge variant="secondary" className="ml-1.5 h-4 text-[10px]">{result.missingClauses.length + result.complianceIssues.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="recommendations" className="text-xs">
                    Actions <Badge variant="secondary" className="ml-1.5 h-4 text-[10px]">{result.recommendations.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="chat" className="text-xs gap-1">
                    <MessageSquare className="w-3 h-3" />Ask AI
                  </TabsTrigger>
                </TabsList>

                <div className="flex-1 min-h-0 overflow-hidden">
                  <ScrollArea className="h-full">

                    {/* SUMMARY TAB */}
                    <TabsContent value="summary" className="mt-0 pr-1 pb-4 space-y-4">
                      {/* Structured summary sections */}
                      {[
                        { icon: <FileText className="w-4 h-4 text-blue-400" />, label: "Document Overview", val: result.summary.documentOverview },
                        { icon: <Gavel className="w-4 h-4 text-purple-400" />, label: "Legal Issue", val: result.summary.legalIssue },
                        { icon: <Scale className="w-4 h-4 text-cyan-400" />, label: "Key Parties", val: result.summary.keyParties },
                        { icon: <CheckCircle className="w-4 h-4 text-emerald-400" />, label: "Outcome", val: result.summary.outcome },
                      ].filter(s => s.val && s.val !== "N/A").map(({ icon, label, val }) => (
                        <Card key={label} className="bg-card/60 border-border/50">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-2 mb-2">
                              {icon}<span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
                            </div>
                            <p className="text-sm leading-relaxed">{val}</p>
                          </CardContent>
                        </Card>
                      ))}

                      {result.summary.importantObservations.length > 0 && (
                        <Card className="bg-card/60 border-border/50">
                          <CardHeader className="p-4 pb-2">
                            <CardTitle className="text-sm flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-400" />Key Legal Observations
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 pt-1 space-y-2">
                            {result.summary.importantObservations.map((obs, i) => (
                              <div key={i} className="flex gap-2.5 text-sm text-muted-foreground">
                                <span className="text-primary/60 font-semibold shrink-0">{i + 1}.</span>
                                <span className="leading-relaxed">{obs}</span>
                              </div>
                            ))}
                          </CardContent>
                        </Card>
                      )}

                      {/* Legal References */}
                      {result.legalReferences.length > 0 && (
                        <Card className="bg-card/60 border-border/50">
                          <CardHeader className="p-4 pb-2">
                            <CardTitle className="text-sm flex items-center gap-2">
                              <BookOpen className="w-4 h-4 text-indigo-400" />Referenced Legal Sources
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 pt-1 space-y-3">
                            {result.legalReferences.map((ref, i) => (
                              <div key={i} className="border-l-2 border-primary/30 pl-3">
                                <p className="text-xs font-semibold text-primary">{ref.citation}</p>
                                {ref.relevance && <p className="text-xs text-muted-foreground mt-0.5">{ref.relevance}</p>}
                              </div>
                            ))}
                          </CardContent>
                        </Card>
                      )}
                    </TabsContent>

                    {/* CLAUSES TAB */}
                    <TabsContent value="clauses" className="mt-0 pr-1 pb-4">
                      <p className="text-xs text-muted-foreground mb-3">Click any clause to expand details, legal impact, and fix recommendations.</p>
                      <Accordion type="multiple" className="space-y-2">
                        {result.clauses.map((clause, i) => {
                          const meta = getRisk(clause.risk);
                          return (
                            <AccordionItem key={i} value={String(i)}
                              className={`border rounded-xl overflow-hidden ${meta.bg} ${meta.border}`}>
                              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-white/5 transition-colors [&[data-state=open]>svg]:rotate-180">
                                <div className="flex items-center gap-3 flex-1 text-left">
                                  <Badge className={`text-[10px] border shrink-0 ${meta.badge}`}>{meta.label}</Badge>
                                  <span className="font-medium text-sm">{clause.title}</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="px-4 pb-4 pt-0">
                                <div className="space-y-3 text-sm mt-1">
                                  <div className="bg-background/40 rounded-lg p-3 border border-border/30">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Clause Content</p>
                                    <p className="text-muted-foreground leading-relaxed">{clause.content}</p>
                                  </div>
                                  {clause.explanation && (
                                    <div className="bg-background/40 rounded-lg p-3 border border-border/30">
                                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Why {clause.risk === "safe" ? "This Is Safe" : "This Is Risky"}</p>
                                      <p className="text-muted-foreground leading-relaxed">{clause.explanation}</p>
                                    </div>
                                  )}
                                  {clause.legalImpact && (
                                    <div className="bg-background/40 rounded-lg p-3 border border-amber-500/20">
                                      <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide mb-1">Legal Impact</p>
                                      <p className="text-muted-foreground leading-relaxed">{clause.legalImpact}</p>
                                    </div>
                                  )}
                                  {clause.recommendation && (
                                    <div className="bg-primary/5 rounded-lg p-3 border border-primary/20">
                                      <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-1">Recommendation</p>
                                      <p className="text-muted-foreground leading-relaxed">{clause.recommendation}</p>
                                    </div>
                                  )}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          );
                        })}
                      </Accordion>
                    </TabsContent>

                    {/* ISSUES TAB */}
                    <TabsContent value="issues" className="mt-0 pr-1 pb-4 space-y-4">
                      {/* Missing Clauses */}
                      {result.missingClauses.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                            <XCircle className="w-4 h-4 text-red-400" />
                            Missing Clauses <span className="text-muted-foreground font-normal">({result.missingClauses.length})</span>
                          </h3>
                          <div className="space-y-3">
                            {result.missingClauses.map((m, i) => (
                              <Card key={i} className="bg-red-500/5 border-red-500/20">
                                <CardContent className="p-4">
                                  <div className="flex items-start justify-between gap-2 mb-2">
                                    <h4 className="font-semibold text-sm text-red-300">{m.name}</h4>
                                    <Badge className="text-[10px] bg-red-500/15 text-red-400 border-red-500/30 border shrink-0">ABSENT</Badge>
                                  </div>
                                  {m.importance && (
                                    <div className="mb-2">
                                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Why Important: </span>
                                      <span className="text-xs text-muted-foreground">{m.importance}</span>
                                    </div>
                                  )}
                                  {m.riskIfAbsent && (
                                    <div className="mb-2">
                                      <span className="text-xs font-semibold text-red-400/80 uppercase tracking-wide">Risk if Absent: </span>
                                      <span className="text-xs text-muted-foreground">{m.riskIfAbsent}</span>
                                    </div>
                                  )}
                                  {m.suggestion && (
                                    <div className="bg-primary/5 rounded p-2 border border-primary/15 mt-2">
                                      <p className="text-xs font-semibold text-primary mb-0.5">Suggested Language</p>
                                      <p className="text-xs text-muted-foreground italic">{m.suggestion}</p>
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Compliance Issues */}
                      {result.complianceIssues.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-orange-400" />
                            Compliance Issues <span className="text-muted-foreground font-normal">({result.complianceIssues.length})</span>
                          </h3>
                          <div className="space-y-2">
                            {result.complianceIssues.map((issue, i) => (
                              <div key={i} className="flex gap-3 bg-orange-500/5 border border-orange-500/20 rounded-xl p-3">
                                <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                                <p className="text-sm text-muted-foreground leading-relaxed">{issue}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </TabsContent>

                    {/* RECOMMENDATIONS TAB */}
                    <TabsContent value="recommendations" className="mt-0 pr-1 pb-4">
                      <p className="text-xs text-muted-foreground mb-3">Prioritized action items based on identified risks and gaps.</p>
                      <div className="space-y-3">
                        {result.recommendations.map((rec, i) => {
                          const pm = getPriority(rec.priority);
                          return (
                            <Card key={i} className="bg-card/60 border-border/50 hover:border-primary/30 transition-colors">
                              <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                  <div className="w-7 h-7 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                                    <span className="text-xs font-bold text-primary">{i + 1}</span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium leading-snug mb-2">{rec.action}</p>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <Badge className={`text-[10px] border ${pm.cls}`}>{pm.label} PRIORITY</Badge>
                                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        <CheckCircle className="w-3 h-3" />{rec.timeline}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    </TabsContent>

                    {/* CHAT TAB */}
                    <TabsContent value="chat" className="mt-0 pr-1 pb-4">
                      <Card className="bg-card/60 border-border/50">
                        <CardHeader className="p-4 pb-3">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-primary" />
                            Chat with this Document
                          </CardTitle>
                          <p className="text-xs text-muted-foreground">Ask about clauses, risks, legal implications, or how to improve this document.</p>
                        </CardHeader>
                        <CardContent className="p-4 pt-0">
                          <ChatPanel analysisResult={result} />
                        </CardContent>
                      </Card>
                    </TabsContent>

                  </ScrollArea>
                </div>
              </Tabs>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
