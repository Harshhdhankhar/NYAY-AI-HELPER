import { Link, useLocation } from "wouter";
import { Scale, FileText, FileSearch, Briefcase, Activity, ShieldCheck, Zap } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const navItems = [
  { name: "Home", href: "/", icon: ShieldCheck },
  { name: "AI Advisor", href: "/advisor", icon: Zap },
  { name: "Documents", href: "/documents", icon: FileText },
  { name: "Analyzer", href: "/analyzer", icon: FileSearch },
  { name: "Cases", href: "/cases", icon: Briefcase },
  { name: "Connectors", href: "/connectors", icon: Activity },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border/50 bg-card z-10 relative shadow-2xl">
        <div className="h-16 flex items-center px-6 border-b border-border/50">
          <Scale className="w-6 h-6 text-primary mr-3" />
          <span className="text-xl font-bold tracking-tight">NyayAI</span>
          <div className="ml-auto bg-primary/20 text-primary text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded">
            Demo
          </div>
        </div>
        
        <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = location === item.href;
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-all duration-200 ${
                  active 
                    ? "bg-primary/10 text-primary font-medium shadow-[inset_2px_0_0_0_hsl(var(--primary))]" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <item.icon className={`w-5 h-5 ${active ? "text-primary" : ""}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-border/50 bg-muted/20">
          <p className="text-[10px] text-muted-foreground leading-tight text-center">
            This platform provides legal drafting assistance and legal guidance for informational purposes only. It does not replace professional legal advice.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Mobile Header */}
        <header className="md:hidden h-14 flex items-center justify-between px-4 border-b border-border/50 bg-card z-10">
          <div className="flex items-center">
            <Scale className="w-5 h-5 text-primary mr-2" />
            <span className="font-bold">NyayAI</span>
          </div>
          <div className="bg-primary/20 text-primary text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded">
            Demo
          </div>
        </header>
        
        {/* Page Content */}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
        
        {/* Mobile Navigation */}
        <nav className="md:hidden flex items-center justify-around h-16 border-t border-border/50 bg-card px-2 pb-safe z-10">
          {navItems.map((item) => {
            const active = location === item.href;
            return (
              <Tooltip key={item.href} delayDuration={0}>
                <TooltipTrigger asChild>
                  <Link 
                    href={item.href}
                    className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
                      active ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="text-[9px] font-medium">{item.name}</span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="top">{item.name}</TooltipContent>
              </Tooltip>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
