"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Users, RefreshCw, ArrowLeft } from "lucide-react"

type Table = {
  id: string
  name: string
  seats: number | null
  order_id: string | null
  total_amount: number | null
  order_status: string | null
}

const SHOP_ID_KEY = "pos_shop_id"

export default function DineInPage() {
  const router = useRouter()
  const [tables, setTables] = useState<Table[]>([])
  const [shopId, setShopId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const saved = localStorage.getItem(SHOP_ID_KEY)
    if (saved) setShopId(saved)
    else router.push("/setup")
  }, [router])

  const fetchTables = useCallback(async () => {
    if (!shopId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/tables?shop_id=${shopId}`)
      const json = await res.json() as { data?: Table[] }
      setTables(json.data ?? [])
    } finally {
      setLoading(false)
    }
  }, [shopId])

  useEffect(() => {
    if (shopId) fetchTables()
  }, [shopId, fetchTables])

  function getTableStatus(t: Table) {
    if (t.order_id) return "occupied"
    return "free"
  }

  return (
    <div className="flex flex-col h-full">
      <header className="bg-orange-600 text-white px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/retail")} className="text-white/80 hover:text-white">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">โต๊ะอาหาร</h1>
        </div>
        <button onClick={fetchTables} className="text-white/80 hover:text-white">
          <RefreshCw size={18} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-gray-400">กำลังโหลด...</div>
        ) : tables.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <Users size={32} className="mb-2" />
            <p>ไม่มีโต๊ะในระบบ กรุณาเพิ่มโต๊ะใน POS Admin</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {tables.map(t => {
              const status = getTableStatus(t)
              const isOccupied = status === "occupied"
              return (
                <button
                  key={t.id}
                  onClick={() => router.push(`/dine-in/${t.id}`)}
                  className={`rounded-2xl p-4 text-left shadow-sm transition-all active:scale-95 border-2 ${
                    isOccupied
                      ? "bg-orange-50 border-orange-400 hover:bg-orange-100"
                      : "bg-white border-green-400 hover:bg-green-50"
                  }`}
                >
                  <div className={`font-bold text-lg ${isOccupied ? "text-orange-700" : "text-green-700"}`}>
                    {t.name}
                  </div>
                  {t.seats && (
                    <div className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <Users size={10} /> {t.seats} ที่นั่ง
                    </div>
                  )}
                  <div className={`text-xs mt-2 font-semibold ${isOccupied ? "text-orange-600" : "text-green-600"}`}>
                    {isOccupied ? `฿${(t.total_amount ?? 0).toLocaleString()}` : "ว่าง"}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
