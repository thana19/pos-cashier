"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import { Minus, Plus, Trash2, ShoppingCart, Search, X, ArrowLeft } from "lucide-react"
import PaymentModal from "@/components/PaymentModal"
import ReceiptPrint from "@/components/ReceiptPrint"

type Product = {
  id: string
  barcode: string | null
  name: string
  unit_price: number
  stock_qty: number
  category_name: string | null
}

type CartItem = {
  product_id: string
  name: string
  unit_price: number
  qty: number
  discount: number
  total: number
}

type CompletedOrder = {
  order_id: string
  total_amount: number
  discount_amount: number
  payments: { method: string; amount: number; tendered?: number; change_amount?: number }[]
  items: CartItem[]
  created_at: string
}

const SHOP_ID_KEY = "pos_shop_id"

export default function TableOrderPage() {
  const router = useRouter()
  const { tableId } = useParams<{ tableId: string }>()
  const [shopId, setShopId] = useState<string | null>(null)
  const [tableName, setTableName] = useState("โต๊ะ")
  const [orderId, setOrderId] = useState<string | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [query, setQuery] = useState("")
  const [cart, setCart] = useState<CartItem[]>([])
  const [orderDiscount, setOrderDiscount] = useState(0)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [completedOrder, setCompletedOrder] = useState<CompletedOrder | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const saved = localStorage.getItem(SHOP_ID_KEY)
    if (saved) setShopId(saved)
    else router.push("/setup")
  }, [router])

  // Load existing open order for this table
  const loadExistingOrder = useCallback(async () => {
    if (!shopId) return
    type OrderRow = { table_id: string; id: string }
    type DetailRow = { items?: { product_id: string; product_name: string; unit_price: number; qty: number; discount: number; total: number }[]; table_name?: string }
    const res = await fetch(`/api/orders?shop_id=${shopId}&status=open`)
    const json = await res.json() as { data?: OrderRow[] }
    const existing = (json.data ?? []).find(o => o.table_id === tableId)
    if (existing) {
      setOrderId(existing.id)
      const detailRes = await fetch(`/api/orders/${existing.id}?shop_id=${shopId}`)
      const detail = await detailRes.json() as { data?: DetailRow }
      if (detail.data?.items) {
        setCart(detail.data.items.map(i => ({
          product_id: i.product_id,
          name: i.product_name,
          unit_price: i.unit_price,
          qty: i.qty,
          discount: i.discount,
          total: i.total,
        })))
      }
      if (detail.data?.table_name) setTableName(detail.data.table_name)
    }
  }, [shopId, tableId])

  useEffect(() => {
    if (shopId) loadExistingOrder()
  }, [shopId, loadExistingOrder])

  const fetchProducts = useCallback(async (q: string) => {
    if (!shopId) return
    setLoadingProducts(true)
    try {
      const res = await fetch(`/api/products?shop_id=${shopId}&q=${encodeURIComponent(q)}&limit=80`)
      const json = await res.json() as { data?: Product[] }
      setProducts(json.data ?? [])
    } finally {
      setLoadingProducts(false)
    }
  }, [shopId])

  useEffect(() => {
    if (shopId) fetchProducts(query)
  }, [shopId, query, fetchProducts])

  // Persist cart to D1 on change (dine-in mode)
  const persistOrder = useCallback(async (items: CartItem[], disc: number) => {
    if (!shopId) return
    const body = { shop_id: shopId, order_type: "dine_in", table_id: tableId, items, discount_amount: disc }

    if (!orderId) {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const json = await res.json() as { data?: { id: string } }
      if (json.data?.id) setOrderId(json.data.id)
    } else {
      await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shop_id: shopId, items, discount_amount: disc }),
      })
    }
  }, [shopId, tableId, orderId])

  function addToCart(p: Product) {
    const newCart = (() => {
      const existing = cart.find(i => i.product_id === p.id)
      if (existing) {
        return cart.map(i => i.product_id === p.id
          ? { ...i, qty: i.qty + 1, total: (i.qty + 1) * i.unit_price - i.discount }
          : i
        )
      }
      return [...cart, { product_id: p.id, name: p.name, unit_price: p.unit_price, qty: 1, discount: 0, total: p.unit_price }]
    })()
    setCart(newCart)
    persistOrder(newCart, orderDiscount)
  }

  function updateQty(productId: string, delta: number) {
    const newCart = cart.map(i => i.product_id === productId
      ? { ...i, qty: Math.max(1, i.qty + delta), total: Math.max(1, i.qty + delta) * i.unit_price - i.discount }
      : i
    )
    setCart(newCart)
    persistOrder(newCart, orderDiscount)
  }

  function removeItem(productId: string) {
    const newCart = cart.filter(i => i.product_id !== productId)
    setCart(newCart)
    persistOrder(newCart, orderDiscount)
  }

  const subtotal = cart.reduce((s, i) => s + i.total, 0)
  const totalAmount = Math.max(0, subtotal - orderDiscount)

  async function handleCheckout(paymentData: { method: string; amount: number; tendered?: number; change_amount?: number; ref?: string }[]) {
    if (!shopId || !orderId) return

    const checkoutRes = await fetch(`/api/orders/${orderId}/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shop_id: shopId, payments: paymentData }),
    })
    const json = await checkoutRes.json() as { error?: string }
    if (!checkoutRes.ok) throw new Error(json.error)

    setCompletedOrder({
      order_id: orderId,
      total_amount: totalAmount,
      discount_amount: orderDiscount,
      payments: paymentData,
      items: [...cart],
      created_at: new Date().toISOString(),
    })
    setCart([])
    setOrderDiscount(0)
    setOrderId(null)
    setShowPayment(false)
  }

  if (completedOrder) {
    return (
      <ReceiptPrint
        order={completedOrder}
        shopId={shopId!}
        onClose={() => { setCompletedOrder(null); router.push("/dine-in") }}
      />
    )
  }

  return (
    <div className="flex flex-col h-full">
      <header className="bg-orange-600 text-white px-4 py-2 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/dine-in")} className="text-white/80 hover:text-white">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">{tableName}</h1>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Product Grid */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 bg-white border-b shrink-0">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="ค้นหาสินค้า..."
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                autoFocus
              />
              {query && (
                <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {loadingProducts ? (
              <div className="flex items-center justify-center h-32 text-gray-400 text-sm">กำลังโหลด...</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {products.map(p => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="bg-white rounded-xl p-3 text-left shadow-sm hover:shadow-md hover:border-orange-400 border border-transparent transition-all active:scale-95"
                  >
                    <div className="text-xs text-gray-400 mb-1 truncate">{p.category_name ?? ""}</div>
                    <div className="font-medium text-gray-900 text-sm leading-tight line-clamp-2 mb-2">{p.name}</div>
                    <div className="font-bold text-orange-700 text-base">฿{p.unit_price.toLocaleString()}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart */}
        <div className="w-80 xl:w-96 bg-white border-l flex flex-col shrink-0">
          <div className="px-4 py-3 border-b flex items-center gap-2 font-semibold text-gray-900">
            <ShoppingCart size={18} />
            <span>ออเดอร์ ({cart.length})</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-300">
                <ShoppingCart size={48} />
                <p className="mt-2 text-sm">ยังไม่มีรายการ</p>
              </div>
            ) : (
              <ul className="divide-y">
                {cart.map(item => (
                  <li key={item.product_id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm text-gray-900 font-medium flex-1 leading-tight">{item.name}</span>
                      <button onClick={() => removeItem(item.product_id)} className="text-gray-300 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1">
                        <button onClick={() => updateQty(item.product_id, -1)}
                          className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center hover:bg-gray-200">
                          <Minus size={12} />
                        </button>
                        <span className="w-8 text-center text-sm font-medium">{item.qty}</span>
                        <button onClick={() => updateQty(item.product_id, 1)}
                          className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center hover:bg-gray-200">
                          <Plus size={12} />
                        </button>
                      </div>
                      <span className="font-semibold text-gray-900 text-sm">฿{item.total.toLocaleString()}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>ยอดรวม</span>
              <span>฿{subtotal.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>ส่วนลด</span>
              <div className="flex items-center gap-1">
                <span>฿</span>
                <input
                  type="number" min={0}
                  value={orderDiscount || ""}
                  onChange={e => setOrderDiscount(parseFloat(e.target.value) || 0)}
                  className="w-20 text-right border border-gray-200 rounded px-1 py-0.5 text-sm focus:outline-none"
                  placeholder="0"
                />
              </div>
            </div>
            <div className="flex items-center justify-between font-bold text-lg text-gray-900 border-t pt-3">
              <span>ยอดสุทธิ</span>
              <span className="text-orange-700">฿{totalAmount.toLocaleString()}</span>
            </div>
            <button
              onClick={() => setShowPayment(true)}
              disabled={cart.length === 0}
              className="w-full py-3 rounded-xl bg-orange-600 text-white font-bold text-lg hover:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              ชำระเงิน
            </button>
          </div>
        </div>
      </div>

      {showPayment && (
        <PaymentModal
          totalAmount={totalAmount}
          onConfirm={handleCheckout}
          onClose={() => setShowPayment(false)}
          shopId={shopId!}
        />
      )}
    </div>
  )
}
