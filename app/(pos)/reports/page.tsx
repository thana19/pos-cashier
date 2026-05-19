"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, TrendingUp, ShoppingBag, Percent, RefreshCw } from "lucide-react"

type SummaryData = {
  order_count: number
  revenue: number
  total_discount: number
  avg_order: number
}

type ByMethod = { method: string; count: number; total: number }
type TopProduct = { name: string; qty_sold: number; revenue: number }
type ByHour = { hour: string; order_count: number; revenue: number }

const SHOP_ID_KEY = "pos_shop_id"

const METHOD_LABELS: Record<string, string> = {
  cash: "เงินสด",
  transfer: "โอนเงิน",
  qr: "QR Code",
  half_half: "แบ่งจ่าย",
}

export default function ReportsPage() {
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)
  const [date, setDate] = useState(today)
  const [shopId, setShopId] = useState<string | null>(null)
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [byMethod, setByMethod] = useState<ByMethod[]>([])
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [byHour, setByHour] = useState<ByHour[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(SHOP_ID_KEY)
    if (saved) setShopId(saved)
    else router.push("/setup")
  }, [router])

  const fetchReport = useCallback(async () => {
    if (!shopId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/reports/sales?shop_id=${shopId}&date=${date}`)
      const json = await res.json() as { summary: SummaryData; by_method?: ByMethod[]; top_products?: TopProduct[]; by_hour?: ByHour[] }
      setSummary(json.summary)
      setByMethod(json.by_method ?? [])
      setTopProducts(json.top_products ?? [])
      setByHour(json.by_hour ?? [])
    } finally {
      setLoading(false)
    }
  }, [shopId, date])

  useEffect(() => {
    if (shopId) fetchReport()
  }, [shopId, fetchReport])

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <header className="bg-green-600 text-white px-4 py-3 flex items-center justify-between shrink-0 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/retail")} className="text-white/80 hover:text-white">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">รายงานยอดขาย</h1>
        </div>
        <button onClick={fetchReport} className="text-white/80 hover:text-white">
          <RefreshCw size={18} />
        </button>
      </header>

      <div className="p-4 space-y-4">
        {/* Date picker */}
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-gray-700">วันที่</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-gray-400">กำลังโหลด...</div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "รายได้รวม", value: `฿${(summary?.revenue ?? 0).toLocaleString()}`, icon: <TrendingUp size={20} className="text-green-600" />, color: "bg-green-50" },
                { label: "จำนวนออเดอร์", value: String(summary?.order_count ?? 0), icon: <ShoppingBag size={20} className="text-blue-600" />, color: "bg-blue-50" },
                { label: "เฉลี่ย/ออเดอร์", value: `฿${Math.round(summary?.avg_order ?? 0).toLocaleString()}`, icon: <TrendingUp size={20} className="text-purple-600" />, color: "bg-purple-50" },
                { label: "ส่วนลดรวม", value: `฿${(summary?.total_discount ?? 0).toLocaleString()}`, icon: <Percent size={20} className="text-orange-600" />, color: "bg-orange-50" },
              ].map(card => (
                <div key={card.label} className={`${card.color} rounded-2xl p-4`}>
                  <div className="flex items-center gap-2 mb-2">{card.icon}</div>
                  <div className="text-2xl font-bold text-gray-900">{card.value}</div>
                  <div className="text-xs text-gray-500 mt-1">{card.label}</div>
                </div>
              ))}
            </div>

            {/* Payment Methods */}
            {byMethod.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-sm">
                <h2 className="font-semibold text-gray-900 mb-3">วิธีชำระเงิน</h2>
                <div className="space-y-2">
                  {byMethod.map(m => (
                    <div key={m.method} className="flex items-center justify-between py-1">
                      <span className="text-sm text-gray-700">{METHOD_LABELS[m.method] ?? m.method}</span>
                      <div className="text-right">
                        <div className="font-semibold text-gray-900 text-sm">฿{m.total.toLocaleString()}</div>
                        <div className="text-xs text-gray-400">{m.count} รายการ</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hourly */}
            {byHour.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-sm">
                <h2 className="font-semibold text-gray-900 mb-3">ยอดขายรายชั่วโมง</h2>
                <div className="space-y-1">
                  {byHour.map(h => {
                    const maxRevenue = Math.max(...byHour.map(x => x.revenue), 1)
                    const pct = (h.revenue / maxRevenue) * 100
                    return (
                      <div key={h.hour} className="flex items-center gap-3">
                        <span className="text-xs text-gray-500 w-8">{h.hour}:00</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                          <div className="bg-green-500 h-4 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs font-medium text-gray-700 w-20 text-right">
                          ฿{h.revenue.toLocaleString()}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Top Products */}
            {topProducts.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-sm">
                <h2 className="font-semibold text-gray-900 mb-3">สินค้าขายดี</h2>
                <div className="space-y-2">
                  {topProducts.map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1">
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-400 w-5">{idx + 1}</span>
                        <span className="text-sm text-gray-900">{p.name}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-gray-900 text-sm">฿{p.revenue.toLocaleString()}</div>
                        <div className="text-xs text-gray-400">{p.qty_sold} ชิ้น</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!summary?.order_count && !loading && (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <TrendingUp size={40} />
                <p className="mt-2 text-sm">ไม่มีข้อมูลยอดขายในวันนี้</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
