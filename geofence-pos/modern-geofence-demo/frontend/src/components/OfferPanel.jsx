export default function OfferPanel({ recommendation }) {
  if (!recommendation) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h3 className="text-base font-semibold text-slate-900">AI Recommendation</h3>
        <p className="mt-3 text-sm text-slate-500">No recommendation yet. Trigger demo or live event.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
      <h3 className="text-base font-semibold text-slate-900">AI Recommendation</h3>
      <p className="mt-3 text-sm text-slate-600">
        Store: <span className="font-semibold text-slate-900">{recommendation.store_name}</span>
      </p>
      <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
        {recommendation.recommended_offer?.message}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Dynamic Discount: {recommendation.recommended_offer?.discount_percent}%
        </span>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          Demand: {recommendation.recent_demand}
        </span>
      </div>
    </div>
  );
}
