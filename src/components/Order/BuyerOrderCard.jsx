import React from "react";
import { BuyerDeleteOrderModal } from "../Modals/BuyerDeleteOrderModal";
import { BuyerDisputeModal } from "../Modals/BuyerDisputeModal";
import { Scale } from "lucide-react";

const STATUS_LABELS = {
  pending: "Pending",
  accepted: "Accepted",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const STATUS_COLORS = {
  pending:
    "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border dark:border-yellow-800/50",
  accepted:
    "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border dark:border-blue-800/50",
  processing:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border dark:border-indigo-800/50",
  shipped:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 dark:border dark:border-purple-800/50",
  delivered:
    "bg-green-100 text-green-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800/50",
  rejected:
    "bg-red-100 text-red-700 dark:bg-rose-950/60 dark:text-rose-300 dark:border dark:border-rose-800/50",
  cancelled:
    "bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700",
};

const canCancel = ["accepted", "pending", "processing"];
const BuyerOrderCard = ({ order }) => {
  return (
    <div className="border border-gray-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-[#131b2e] shadow-sm transition-colors">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="font-medium text-gray-900 dark:text-white">{order.productTitle}</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400">Order ID: {order._id}</p>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Ordered on {new Date(order.createdAt).toLocaleDateString()}
          </p>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${
            STATUS_COLORS[order.orderStatus] || "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          {STATUS_LABELS[order.orderStatus] || order.orderStatus}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-900 dark:text-slate-200">
        <div>
          <span className="text-gray-500 dark:text-slate-400">Seller</span>
          <p>
            <span className="dark:text-slate-400">Seller Name: </span>
            {order.sellerName || "N/A"}
          </p>
          <p>
            <span className="dark:text-slate-400">Seller Email: </span>
            {order.sellerInfo || "N/A"}
          </p>
        </div>

        <div className="min-w-0">
          <span className="text-gray-500 dark:text-slate-400">Transaction ID</span>
          <p className="mt-1 text-xs break-all dark:text-slate-300">{order.paymentId}</p>
        </div>

        <div>
          <span className="text-gray-500 dark:text-slate-400">Price</span>
          <p>৳{order.price}</p>
        </div>

        <div>
          <span className="text-gray-500 dark:text-slate-400">Payment</span>
          <p>{order.paymentStatus}</p>
        </div>
      </div>

      {order.orderStatus === "rejected" && (
        <p className="mt-3 text-sm text-red-500 dark:text-rose-400">
          This order was rejected by the seller.
        </p>
      )}

      {order.orderStatus === "delivered" && (
        <p className="mt-3 text-sm text-green-600 dark:text-emerald-400">
          This product has been delivered.
        </p>
      )}

      {order.orderStatus === "cancelled" && (
        <p className="mt-3 text-sm text-gray-500 dark:text-slate-400">
          This order was cancelled.
          {order.refundStatus === "refunded" && " Payment has been refunded."}
          {order.refundStatus === "pending_refund" &&
            " Refund is currently being processed."}
        </p>
      )}
      <div className="mt-4 flex items-center gap-3 flex-wrap">
        {canCancel.includes(order.orderStatus) && (
          <BuyerDeleteOrderModal order={order} />
        )}
        {order.isDisputed ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Scale className="w-3.5 h-3.5" />
            Disputed ({order.disputeStatus || "opened"})
          </span>
        ) : (
          order.orderStatus !== "cancelled" &&
          order.orderStatus !== "rejected" && (
            <BuyerDisputeModal order={order} />
          )
        )}
      </div>
    </div>
  );
};

export default BuyerOrderCard;
