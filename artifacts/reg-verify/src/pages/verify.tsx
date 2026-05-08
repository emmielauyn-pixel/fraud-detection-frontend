import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ShieldAlert, Loader2, Plus, Trash2, Link } from "lucide-react";
import { useVerifyRegistration, getListSubmissionsQueryKey, getGetVerificationStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { resultStore } from "@/lib/resultStore";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email format"),
  phone: z.string().optional(),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  profileUrl: z.string().url("Must be a valid URL (e.g. https://linkedin.com/in/…)").optional().or(z.literal("")),
  customAnswers: z.array(z.object({
    question: z.string().min(1, "Question is required"),
    answer: z.string()
  }))
});

export default function VerifyPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      jobTitle: "",
      profileUrl: "",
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
      phone: data.phone?.trim() || undefined,
      company: data.company?.trim() || undefined,
      jobTitle: data.jobTitle?.trim() || undefined,
      profileUrl: data.profileUrl?.trim() || undefined,
      submittedAt: new Date().toISOString()
    };

    verifyMutation.mutate({ data: payload }, {
      onSuccess: (res) => {
        resultStore.set(res, payload);
        queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetVerificationStatsQueryKey() });
        setLocation("/results");
      },
      onError: (err) => {
        const isCorsOrNetwork = err instanceof TypeError || (err as { name?: string })?.name === "TypeError";
        toast({
          title: isCorsOrNetwork ? "Backend Unreachable" : "Verification Failed",
          description: isCorsOrNetwork
            ? "Could not connect to the screening service. The backend may be offline or blocking cross-origin requests. Please try again later."
            : "An error occurred while screening this registration. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Registration Screening</h1>
        <p className="text-muted-foreground mt-2">Enter registration details to run fraud risk analysis.</p>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-lg tracking-tight">Applicant Details</CardTitle>
          <CardDescription>Name and email are required. Phone, company, and job title are optional — leave blank if not available.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" data-testid="form-verify">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Jane Doe" data-testid="input-name" {...field} />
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
                        <Input type="email" placeholder="jane@company.com" data-testid="input-email" {...field} />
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
                      <FormLabel className="flex items-center gap-1.5">
                        Phone Number
                        <span className="text-[10px] font-normal text-muted-foreground border border-border rounded px-1 py-0.5 leading-none">optional</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="+1 555 0123" data-testid="input-phone" {...field} />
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
                      <FormLabel className="flex items-center gap-1.5">
                        Company
                        <span className="text-[10px] font-normal text-muted-foreground border border-border rounded px-1 py-0.5 leading-none">optional</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Acme Corp" data-testid="input-company" {...field} />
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
                    <FormLabel className="flex items-center gap-1.5">
                      Job Title
                      <span className="text-[10px] font-normal text-muted-foreground border border-border rounded px-1 py-0.5 leading-none">optional</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Director of Engineering" data-testid="input-job-title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="profileUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      <Link className="h-3.5 w-3.5 text-muted-foreground" />
                      Profile Link
                      <span className="text-[10px] font-normal text-muted-foreground border border-border rounded px-1 py-0.5 leading-none">optional</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="https://linkedin.com/in/username" data-testid="input-profile-url" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-medium text-foreground">Free-Text Questions</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Custom questions and answers submitted with the registration.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => append({ question: "", answer: "" })}
                    className="h-8"
                    data-testid="button-add-question"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Question
                  </Button>
                </div>
                {fields.map((field, index) => (
                  <div key={field.id} className="border border-border rounded-md bg-muted/10 overflow-hidden group" data-testid={`card-question-${index}`}>
                    {/* Question — editable inline label */}
                    <FormField
                      control={form.control}
                      name={`customAnswers.${index}.question`}
                      render={({ field }) => (
                        <FormItem className="m-0">
                          <FormControl>
                            <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground select-none shrink-0">Q</span>
                              <input
                                {...field}
                                placeholder="Type your question here…"
                                className="flex-1 bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground/50 outline-none border-none focus:ring-0 min-w-0"
                                data-testid={`input-question-${index}`}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => remove(index)}
                                className="h-6 w-6 shrink-0 text-muted-foreground/40 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                data-testid={`button-remove-question-${index}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </FormControl>
                          <FormMessage className="px-3 pb-1 text-xs" />
                        </FormItem>
                      )}
                    />
                    {/* Divider */}
                    <div className="mx-3 border-t border-border/50" />
                    {/* Answer */}
                    <FormField
                      control={form.control}
                      name={`customAnswers.${index}.answer`}
                      render={({ field }) => (
                        <FormItem className="m-0">
                          <FormControl>
                            <div className="flex items-start gap-2 px-3 pt-2 pb-3">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground select-none shrink-0 mt-1.5">A</span>
                              <Textarea
                                {...field}
                                placeholder="Type the answer here…"
                                className="flex-1 min-h-[72px] bg-transparent border-none shadow-none resize-none p-0 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:ring-0"
                                data-testid={`input-answer-${index}`}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="px-3 pb-2 text-xs" />
                        </FormItem>
                      )}
                    />
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  className="w-full h-12 text-base font-semibold"
                  disabled={verifyMutation.isPending}
                  data-testid="button-submit"
                >
                  {verifyMutation.isPending
                    ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Analyzing signals...</>
                    : <><ShieldAlert className="mr-2 h-5 w-5" /> Run Fraud Screening</>
                  }
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
