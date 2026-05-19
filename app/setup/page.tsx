"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"

type Shop = { id: string; name: string }
const SHOP_ID_KEY = "pos_shop_id"

export default function SetupPage() {
  const router = useRouter()
  const [shops, setShops] = useState<Shop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    // Check if already set
    const saved = localStorage.getItem(SHOP_ID_KEY)
    if (saved) { router.replace("/retail"); return }

    // Fetch user's shops
    authClient.getSession().then(({ data }) => {
      if (!data?.user) { router.replace("/login"); return }
      // Fetch shops from API (user's shops via users_shops)
      fetch("/api/user-shops")
        .then(r => r.json() as Promise<{ data?: Shop[] }>)
        .then(j => { setShops(j.data ?? []); setLoading(false) })
        .catch(() => { setError("โหลดข้อมูลไม่ได้"); setLoading(false) })
    })
  }, [router])

  function selectShop(shopId: string) {
    localStorage.setItem(SHOP_ID_KEY, shopId)
    router.replace("/retail")
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-gray-400">กำลังโหลด...</div>
  )

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 w-full max-w-md">
        <h1 className="text-xl font-bold text-gray-900 mb-2">เลือกร้านค้า</h1>
        <p className="text-sm text-gray-500 mb-6">เลือกร้านค้าที่ต้องการเปิดหน้าขาย</p>
        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
        <div className="space-y-2">
          {shops.map(s => (
            <button
              key={s.id}
              onClick={() => selectShop(s.id)}
              className="w-full text-left px-4 py-3 rounded-xl border-2 border-gray-200 hover:border-green-500 hover:bg-green-50 transition-colors font-medium text-gray-900"
            >
              {s.name}
            </button>
          ))}
          {!shops.length && !error && (
            <p className="text-gray-400 text-sm text-center py-4">ไม่มีร้านค้าในระบบ</p>
          )}
        </div>
      </div>
    </div>
  )
}
