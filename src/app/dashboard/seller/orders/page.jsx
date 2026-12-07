import SellerOrderCard from '@/components/Order/SellerOrderCard';
import { getOrdersBySellerInfo } from '@/lib/actions/orders';
import { auth } from '@/lib/auth';
import { headers } from "next/headers";
import React from 'react';

const OrdersPage = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const sellerInfo = session?.user?.email;
  let orders = [];
  let fetchError = null;

  try {
    orders = await getOrdersBySellerInfo(sellerInfo);
  } catch (err) {
    if (typeof err?.digest === "string" && err.digest.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
    fetchError = err?.message || "Failed to load seller orders.";
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Manage Orders</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400">Handle incoming customer orders.</p>
      </div>

      {fetchError ? (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-800 dark:text-rose-300">
          <p className="font-semibold">Unable to load orders</p>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-400">{fetchError}</p>
        </div>
      ) : orders?.length ? (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <SellerOrderCard key={order._id} order={JSON.parse(JSON.stringify(order))} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-gray-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 dark:bg-slate-900/40 rounded-xl">
          No orders found yet.
        </div>
      )}
    </div>
  );
};

export default OrdersPage;