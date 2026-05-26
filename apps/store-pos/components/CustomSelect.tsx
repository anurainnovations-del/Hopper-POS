'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

interface Option {
    value: string | number;
    label: string | React.ReactNode;
}

interface CustomSelectProps {
    value: string | number;
    onChange: (value: string) => void;
    options: Option[];
    placeholder?: string;
    className?: string; // Appended to the outer container
    disabled?: boolean;
}

export default function CustomSelect({
    value,
    onChange,
    options,
    placeholder = 'Select...',
    className = '',
    disabled = false
}: CustomSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [openUpward, setOpenUpward] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    // Position dropdown above if there is not enough room below.
    useEffect(() => {
        if (!isOpen || !buttonRef.current) return;

        const rect = buttonRef.current.getBoundingClientRect();
        const estimatedDropdownHeight = 260;
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        setOpenUpward(spaceBelow < estimatedDropdownHeight && spaceAbove > spaceBelow);
    }, [isOpen]);

    // Close on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const selectedOption = options.find(opt => opt.value === value || opt.value.toString() === value?.toString());

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            <button
                type="button"
                ref={buttonRef}
                disabled={disabled}
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 disabled:opacity-50 transition-colors"
            >
                <span className="truncate pr-2 font-medium text-gray-700">
                    {selectedOption ? selectedOption.label : <span className="text-gray-400">{placeholder}</span>}
                </span>
                <ChevronDown size={16} className={`text-gray-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className={`absolute z-50 left-0 right-0 bg-white border border-gray-100 rounded-xl shadow-xl overflow-hidden py-1 max-h-60 overflow-y-auto custom-scrollbar ${
                    openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
                }`}>
                    {options.map((opt) => {
                        const isSelected = value === opt.value || value?.toString() === opt.value.toString();
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                    onChange(opt.value.toString());
                                    setIsOpen(false);
                                }}
                                className={`w-full text-left px-4 py-3 text-base min-h-[48px] font-medium transition-colors cursor-pointer ${isSelected
                                        ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                                        : 'text-gray-700 hover:bg-gray-50'
                                    }`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
