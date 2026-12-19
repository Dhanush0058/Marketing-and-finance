"use client";

import { useState } from "react";
import { Check, Sparkles, X, CheckCircle2 } from "lucide-react";
import { PricingPlan, SiteContent } from "@/lib/cms/schema";

interface PricingSectionProps {
  pricing: SiteContent["pricing"];
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function PricingSection({ pricing }: PricingSectionProps) {
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          service: `Subscription: ${selectedPlan.name} (${pricing.currency}${formatPrice(selectedPlan.price)}/${selectedPlan.period})`,
          message: `Requesting onboarding for the ${selectedPlan.name} plan at ${pricing.currency}${formatPrice(selectedPlan.price)}/${selectedPlan.period}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Could not submit subscription request.");
      } else {
        setSubmittedMsg(
          `Onboarding request received for ${selectedPlan.name}. Check ${email} for activation steps.`
        );
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function closeModal() {
    setSelectedPlan(null);
    setSubmittedMsg(null);
    setErrorMsg(null);
    setName("");
    setEmail("");
  }

  return (
    <section id="pricing" className="bg-white py-20 text-slate-900 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
            Pricing Plans
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            {pricing.heading}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
            {pricing.subheading}
          </p>
        </div>

        <div className="mt-14 grid gap-7 lg:grid-cols-3 lg:items-stretch">
          {pricing.plans.map((plan) => {
            const isHighlighted = Boolean(plan.highlighted);
            return (
              <div
                key={plan.id}
                data-plan-id={plan.id}
                className={`relative flex flex-col justify-between rounded-3xl p-7 transition-all duration-300 ${
                  isHighlighted
                    ? "bg-gradient-to-b from-orange-600 to-orange-700 text-white shadow-2xl shadow-orange-600/25 ring-2 ring-orange-500 lg:-translate-y-2"
                    : "border border-orange-100 bg-white text-slate-900 shadow-sm hover:border-orange-300 hover:shadow-lg"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold">
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                          isHighlighted
                            ? "bg-white/20 text-white ring-1 ring-white/30"
                            : "bg-orange-50 text-orange-700"
                        }`}
                      >
                        {isHighlighted && (
                          <Sparkles className="h-3 w-3 text-orange-100" />
                        )}
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-2.5 text-sm leading-relaxed ${
                      isHighlighted ? "text-orange-50" : "text-slate-600"
                    }`}
                  >
                    {plan.description}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1.5 border-b pb-6 border-current/15">
                    <span className="font-mono text-4xl font-extrabold tracking-tight">
                      {pricing.currency}
                      {formatPrice(plan.price)}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        isHighlighted ? "text-orange-100" : "text-slate-500"
                      }`}
                    >
                      /{plan.period}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-sm"
                      >
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isHighlighted ? "text-white" : "text-orange-600"
                          }`}
                        />
                        <span
                          className={
                            isHighlighted ? "text-orange-50" : "text-slate-700"
                          }
                        >
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPlan(plan)}
                  className={`mt-8 w-full rounded-xl px-5 py-3.5 text-sm font-semibold transition cursor-pointer ${
                    isHighlighted
                      ? "bg-white text-orange-700 shadow-lg hover:bg-orange-50"
                      : "bg-orange-600 text-white hover:bg-orange-500"
                  }`}
                >
                  {plan.ctaText}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subscription Modal */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subscribe-modal-title"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-orange-200 bg-white p-6 text-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={closeModal}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-orange-50 hover:text-orange-700"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-700">
              {selectedPlan.name} Plan
            </span>
            <h3
              id="subscribe-modal-title"
              className="mt-3 font-display text-xl font-bold text-slate-950"
            >
              Start your {selectedPlan.name} membership
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Selected rate:{" "}
              <span className="font-mono font-bold text-orange-600">
                {pricing.currency}
                {formatPrice(selectedPlan.price)}/{selectedPlan.period}
              </span>
            </p>

            {submittedMsg ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <p>{submittedMsg}</p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-4 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Work or Personal Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aarav@company.in"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                {errorMsg && (
                  <p className="text-xs text-rose-600">{errorMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-orange-600 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:bg-orange-500 disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? "Submitting..."
                    : `Confirm ${selectedPlan.name} Plan`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
