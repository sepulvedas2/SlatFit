import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/AuthContext";

const DEFAULT_PLANS = [
  {
    key: "monthly",
    label: "Mensal",
    intervalLabel: "Renovação mensal",
    unitAmount: 2990,
    currency: "brl",
    highlight: false,
  },
  {
    key: "semester",
    label: "Semestral",
    intervalLabel: "Renovação a cada 6 meses",
    unitAmount: 16146,
    currency: "brl",
    highlight: true,
  },
  {
    key: "annual",
    label: "Anual",
    intervalLabel: "Renovação anual",
    unitAmount: 28704,
    currency: "brl",
    highlight: false,
  },
];

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDate(value) {
  if (!value) return "indisponivel";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatPrice(unitAmount, currency = "brl") {
  if (typeof unitAmount !== "number") return null;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: String(currency || "brl").toUpperCase(),
  }).format(unitAmount / 100);
}

export default function Subscription() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { logout } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState("semester");
  const [notice, setNotice] = useState("");
  const [checkoutLocked, setCheckoutLocked] = useState(false);
  const handledReturn = useRef(false);

  const plansQuery = useQuery({
    queryKey: ["billing", "plans"],
    queryFn: api.billing.getPlans,
    retry: false,
  });

  const subscriptionQuery = useQuery({
    queryKey: ["billing", "subscription"],
    queryFn: api.billing.getSubscription,
    retry: false,
  });
  const refetchSubscription = subscriptionQuery.refetch;

  const plans = useMemo(() => {
    const remote = plansQuery.data?.plans;
    if (Array.isArray(remote) && remote.length > 0) {
      return remote.map((plan) => {
        const fallback = DEFAULT_PLANS.find((candidate) => candidate.key === plan.key);
        return {
          ...fallback,
          ...plan,
          unitAmount: typeof plan.unitAmount === "number" ? plan.unitAmount : fallback?.unitAmount,
          currency: plan.currency || fallback?.currency,
          highlight: plan.key === "semester",
        };
      });
    }
    return DEFAULT_PLANS;
  }, [plansQuery.data]);

  const subscription = subscriptionQuery.data;
  const hasAccess = subscription?.hasAccess === true;
  const isOwner = subscription?.accessType === "owner";

  const createCheckoutMutation = useMutation({
    mutationFn: api.billing.createCheckoutSession,
    onSuccess: (result) => {
      if (result?.subscription?.hasAccess) {
        queryClient.setQueryData(["billing", "subscription"], result.subscription);
        navigate("/Dashboard", { replace: true });
        return;
      }
      if (result?.url) {
        // Leave the app for the hosted Stripe Checkout page.
        window.location.assign(result.url);
        return;
      }
      setCheckoutLocked(false);
    },
    onError: () => setCheckoutLocked(false),
  });

  const portalMutation = useMutation({
    mutationFn: api.billing.createPortalSession,
    onSuccess: (result) => {
      if (result?.url) window.location.assign(result.url);
    },
    onError: (error) => {
      setNotice(error?.message || 'Nao foi possivel abrir o portal de cobranca.');
    },
  });

  const refundMutation = useMutation({
    mutationFn: api.billing.requestRefund,
    onSuccess: async (result) => {
      queryClient.setQueryData(["billing", "subscription"], result?.subscription ?? null);
      await subscriptionQuery.refetch();
      setNotice("Reembolso solicitado. Seu acesso foi encerrado.");
    },
  });

  const refreshUntilPaid = async (sessionId) => {
    setNotice("Pagamento confirmado. Liberando seu acesso.");
    for (let attempt = 0; attempt < 8; attempt += 1) {
      let data = null;
      if (sessionId) {
        // Pull the result straight from Stripe in case the webhook is slow.
        data = await api.billing.syncCheckout(sessionId).catch(() => null);
      }
      if (!data?.hasAccess) {
        data = (await refetchSubscription()).data;
      }
      if (data?.hasAccess) {
        queryClient.setQueryData(["billing", "subscription"], data);
        navigate("/Dashboard", { replace: true });
        return;
      }
      await delay(1500);
    }
    setNotice("Pagamento enviado. Se o acesso nao liberar em instantes, atualize a pagina.");
  };

  useEffect(() => {
    if (handledReturn.current) return;
    const payment = searchParams.get("payment");
    if (payment === "return") {
      handledReturn.current = true;
      refreshUntilPaid(searchParams.get("session_id"));
    } else if (payment === "cancel") {
      handledReturn.current = true;
      setNotice("Pagamento cancelado. Você pode escolher um plano e tentar novamente.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Back from Stripe can restore this page from the browser cache, still locked.
  const resetCheckout = createCheckoutMutation.reset;
  useEffect(() => {
    const unlock = (event) => {
      if (!event.persisted) return;
      setCheckoutLocked(false);
      resetCheckout();
    };
    window.addEventListener("pageshow", unlock);
    return () => window.removeEventListener("pageshow", unlock);
  }, [resetCheckout]);

  const startCheckout = (planKey) => {
    if (checkoutLocked || createCheckoutMutation.isPending) return;
    setCheckoutLocked(true);
    setSelectedPlan(planKey);
    createCheckoutMutation.mutate(planKey);
  };

  // With access: back to the app. Without access the app is locked behind this
  // page, so "back" means leaving the account and returning to the login screen.
  const handleBack = async () => {
    if (hasAccess) {
      navigate("/Dashboard");
      return;
    }
    await logout();
    navigate("/", { replace: true });
  };

  const selectedPlanDetails = plans.find((plan) => plan.key === selectedPlan);
  const selectedPlanLabel = selectedPlanDetails?.label ?? "Selecionado";
  const selectedPlanPrice = formatPrice(
    selectedPlanDetails?.unitAmount,
    selectedPlanDetails?.currency,
  );

  return (
    <div className="min-h-screen px-4 py-8 text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex w-fit items-center gap-2 rounded-lg px-2 py-1 -ml-2 text-sm font-semibold text-[#CEEDB2] transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {hasAccess ? "Voltar" : "Voltar para o login"}
          </button>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#CEF17B]/30 px-3 py-1 text-sm text-[#CEF17B]">
            <Crown className="h-4 w-4" />
            SlatFit Premium
          </div>
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-3xl font-bold md:text-4xl">Escolha seu plano</h1>
              <p className="mt-2 max-w-2xl text-sm text-[#CEEDB2] md:text-base">
                Entre na sua conta, assine com pagamento protegido pela Stripe e acesse o app completo.
              </p>
            </div>
            {hasAccess && (
              <Button
                onClick={() => navigate("/Dashboard")}
                className="h-11 rounded-lg bg-[#CEF17B] font-bold text-[#080626] hover:bg-[#ddff91]"
              >
                Ir para o Dashboard
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {notice && (
          <div className="rounded-lg border border-[#CEF17B]/30 bg-[#CEF17B]/10 px-4 py-3 text-sm text-[#F3FFD5]">
            {notice}
          </div>
        )}

        {plansQuery.error && (
          <div className="rounded-lg border border-yellow-300/30 bg-yellow-300/10 px-4 py-3 text-sm text-yellow-100">
            Nao foi possivel carregar os planos do servidor.
          </div>
        )}

        {hasAccess ? (
          <Card className="border-[#CEF17B]/25 bg-white/95 p-6 text-[#0F1C1B]">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0B3936]">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  Acesso ativo
                </div>
                <h2 className="text-2xl font-bold">Seu SlatFit esta liberado</h2>
                <p className="mt-2 text-sm text-gray-600">
                  {isOwner ? "Acesso de sócio-proprietário, sem cobrança Stripe." : `Plano ${subscription?.plan ?? "ativo"} ate ${formatDate(subscription?.currentPeriodEnd)}.`}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                {!isOwner && <Button
                  variant="outline"
                  onClick={() => portalMutation.mutate()}
                  disabled={portalMutation.isPending}
                  className="h-11 rounded-lg border-[#0B3936]/20"
                >
                  {portalMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="mr-2 h-4 w-4" aria-hidden="true" />
                  )}
                  {portalMutation.isPending ? 'Abrindo...' : 'Gerenciar'}
                </Button>}
                {!isOwner && subscription?.refundEligible && (
                  <Button
                    variant="outline"
                    onClick={() => refundMutation.mutate()}
                    disabled={refundMutation.isPending}
                    className="h-11 rounded-lg border-red-200 text-red-700 hover:bg-red-50"
                  >
                    {refundMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCcw className="mr-2 h-4 w-4" />
                    )}
                    Reembolsar
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_0.95fr]">
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1">
              {plans.map((plan) => {
                const selected = selectedPlan === plan.key;
                const available = plan.available !== false;
                const priceLabel = formatPrice(plan.unitAmount, plan.currency);
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setSelectedPlan(plan.key)}
                    className={`rounded-lg border p-5 text-left transition ${
                      selected
                        ? "border-[#CEF17B] bg-[#CEF17B]/15"
                        : "border-white/15 bg-white/10 hover:border-[#CEF17B]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-xl font-bold">{plan.label}</h2>
                          {plan.highlight && (
                            <span className="rounded-full bg-[#CEF17B] px-2 py-0.5 text-xs font-bold text-[#080626]">
                              Popular
                            </span>
                          )}
                        </div>
                        {priceLabel && (
                          <p className="mt-3 text-2xl font-bold">{priceLabel}</p>
                        )}
                        <p className="mt-1 text-sm text-[#CEEDB2]">{plan.intervalLabel}</p>
                      </div>
                      <CalendarClock className="h-5 w-5 text-[#CEF17B]" />
                    </div>
                    {!available && (
                      <p className="mt-4 text-xs text-yellow-100">
                        Configure este preco no backend para habilitar.
                      </p>
                    )}
                    <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-[#CEF17B]">
                      <ShieldCheck className="h-4 w-4" />
                      Pagamento tokenizado
                    </div>
                  </button>
                );
              })}
            </div>

            <Card className="border-[#CEF17B]/25 bg-white/95 p-6 text-[#0F1C1B]">
              <div className="mb-5">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#0B3936]/70">
                  Plano {selectedPlanLabel}
                </p>
                <h2 className="mt-1 text-2xl font-bold">Finalizar assinatura</h2>
                {selectedPlanPrice && (
                  <p className="mt-2 text-xl font-bold text-[#0B3936]">{selectedPlanPrice}</p>
                )}
                <p className="mt-2 text-sm text-gray-600">
                  Reembolso automático disponível por 7 dias após a compra.
                </p>
              </div>

              {createCheckoutMutation.error && (
                <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {createCheckoutMutation.error.message}
                </div>
              )}

              <Button
                onClick={() => startCheckout(selectedPlan)}
                disabled={checkoutLocked || createCheckoutMutation.isPending}
                className="h-12 w-full rounded-lg bg-[#0B3936] font-bold text-white hover:bg-[#114b47] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checkoutLocked || createCheckoutMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Abrindo pagamento seguro
                  </>
                ) : (
                  <>
                    Ir para o pagamento
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              <p className="mt-3 text-center text-xs text-gray-500">
                Você será redirecionado para a página segura da Stripe.
              </p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
