import { Heart, Home, LayoutGrid, ShoppingBag, Store } from 'lucide-react';

interface MobileBottomNavProps {
  activeView: string;
  cartCount: number;
  wishlistCount: number;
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
      active: activeView === 'home',
      onClick: onHome,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'categories',
      label: 'Collections',
      icon: LayoutGrid,
      active: activeView === 'categories',
      onClick: onCollections,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'products',
      label: 'Shop',
      icon: Store,
      active: activeView === 'products',
      onClick: onShop,
      badge: 0,
      badgeRed: false,
    },
    {
      key: 'wishlist',
      label: 'Saved',
      icon: Heart,
      active: false,
      onClick: onWishlist,
      badge: wishlistCount,
      badgeRed: false,
    },
    {
      key: 'cart',
      label: 'Cart',
      icon: ShoppingBag,
      active: false,
      onClick: onCart,
      badge: cartCount,
      badgeRed: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/96 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-14px_rgba(0,0,0,0.2)] backdrop-blur-md md:hidden"
    >
      <div className="grid h-16 grid-cols-5 items-center px-1">
        {items.map(({ key, label, icon: Icon, active, onClick, badge, badgeRed }) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            className="relative flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition active:scale-95"
          >
            <span
              className={`relative flex h-8 w-11 items-center justify-center rounded-full transition ${
                active ? 'bg-[#FFC107] text-[#0A0A0A]' : 'text-[#3F3F46]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 2} />
              {badge > 0 && (
                <span
                  className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none tabular-nums shadow-xs ${
                    badgeRed ? 'bg-[#DC2626] text-white' : 'bg-[#0A0A0A] text-[#FFC107]'
                  }`}
                >
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            <span className={active ? 'text-[#0A0A0A]' : 'text-[#71717A]'}>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
