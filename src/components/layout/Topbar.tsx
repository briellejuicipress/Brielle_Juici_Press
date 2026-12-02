'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { CartSheet } from '@/components/customer/CartSheet';
import { Menu, Search, ShoppingCart, User, Bell, LogOut, Settings } from 'lucide-react';

interface TopbarProps {
  onMenuClick?: () => void;
  sidebarCollapsed?: boolean;
  viewMode: 'customer' | 'admin';
}

export function Topbar({ onMenuClick, sidebarCollapsed, viewMode }: TopbarProps) {
  const pathname = usePathname();
  const [cartOpen, setCartOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);

  const isAdmin = viewMode === 'admin';
  const showCart = !isAdmin;

  return (
    <header className={cn('h-16 flex items-center justify-between px-4 border-b border-white/8 bg-[#0b0b0b]', sidebarCollapsed ? 'lg:pl-0' : '')}>
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {sidebarCollapsed && !isAdmin && (
          <Link href="/" className="flex items-center gap-2 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black">
              <span className="text-white font-bold text-lg">B</span>
            </div>
          </Link>
        )}

        {!isAdmin && (
          <div className="hidden md:flex md:items-center">
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/' && 'text-white font-medium')}
              asChild
            >
              <Link href="/"><span>Home</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/catalog' && 'text-white font-medium')}
              asChild
            >
              <Link href="/catalog"><span>Juices</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/order' && 'text-white font-medium')}
              asChild
            >
              <Link href="/order"><span>Order</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/about' && 'text-white font-medium')}
              asChild
            >
              <Link href="/about"><span>About</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/reviews' && 'text-white font-medium')}
              asChild
            >
              <Link href="/reviews"><span>Reviews</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('text-neutral-300 hover:text-white hover:bg-white/10 px-3', pathname === '/contact' && 'text-white font-medium')}
              asChild
            >
              <Link href="/contact"><span>Contact</span></Link>
            </Button>
          </div>
        )}

        {isAdmin && (
          <div className="hidden md:flex lg:hidden md:items-center gap-1 bg-white/10 rounded-lg p-1">
            {['Dashboard', 'Orders', 'Products', 'Inventory', 'Customers', 'Delivery', 'Fulfil', 'Ledger', 'Analytics', 'Marketing', 'Settings'].map((item) => {
              const href = `/admin/${item.toLowerCase()}`;
              const isActive = pathname === href || (item !== 'Dashboard' && pathname.startsWith(href));
              return (
                <Button
                  key={item}
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  className="text-neutral-300"
                  asChild
                >
                  <Link href={href}><span>{item}</span></Link>
                </Button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          className="hidden sm:flex"
        >
          <Search className="h-5 w-5" />
        </Button>

        {showCart && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCartOpen(true)}
            aria-label="Cart"
            className="relative"
          >
            <ShoppingCart className="h-5 w-5" />
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black text-white text-xs font-bold">
              3
            </span>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <span className="flex items-center">
                <Bell className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black text-white text-xs font-bold">
                  2
                </span>
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="font-medium">Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-sm">
              <p className="font-medium">New order received</p>
              <p className="text-neutral-400 text-xs">Order #BRL-001234</p>
            </DropdownMenuItem>
            <DropdownMenuItem className="text-sm">
              <p className="font-medium">Payment confirmed</p>
              <p className="text-neutral-400 text-xs">Order #BRL-001233</p>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-sm text-center text-white" onClick={() => {}}>
              View all notifications
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full">
              <span className="flex items-center justify-center h-full w-full">
                <Avatar className="h-9 w-9">
                  <AvatarImage src="/avatar.png" alt="User" />
                  <AvatarFallback>JD</AvatarFallback>
                </Avatar>
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-medium">John Doe</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {!isAdmin && (
              <>
                <DropdownMenuItem asChild>
                  <Link href="/account" className="flex items-center gap-2">
                    <span className="flex items-center">
                      <User className="h-4 w-4" />
                      My Account
                    </span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/orders" className="flex items-center gap-2">
                    <span className="flex items-center">
                      <ShoppingBag className="h-4 w-4" />
                      My Orders
                    </span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            {isAdmin && (
              <>
                <DropdownMenuItem asChild>
                  <Link href="/admin/settings" className="flex items-center gap-2">
                    <span className="flex items-center">
                      <Settings className="h-4 w-4" />
                      Settings
                    </span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem className="text-white flex items-center gap-2">
              <LogOut className="h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Sheet open={searchOpen} onOpenChange={setSearchOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="hidden sm:flex">
            <span><Search className="h-5 w-5" /></span>
          </Button>
        </SheetTrigger>
        <SheetContent side="top" className="h-auto p-6">
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-500" />
            <input
              type="search"
              placeholder="Search juices, flavors, ingredients..."
              className="w-full h-12 pl-10 pr-4 text-lg border border-white/15 rounded-lg focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
              autoFocus
            />
          </div>
        </SheetContent>
      </Sheet>

      <CartSheet open={cartOpen} onOpenChange={setCartOpen} />
    </header>
  );
}

const ShoppingBag = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg className={className} {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
    <line x1="3" x2="21" y1="6" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
);
