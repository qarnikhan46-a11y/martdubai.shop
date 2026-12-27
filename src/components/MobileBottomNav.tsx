import { Heart, Home, LayoutGrid, ShoppingBag, Store } from 'lucide-react';

interface MobileBottomNavProps {
  activeView: string;
  cartCount: number;
  wishlistCount: number;
  wishlistOpen?: boolean;
  cartOpen?: boolean;
  onHome: () => void;
  onCollections: () => void;
  onShop: () => void;
  onWishlist: () => void;
  onCart: () => void;
}

export function MobileBottomNav({
  activeView,
  cartCount,
  wishlistCount,
  wishlistOpen = false,
  cartOpen = false,
  onHome,
  onCollections,
  onShop,
  onWishlist,
  onCart,
}: MobileBottomNavProps) {
  const items = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      active: !wishlistOpen && !cartOpen && activeView === 'home',
      onClick: onHome,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'categories',
      label: 'Collections',
      icon: LayoutGrid,
      active: !wishlistOpen && !cartOpen && activeView === 'categories',
      onClick: onCollections,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'products',
      label: 'Shop',
      icon: Store,
      active: !wishlistOpen && !cartOpen && activeView === 'products',
      onClick: onShop,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'wishlist',
      label: 'Saved',
      icon: Heart,
      active: wishlistOpen,
      onClick: onWishlist,
      badge: wishlistCount,
      badgeRed: false,
    },
    {
      key: 'cart',
      label: 'Cart',
      icon: ShoppingBag,
      active: cartOpen,
      onClick: onCart,
      badge: cartCount,
      badgeRed: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile and tablet quick navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--ink-line)] bg-[var(--card-bg)] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-12px_rgba(0,0,0,0.28)] [transform:translateZ(0)] lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-2xl grid-cols-5 items-center px-1 sm:px-4">
        {items.map(({ key, label, icon: Icon, active, onClick, badge, badgeRed }) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            className="relative flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition active:scale-95 sm:text-[11px]"
          >
            <span
              className={`relative flex h-8 w-11 items-center justify-center rounded-full transition sm:w-14 ${
                active
                  ? 'bg-[var(--accent-bright)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 2} />
              {badge > 0 && (
                <span
                  className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none tabular-nums shadow-xs ${
                    badgeRed
                      ? 'bg-[var(--sale)] text-white'
                      : 'bg-[var(--header-solid)] text-[var(--logo-icon)]'
                  }`}
                >
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            <span className={active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'}>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
