"use client"

import { useEffect, useState } from "react"
import { Printer, X } from "lucide-react"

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

type ShopInfo = {
  name: string
  address?: string
  phone?: string
}

type Props = {
  order: CompletedOrder
  shopId: string
  onClose: () => void
}

const METHOD_LABELS: Record<string, string> = {
  cash: "เงินสด",
  transfer: "โอนเงิน",
  qr: "QR Code",
  half_half: "แบ่งจ่าย",
}

export default function ReceiptPrint({ order, shopId, onClose }: Props) {
  const [shopInfo, setShopInfo] = useState<ShopInfo | null>(null)

  useEffect(() => {
    fetch(`/api/shops/${shopId}`)
      .then(r => r.json() as Promise<{ data?: ShopInfo }>)
      .then(j => { if (j.data) setShopInfo(j.data) })
      .catch(() => {})
  }, [shopId])

  function doPrint() {
    window.print()
  }

  const subtotal = order.items.reduce((s, i) => s + i.total, 0)
  const dateStr = new Date(order.created_at).toLocaleString("th-TH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  })
  const receiptNo = order.order_id.slice(-8).toUpperCase()

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center py-8 no-print-wrapper">
      {/* Action buttons — hidden on print */}
      <div className="no-print flex gap-3 mb-6">
        <button onClick={doPrint}
          className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-green-700 transition-colors">
          <Printer size={18} /> พิมพ์ใบเสร็จ
        </button>
        <button onClick={onClose}
          className="flex items-center gap-2 bg-white text-gray-700 px-6 py-3 rounded-xl font-semibold border hover:bg-gray-50 transition-colors">
          <X size={18} /> ปิด
        </button>
      </div>

      {/* Receipt — printed as 80mm thermal */}
      <div id="receipt" className="bg-white shadow-lg receipt-paper">
        <style>{`
          @media print {
            body > * { display: none !important; }
            #receipt { display: block !important; }
            #receipt { box-shadow: none; padding: 4mm; }
            @page { size: 80mm auto; margin: 0; }
          }
          .receipt-paper {
            width: 302px;
            padding: 16px;
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            color: #000;
          }
        `}</style>

        {/* Shop header */}
        <div className="text-center mb-3">
          <div className="font-bold text-base">{shopInfo?.name ?? "ร้านค้า"}</div>
          {shopInfo?.address && <div className="text-xs">{shopInfo.address}</div>}
          {shopInfo?.phone && <div className="text-xs">โทร {shopInfo.phone}</div>}
          <div className="text-xs mt-1">ใบเสร็จรับเงิน</div>
        </div>

        <div className="border-t border-dashed border-gray-400 my-2" />

        {/* Order info */}
        <div className="text-xs flex justify-between">
          <span>เลขที่: {receiptNo}</span>
          <span>{dateStr}</span>
        </div>

        <div className="border-t border-dashed border-gray-400 my-2" />

        {/* Items */}
        <div className="space-y-1">
          {order.items.map((item, idx) => (
            <div key={idx}>
              <div className="text-xs font-medium truncate">{item.name}</div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">{item.qty} x ฿{item.unit_price.toLocaleString()}</span>
                <span>฿{item.total.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-gray-400 my-2" />

        {/* Totals */}
        <div className="space-y-0.5 text-xs">
          <div className="flex justify-between">
            <span>รวม</span>
            <span>฿{subtotal.toLocaleString()}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between">
              <span>ส่วนลด</span>
              <span>-฿{order.discount_amount.toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm border-t border-dashed border-gray-400 pt-1">
            <span>สุทธิ</span>
            <span>฿{order.total_amount.toLocaleString()}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-gray-400 my-2" />

        {/* Payments */}
        <div className="space-y-0.5 text-xs">
          {order.payments.map((p, idx) => (
            <div key={idx}>
              <div className="flex justify-between">
                <span>{METHOD_LABELS[p.method] ?? p.method}</span>
                <span>฿{p.amount.toLocaleString()}</span>
              </div>
              {p.tendered != null && p.tendered > p.amount && (
                <div className="flex justify-between text-gray-500">
                  <span>เงินทอน</span>
                  <span>฿{(p.change_amount ?? 0).toLocaleString()}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-gray-400 my-3" />
        <div className="text-center text-xs text-gray-500">ขอบคุณที่ใช้บริการ</div>
      </div>
    </div>
  )
}
