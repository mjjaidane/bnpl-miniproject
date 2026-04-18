"use client";

import { useEffect, useState } from "react";

type Installment = {
  installment_no: number;
  amount_mad: number;
  due_date: string;
};

type ApiResponse = {
  transaction_id: string;
  status: string;
  schedule: Installment[];
};

export default function ConfirmPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("http://localhost:5000/transactions/initiate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": "fixed-key-123" 
          },
          body: JSON.stringify({
            customer_id: "a1b2c3d4-0000-0000-0000-000000000001",
            merchant_id: "merchant-test",
            amount_ttc_mad: 1500,
            installments: 3
          })
        });

        const json = await res.json();

        if (!res.ok) {
          setError(json.error || "Erreur");
          return;
        }

        setData(json);
      } catch (err) {
        setError("Erreur serveur");
      }
    }

    fetchData();
  }, []);

  if (error) return <p>❌ {error}</p>;
  if (!data) return <p>Loading...</p>;

  const schedule = data.schedule || [];

  const totalAmount = schedule.reduce(
    (sum, item) => sum + Number(item.amount_mad),
    0
  );

  return (
    <div style={{ padding: 20 }}>
      <h1>Transaction Approved ✅</h1>

      <p><b>Total Amount:</b> {totalAmount} MAD</p>
      <p><b>Installments:</b> {schedule.length}</p>

      <h2>Payment Schedule 📅</h2>

      {schedule.map((item) => (
        <div key={item.installment_no}>
          Installment {item.installment_no} — {item.amount_mad} MAD —{" "}
          {new Date(item.due_date).toLocaleDateString()}
        </div>
      ))}
    </div>
  );
}