"use client"

import { useState, useEffect } from "react"
import { X, Banknote, QrCode, SplitSquareHorizontal } from "lucide-react"

type PaymentData = {
  method: string
  amount: number
  tendered?: number
  change_amount?: number
  ref?: string
}

type PaymentAccount = {
  id: string
  bank_name: string
  account_name: string
  account_no: string
}

type Props = {
  totalAmount: number
  shopId: string
  onConfirm: (payments: PaymentData[]) => Promise<void>
  onClose: () => void
}

const QUICK_AMOUNTS = [20, 50, 100, 500, 1000]

export default function PaymentModal({ totalAmount, shopId, onConfirm, onClose }: Props) {
  const [method, setMethod] = useState<"cash" | "transfer" | "half_half">("cash")
  const [tendered, setTendered] = useState("")
  const [transferRef, setTransferRef] = useState("")
  const [half1Amount, setHalf1Amount] = useState(String(Math.ceil(totalAmount / 2)))
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccount[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetch(`/api/payment-accounts?shop_id=${shopId}`)
      .then(r => r.json() as Promise<{ data?: PaymentAccount[] }>)
      .then(j => setPaymentAccounts(j.data ?? []))
      .catch(() => {})
  }, [shopId])

  const tenderedNum = parseFloat(tendered) || 0
  const change = method === "cash" ? Math.max(0, tenderedNum - totalAmount) : 0
  const half1 = parseFloat(half1Amount) || 0
  const half2 = Math.max(0, totalAmount - half1)

  async function handleConfirm() {
    setError("")
    setLoading(true)
    try {
      let payments: PaymentData[] = []

      if (method === "cash") {
        if (tenderedNum < totalAmount) { setError("จำนวนเงินที่รับมาน้อยกว่ายอดที่ต้องชำระ"); setLoading(false); return }
        payments = [{ method: "cash", amount: totalAmount, tendered: tenderedNum, change_amount: change }]
      } else if (method === "transfer") {
        payments = [{ method: "transfer", amount: totalAmount, ref: transferRef || undefined }]
      } else {
        if (half1 <= 0 || half2 <= 0) { setError("กรุณากรอกจำนวนเงินให้ถูกต้อง"); setLoading(false); return }
        payments = [
          { method: "cash", amount: half1, tendered: half1 },
          { method: "transfer", amount: half2 },
        ]
      }

      await onConfirm(payments)
    } catch (e: unknown) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-bold text-xl text-gray-900">ชำระเงิน</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Total */}
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <p className="text-sm text-gray-500">ยอดที่ต้องชำระ</p>
            <p className="text-4xl font-bold text-green-700 mt-1">฿{totalAmount.toLocaleString()}</p>
          </div>

          {/* Method selector */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: "cash", label: "เงินสด", icon: <Banknote size={16} /> },
              { key: "transfer", label: "โอน/QR", icon: <QrCode size={16} /> },
              { key: "half_half", label: "แบ่งจ่าย", icon: <SplitSquareHorizontal size={16} /> },
            ].map(m => (
              <button
                key={m.key}
                onClick={() => setMethod(m.key as typeof method)}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-sm font-medium transition-colors ${
                  method === m.key
                    ? "border-green-500 bg-green-50 text-green-700"
                    : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>

          {/* Cash */}
          {method === "cash" && (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">รับเงินมา</label>
                <input
                  type="number"
                  min={0}
                  value={tendered}
                  onChange={e => setTendered(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="0.00"
                  autoFocus
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {QUICK_AMOUNTS.map(a => (
                  <button key={a} onClick={() => setTendered(String(a))}
                    className="px-3 py-1.5 text-sm rounded-lg bg-gray-100 hover:bg-gray-200 font-medium">
                    ฿{a}
                  </button>
                ))}
                <button onClick={() => setTendered(String(Math.ceil(totalAmount / 100) * 100))}
                  className="px-3 py-1.5 text-sm rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium">
                  ครบพอดี
                </button>
              </div>
              {tenderedNum >= totalAmount && (
                <div className="bg-yellow-50 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-sm text-gray-600">เงินทอน</span>
                  <span className="font-bold text-yellow-700 text-lg">฿{change.toLocaleString()}</span>
                </div>
              )}
            </div>
          )}

          {/* Transfer */}
          {method === "transfer" && (
            <div className="space-y-3">
              {paymentAccounts.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-3 space-y-1 text-sm">
                  {paymentAccounts.map(a => (
                    <div key={a.id} className="flex justify-between">
                      <span className="text-gray-500">{a.bank_name} — {a.account_name}</span>
                      <span className="font-medium text-gray-900">{a.account_no}</span>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">เลขที่อ้างอิง (ถ้ามี)</label>
                <input
                  type="text"
                  value={transferRef}
                  onChange={e => setTransferRef(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="เลขสลิป / เลข ref"
                />
              </div>
            </div>
          )}

          {/* Half & Half */}
          {method === "half_half" && (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">เงินสด (฿)</label>
                <input
                  type="number" min={0}
                  value={half1Amount}
                  onChange={e => setHalf1Amount(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div className="bg-gray-50 rounded-lg p-3 flex items-center justify-between text-sm">
                <span className="text-gray-600">โอน/QR</span>
                <span className="font-bold text-gray-900">฿{half2.toLocaleString()}</span>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
        </div>

        <div className="p-5 border-t">
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-green-600 text-white font-bold text-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "กำลังบันทึก..." : "ยืนยันการชำระเงิน"}
          </button>
        </div>
      </div>
    </div>
  )
}
