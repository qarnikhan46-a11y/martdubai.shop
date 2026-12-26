import { useEffect } from 'react';
import { Mail, MapPin, ShieldCheck, X } from 'lucide-react';
import type { PolicyPagesConfig, StoreSettings } from '../shared/types';

export type PolicyKey = 'contact' | 'privacy' | 'refund' | 'shipping';

interface PolicyModalProps {
  openKey: PolicyKey | null;
  settings: StoreSettings;
  policies: PolicyPagesConfig;
  onClose: () => void;
}

const TITLES: Record<PolicyKey, string> = {
  contact: 'Contact Information',
  privacy: 'Privacy Policy',
  refund: 'Refund & Return Policy',
  shipping: 'Shipping & Delivery Policy',
};

export function PolicyModal({ openKey, settings, policies, onClose }: PolicyModalProps) {
  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openKey, onClose]);

  if (!openKey) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0A0A0A]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={TITLES[openKey]}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[#F5B400]/20 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#F5B400]/12 bg-gradient-to-r from-[#0A0A0A] to-[#27272A] px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#FFC107]" />
            <h2 className="font-editorial text-base font-black">{TITLES[openKey]}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5 text-sm leading-relaxed text-[#3F3F46]">
          {openKey === 'contact' ? (
            <div className="space-y-3">
              <p className="font-semibold text-[#111111]">
                Have a question about a product, order, or Cash on Delivery across the UAE? Reach out to us:
              </p>
              <div className="space-y-2.5 rounded-2xl border border-[#F5B400]/12 bg-[#FAF9F6] p-4 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#F5B400]" />
                  <a
                    href={`mailto:${settings.contactEmail || 'Martdubaishop@gmail.com'}`}
                    className="font-bold text-[#0A0A0A] hover:underline"
                  >
                    {settings.contactEmail || 'Martdubaishop@gmail.com'}
                  </a>
                </div>
                {settings.contactAddress && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B400]" />
                    <span>{settings.contactAddress}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="whitespace-pre-line">{policies[openKey]}</div>
          )}
        </div>

        <div className="flex justify-end border-t border-[#F5B400]/10 bg-[#FAF9F6] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="purple-btn-primary rounded-full px-6 py-2 text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
