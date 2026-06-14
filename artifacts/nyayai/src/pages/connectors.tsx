import { RefreshCw, Activity, Server, Database, Globe } from "lucide-react";
import { useGetConnectorStatus, getGetConnectorStatusQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ICON_MAP: Record<string, any> = {
  "Groq (AI Engine)": Server,
  "Indian Kanoon": Database,
  "eCourts API": Globe
};

export default function Connectors() {
  const queryClient = useQueryClient();
  const { data: connectors, isLoading, isFetching } = useGetConnectorStatus();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getGetConnectorStatusQueryKey() });
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'online': return { color: 'bg-green-500', bg: 'bg-green-500/10', text: 'text-green-500', label: 'Operational' };
      case 'degraded': return { color: 'bg-yellow-500', bg: 'bg-yellow-500/10', text: 'text-yellow-500', label: 'Degraded' };
      case 'offline': return { color: 'bg-red-500', bg: 'bg-red-500/10', text: 'text-red-500', label: 'Offline' };
      default: return { color: 'bg-gray-500', bg: 'bg-gray-500/10', text: 'text-gray-500', label: 'Unknown' };
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">System Status</h1>
          <p className="text-muted-foreground">Monitor real-time health of external legal and AI integrations.</p>
        </div>
        <Button onClick={handleRefresh} disabled={isFetching} variant="outline">
          <RefreshCw className={`w-4 h-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          Test All Connections
        </Button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => (
            <Card key={i} className="animate-pulse bg-muted/50 border-border/50 min-h-[200px]"></Card>
          ))
        ) : (
          connectors?.map((conn) => {
            const Icon = ICON_MAP[conn.name] || Activity;
            const display = getStatusDisplay(conn.status);
            
            return (
              <Card key={conn.name} className="bg-card border-border/50 relative overflow-hidden group">
                <div className={`absolute top-0 left-0 w-full h-1 ${display.color}`} />
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 rounded-xl bg-muted/50 flex items-center justify-center border border-border/50">
                      <Icon className="w-6 h-6 text-foreground" />
                    </div>
                    <Badge variant="outline" className={`${display.bg} ${display.text} border-transparent`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${display.color} mr-2`} />
                      {display.label}
                    </Badge>
                  </div>
                  
                  <h3 className="text-xl font-semibold mb-1">{conn.name}</h3>
                  <p className="text-sm text-muted-foreground mb-6 h-10">{conn.message}</p>
                  
                  <div className="flex justify-between items-center pt-4 border-t border-border/50">
                    <div className="flex flex-col">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Latency</span>
                      <span className="font-mono text-sm">{conn.latency ? `${conn.latency}ms` : '--'}</span>
                    </div>
                    <Button variant="ghost" size="sm" className="text-xs h-8" onClick={handleRefresh} disabled={isFetching}>
                      Test Ping
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
