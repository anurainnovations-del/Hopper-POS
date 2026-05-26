'use client';

import { X, Printer, CheckCircle } from 'lucide-react';

interface ReceiptItem {
    name: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
}

interface ReceiptData {
    orderNumber: string;
    date: string;
    time: string;
    paymentMethod: string;
    orderType?: string;
    items: ReceiptItem[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    amountTendered?: number;
    changeAmount?: number;
    storeName: string;
    storeAddress: string;
}

interface ReceiptModalProps {
    receipt: ReceiptData;
    onClose: () => void;
}

function formatCurrency(amount: number) {
    return `₱${amount.toFixed(2)}`;
}

export default function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="fixed inset-0 z-200 flex items-center justify-center pos-overlay-in print:static print:z-auto">
            {/* Backdrop — hidden on print */}
            <div
                className="absolute inset-0 bg-black/60 print:hidden"
                onClick={onClose}
            />

            {/* Modal Container */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-105 max-w-[95vw] max-h-[90vh] overflow-hidden flex flex-col pos-modal-in print:shadow-none print:rounded-none print:w-full print:max-w-none print:max-h-none print:overflow-visible">

                {/* Action Buttons — hidden on print */}
                <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 print:hidden">
                    <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle size={18} />
                        <span className="text-sm font-bold">Order Complete</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={handlePrint}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
                            title="Print Receipt"
                        >
                            <Printer size={18} />
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
                            title="Close"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Receipt Content */}
                <div className="flex-1 overflow-y-auto px-6 py-5 print:overflow-visible print:p-0" id="receipt-content">
                    <div className="text-center mb-5">
                        {/* Store Header */}
                        <h2 className="text-lg font-black text-gray-900 uppercase tracking-wide">
                            {receipt.storeName}
                        </h2>
                        <p className="text-xs text-gray-500 mt-1 max-w-70 mx-auto leading-relaxed">
                            {receipt.storeAddress}
                        </p>

                        {/* Dashed separator */}
                        <div className="border-t-2 border-dashed border-gray-200 mt-4" />
                    </div>

                    {/* Order Info */}
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>Order #</span>
                        <span className="font-bold text-gray-900">{receipt.orderNumber}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>Date</span>
                        <span>{receipt.date}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>Time</span>
                        <span>{receipt.time}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mb-4">
                        <span>Payment</span>
                        <span className="capitalize">{receipt.paymentMethod}</span>
                    </div>
                    {receipt.orderType && (
                        <div className="flex justify-between text-xs text-gray-500 mb-4 -mt-3">
                            <span>Order Type</span>
                            <span className="capitalize">{receipt.orderType}</span>
                        </div>
                    )}

                    <div className="border-t border-dashed border-gray-200 mb-4" />

                    {/* Items */}
                    <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-wider">
                            <span className="flex-1">Item</span>
                            <span className="w-10 text-center">Qty</span>
                            <span className="w-16 text-right">Price</span>
                            <span className="w-20 text-right">Total</span>
                        </div>
                        {receipt.items.map((item, i) => (
                            <div key={i} className="flex justify-between text-sm text-gray-700">
                                <span className="flex-1 truncate pr-2">{item.name}</span>
                                <span className="w-10 text-center text-gray-500">{item.quantity}</span>
                                <span className="w-16 text-right text-gray-500">{formatCurrency(item.unit_price)}</span>
                                <span className="w-20 text-right font-medium">{formatCurrency(item.subtotal)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="border-t border-dashed border-gray-200 mb-3" />

                    {/* Totals */}
                    <div className="space-y-1.5 mb-3">
                        <div className="flex justify-between text-sm text-gray-600">
                            <span>Subtotal</span>
                            <span>{formatCurrency(receipt.subtotal)}</span>
                        </div>
                        {receipt.discount > 0 && (
                            <div className="flex justify-between text-sm text-green-600">
                                <span>Discount</span>
                                <span>-{formatCurrency(receipt.discount)}</span>
                            </div>
                        )}
                        {receipt.tax > 0 && (
                            <div className="flex justify-between text-sm text-gray-600">
                                <span>Tax</span>
                                <span>{formatCurrency(receipt.tax)}</span>
                            </div>
                        )}
                    </div>

                    <div className="border-t-2 border-gray-900 mb-3" />

                    <div className="flex justify-between items-center mb-4">
                        <span className="text-base font-black text-gray-900 uppercase">Total</span>
                        <span className="text-xl font-black text-gray-900">{formatCurrency(receipt.total)}</span>
                    </div>

                    {receipt.amountTendered !== undefined && receipt.changeAmount !== undefined && (
                        <>
                            <div className="flex justify-between text-sm text-gray-600 mb-1">
                                <span>Amount Tendered</span>
                                <span>{formatCurrency(receipt.amountTendered)}</span>
                            </div>
                            <div className="flex justify-between text-sm font-bold text-gray-900 mb-4">
                                <span>Change</span>
                                <span>{formatCurrency(receipt.changeAmount)}</span>
                            </div>
                        </>
                    )}

                    <div className="border-t border-dashed border-gray-200 mb-4" />

                    {/* Footer */}
                    <div className="text-center text-xs text-gray-400 space-y-1 pb-2">
                        <p className="font-medium">Thank you for your purchase!</p>
                        <p>Pedro&apos;s Roving Market</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export type { ReceiptData, ReceiptItem };
