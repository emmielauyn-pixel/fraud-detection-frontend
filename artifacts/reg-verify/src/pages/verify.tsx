import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ShieldCheck, ShieldAlert, ShieldBan, Loader2, Plus, Trash2 } from "lucide-react";
import { useVerifyRegistration, getListSubmissionsQueryKey, getGetVerificationStatsQueryKey } from "@workspace/api-client-react";
import type { VerificationResult } from "@workspace/api-client-react/src/generated/api.schemas";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email format"),
  phone: z.string().min(5, "Phone number required"),
  company: z.string().min(1, "Company required"),
  jobTitle: z.string().min(1, "Job title required"),
  customAnswers: z.array(z.object({
    question: z.string().min(1, "Question is required"),
    answer: z.string()
  }))
});

export default function VerifyPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<VerificationResult | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      jobTitle: "",
      customAnswers: [
        { question: "How did you hear about us?", answer: "" },
        { question: "What is your primary reason for registering?", answer: "" }
      ]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "customAnswers"
  });

  const verifyMutation = useVerifyRegistration();

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    const payload = {
      ...data,
      submittedAt: new Date().toISOString()
    };

    verifyMutation.mutate({ data: payload }, {
      onSuccess: (res) => {
        setResult(res);
        queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetVerificationStatsQueryKey() });
        toast({
          title: "Verification Complete",
          description: "The registration has been successfully screened."
        });
      },
      onError: (err) => {
        toast({
          title: "Verification Failed",
          description: err.error || "An error occurred during verification.",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
      <div className="xl:col-span-7">
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-2xl tracking-tight">Manual Verification</CardTitle>
            <CardDescription>Enter registration details to run fraud risk screening.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Jane Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="jane@company.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+1 555 0123" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="company"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company</FormLabel>
                        <FormControl>
                          <Input placeholder="Acme Corp" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="jobTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Title</FormLabel>
                      <FormControl>
                        <Input placeholder="Director of Engineering" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-foreground">Custom Questionnaire</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => append({ question: "", answer: "" })}
                      className="h-8"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Question
                    </Button>
                  </div>
                  {fields.map((field, index) => (
                    <div key={field.id} className="p-4 border border-border rounded-md bg-muted/20 relative group">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(index)}
                        className="absolute top-2 right-2 h-8 w-8 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <div className="space-y-4 pt-2">
                        <FormField
                          control={form.control}
                          name={`customAnswers.${index}.question`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">Question</FormLabel>
                              <FormControl>
                                <Input {...field} className="bg-background" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`customAnswers.${index}.answer`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">Answer</FormLabel>
                              <FormControl>
                                <Textarea {...field} className="min-h-[80px] bg-background" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Button type="submit" className="w-full" disabled={verifyMutation.isPending}>
                  {verifyMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldAlert className="mr-2 h-4 w-4" />}
                  Run Fraud Verification
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>

      <div className="xl:col-span-5">
        {!result && !verifyMutation.isPending && (
          <div className="h-full min-h-[400px] border border-dashed border-border rounded-lg flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
            <ShieldAlert className="h-12 w-12 mb-4 opacity-20" />
            <p>Submit a record to view the verification intelligence report here.</p>
          </div>
        )}

        {verifyMutation.isPending && (
          <div className="h-full min-h-[400px] border border-border rounded-lg flex flex-col items-center justify-center p-8 text-center">
            <Loader2 className="h-12 w-12 mb-4 text-primary animate-spin" />
            <p className="text-sm font-medium animate-pulse text-muted-foreground">Analyzing signals...</p>
          </div>
        )}

        {result && !verifyMutation.isPending && (
          <Card className="border-border sticky top-8 bg-card animate-in fade-in slide-in-from-bottom-4 duration-500">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-widest">Intelligence Report</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col items-center justify-center py-6">
                <div className={`relative flex items-center justify-center w-32 h-32 rounded-full border-4 ${
                  result.score <= 30 ? 'border-chart-1 text-chart-1' :
                  result.score <= 69 ? 'border-chart-2 text-chart-2' :
                  'border-chart-3 text-chart-3'
                }`}>
                  <span className="text-5xl font-bold tracking-tighter">{result.score}</span>
                </div>
                <div className="mt-6 flex items-center gap-2">
                  {result.decision === 'approve' && <ShieldCheck className="h-5 w-5 text-chart-1" />}
                  {result.decision === 'review' && <ShieldAlert className="h-5 w-5 text-chart-2" />}
                  {result.decision === 'reject' && <ShieldBan className="h-5 w-5 text-chart-3" />}
                  <span className={`text-xl font-bold uppercase tracking-widest ${
                    result.decision === 'approve' ? 'text-chart-1' :
                    result.decision === 'review' ? 'text-chart-2' :
                    'text-chart-3'
                  }`}>
                    {result.decision}
                  </span>
                </div>
                <p className="mt-4 text-center text-sm text-muted-foreground max-w-[280px]">
                  {result.explanation}
                </p>
              </div>

              {result.signals.length > 0 && (
                <div className="pt-4 border-t border-border">
                  <h4 className="text-xs font-semibold uppercase tracking-wider mb-4 text-muted-foreground">Detected Signals</h4>
                  <div className="space-y-3">
                    {result.signals.map((signal, idx) => (
                      <div key={idx} className="flex items-start justify-between p-3 rounded bg-muted/30 border border-border/50 animate-in fade-in slide-in-from-right-4" style={{ animationDelay: `${idx * 100}ms`, animationFillMode: 'backwards' }}>
                        <div className="space-y-1">
                          <p className="text-sm font-medium leading-none">{signal.label}</p>
                          <p className="text-xs text-muted-foreground font-mono">{signal.code}</p>
                        </div>
                        <Badge variant="outline" className={`ml-2 text-[10px] uppercase border-transparent ${
                          signal.severity === 'high' ? 'bg-chart-3/20 text-chart-3' :
                          signal.severity === 'medium' ? 'bg-chart-2/20 text-chart-2' :
                          'bg-muted text-muted-foreground'
                        }`}>
                          {signal.severity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
