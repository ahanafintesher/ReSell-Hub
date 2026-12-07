import React from "react";

const PaymentCard = ({ payment }) => {
  const metadata = payment.metadata || {};

  return (
    <div className="border border-gray-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-[#131b2e] shadow-sm transition-colors">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="font-medium text-gray-900 dark:text-white">
            {metadata.title || "Product"}
          </h3>

          <p className="text-sm text-gray-500 dark:text-slate-400">
            Payment ID: {payment._id}
          </p>

          <p className="text-sm text-gray-500 dark:text-slate-400">
            Paid on{" "}
            {payment.date
              ? new Date(payment.date).toLocaleDateString()
              : "N/A"}
          </p>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/50">
          Paid
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-900 dark:text-slate-200">
        <div>
          <span className="text-gray-500 dark:text-slate-400">Amount</span>
          <p className="font-medium text-gray-900 dark:text-emerald-400">
            ৳{metadata.price || "N/A"}
          </p>
        </div>

        <div className="min-w-0">
          <span className="text-gray-500 dark:text-slate-400">Transaction ID</span>

          <p className="mt-1 text-xs break-all dark:text-slate-300">
            {payment.session_id || "N/A"}
          </p>
        </div>

        <div>
          <span className="text-gray-500 dark:text-slate-400">Buyer</span>
          <p>{metadata.buyerName || "N/A"}</p>
        </div>

        <div className="min-w-0">
          <span className="text-gray-500 dark:text-slate-400">Email</span>
          <p className="break-all">
            {metadata.userEmail || "N/A"}
          </p>
        </div>
      </div>
    </div>
  );
};

export default PaymentCard;