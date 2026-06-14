import { Link } from "wouter";
import { ArrowRight, Shield, Scale, FileText, CheckCircle, Search, Zap, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-col min-h-full">
      {/* Hero Section */}
      <section className="relative pt-24 pb-32 px-6 lg:px-8 flex flex-col items-center justify-center text-center overflow-hidden">
        {/* Background elements */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10 pointer-events-none"></div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted/50 border border-border text-sm text-muted-foreground mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
          Hackathon Prototype
        </div>

        <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tighter max-w-4xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100 fill-mode-both">
          <span className="text-transparent bg-clip-text bg-gradient-to-br from-foreground to-foreground/70">
            NyayAI — AI Legal
          </span>
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
            Assistant for India
          </span>
        </h1>

        <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-200 fill-mode-both leading-relaxed">
          Understand legal issues, generate legal documents, analyze risks, and get actionable legal guidance instantly. A quiet powerhouse for Indian law.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row gap-4 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300 fill-mode-both">
          <Link href="/advisor">
            <Button size="lg" className="w-full sm:w-auto text-base gap-2 bg-primary hover:bg-primary/90 text-primary-foreground border-0 shadow-[0_0_20px_rgba(var(--primary),0.3)]">
              Try AI Advisor <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Button size="lg" variant="outline" className="w-full sm:w-auto text-base" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>
            Explore Features
          </Button>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 px-6 lg:px-8 bg-card border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">Sophisticated Legal Intelligence</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">Built specifically for the complexities of the Indian legal system, combining deep knowledge with intuitive workflows.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, i) => (
              <div key={i} className="bg-background border border-border/50 rounded-xl p-6 hover:border-primary/50 transition-colors group">
                <div className="w-12 h-12 bg-muted rounded-lg flex items-center justify-center mb-6 group-hover:bg-primary/20 group-hover:text-primary transition-colors">
                  <feature.icon className="w-6 h-6 text-foreground group-hover:text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer / Disclaimer CTA */}
      <section className="py-24 px-6 lg:px-8 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to simplify your legal workflow?</h2>
          <Link href="/advisor">
            <Button size="lg" className="bg-white text-black hover:bg-gray-200 text-base font-semibold px-8">
              Launch Advisor
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

const features = [
  {
    title: "AI Legal Advisor",
    desc: "Chat natively in English, Hindi, or Hinglish. Get explanations, relevant acts, and actionable steps.",
    icon: Zap,
  },
  {
    title: "Document Generation",
    desc: "Draft NDAs, Service Agreements, and Bail Applications with intelligent form-filling and live previews.",
    icon: FileText,
  },
  {
    title: "Risk Analysis",
    desc: "Upload contracts to instantly identify high-risk clauses, compliance issues, and missing terms.",
    icon: Search,
  },
  {
    title: "Case Tracking",
    desc: "Manage your legal pipeline from draft to resolution with a clean, kanban-style interface.",
    icon: Briefcase,
  },
  {
    title: "Indian Kanoon Integration",
    desc: "Backed by direct integrations with authoritative sources for accurate Indian penal code references.",
    icon: Scale,
  },
  {
    title: "Privacy First",
    desc: "Sensitive information is automatically redacted before analysis to ensure absolute confidentiality.",
    icon: Shield,
  },
];
