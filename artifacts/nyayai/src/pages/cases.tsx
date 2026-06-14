import { useState } from "react";
import { Plus, Edit2, Trash2, Calendar, FileText, Loader2 } from "lucide-react";
import { useListCases, useCreateCase, useUpdateCase, useDeleteCase, getListCasesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const STATUSES = ['draft', 'sent', 'waiting', 'filed', 'resolved'];

export default function Cases() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<any>(null);
  const [formData, setFormData] = useState({ title: "", type: "", status: "draft", deadline: "" });

  const queryClient = useQueryClient();
  const { data: cases, isLoading } = useListCases();
  const createCase = useCreateCase();
  const updateCase = useUpdateCase();
  const deleteCase = useDeleteCase();

  const handleSave = () => {
    if (!formData.title || !formData.type) return;

    if (editingCase) {
      updateCase.mutate(
        { id: editingCase.id, data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
            setIsDialogOpen(false);
          }
        }
      );
    } else {
      createCase.mutate(
        { data: { ...formData, status: formData.status as any } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
            setIsDialogOpen(false);
          }
        }
      );
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this case?")) {
      deleteCase.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
        }
      });
    }
  };

  const openNew = () => {
    setEditingCase(null);
    setFormData({ title: "", type: "", status: "draft", deadline: "" });
    setIsDialogOpen(true);
  };

  const openEdit = (c: any) => {
    setEditingCase(c);
    setFormData({ title: c.title, type: c.type, status: c.status, deadline: c.deadline || "" });
    setIsDialogOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
      case 'sent': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'waiting': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'filed': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'resolved': return 'bg-green-500/20 text-green-400 border-green-500/30';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 h-full flex flex-col">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Case Tracker</h1>
          <p className="text-muted-foreground">Manage your legal pipeline from drafting to resolution.</p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" /> New Case</Button>
          </DialogTrigger>
          <DialogContent className="bg-card text-card-foreground border-border">
            <DialogHeader>
              <DialogTitle>{editingCase ? "Edit Case" : "New Case"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. Acme Corp NDA" />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Input value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} placeholder="e.g. Contract, Litigation" />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={formData.status} onValueChange={v => setFormData({...formData, status: v})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Deadline (Optional)</Label>
                <Input type="date" value={formData.deadline} onChange={e => setFormData({...formData, deadline: e.target.value})} />
              </div>
              <Button className="w-full mt-4" onClick={handleSave} disabled={createCase.isPending || updateCase.isPending}>
                {(createCase.isPending || updateCase.isPending) ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Case
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="flex-1 space-y-4 overflow-y-auto pb-6">
          {cases?.length === 0 ? (
            <div className="text-center py-20 bg-muted/10 rounded-xl border border-dashed border-border">
              <p className="text-muted-foreground">No cases found. Create one to get started.</p>
            </div>
          ) : (
            cases?.map((c) => (
              <Card key={c.id} className="bg-card hover:bg-muted/30 transition-colors group border-border/50">
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold text-lg">{c.title}</h3>
                      <Badge variant="outline" className={`${getStatusColor(c.status)} capitalize px-2 py-0.5 border`}>
                        {c.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <FileText className="w-4 h-4" />
                        {c.type}
                      </div>
                      {c.deadline && (
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(c.deadline).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    {/* Pipeline visual */}
                    <div className="hidden lg:flex items-center gap-1">
                      {STATUSES.map((s, i) => (
                        <div key={s} className="flex items-center">
                          <div className={`w-2.5 h-2.5 rounded-full ${
                            STATUSES.indexOf(c.status) >= i ? 'bg-primary' : 'bg-muted-foreground/30'
                          }`} title={s} />
                          {i < STATUSES.length - 1 && (
                            <div className={`w-4 h-[2px] ${
                              STATUSES.indexOf(c.status) > i ? 'bg-primary' : 'bg-muted-foreground/30'
                            }`} />
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(c.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
