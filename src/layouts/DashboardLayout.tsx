import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import QuickGuideModal from '../components/QuickGuide/QuickGuideModal';
import { Button } from '../components/ui/button';
import { Moon, Sun, Home, PieChart, LineChart, Shuffle, Coins, FileText } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
  SidebarTrigger,
  SidebarInset,
  SidebarRail,
} from '../components/ui/sidebar';

const navItems: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/allocation', label: 'Allocation', icon: PieChart },
  { to: '/efficient-frontier', label: 'Efficient Frontier', icon: LineChart },
  { to: '/monte-carlo', label: 'Monte Carlo', icon: Shuffle },
  { to: '/assets', label: 'Assets', icon: Coins },
  { to: '/summary', label: 'Summary', icon: FileText },
];

const DashboardLayout: React.FC = () => {
  const [showGuide, setShowGuide] = useState(false);
  const location = useLocation();

  // Theme toggle (light/dark) using CSS variable tokens.
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('theme');
      const systemPrefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const dark = stored ? stored === 'dark' : systemPrefersDark;
      const root = document.documentElement;
      if (dark) root.classList.add('dark');
      else root.classList.remove('dark');
      setIsDark(dark);
    } catch {
      // no-op
    }
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      const root = document.documentElement;
      if (next) root.classList.add('dark');
      else root.classList.remove('dark');
      try {
        localStorage.setItem('theme', next ? 'dark' : 'light');
      } catch {}
      return next;
    });
  };

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-background">
      <SidebarProvider>
        {/* Sidebar */}
        <Sidebar>
          <SidebarHeader>
            <div className="px-2 text-sm font-semibold">Sophos Portfolio</div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild isActive={isActive(item.to)}>
                      <NavLink to={item.to} end={item.to === '/'} title={item.label}>
                        <Icon className="size-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarSeparator />
        </Sidebar>
        <SidebarRail />

        <SidebarInset>
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-background/80 supports-backdrop-blur:bg-background/60 backdrop-blur border-b border-border text-foreground">
            <div className="h-14 flex items-center justify-between px-4">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="md:hidden" aria-label="Toggle sidebar" title="Toggle sidebar" />
                <div className="font-semibold">Sophos Portfolio</div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  title="Toggle theme"
                  aria-label="Toggle theme"
                >
                  {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </Button>
                <Button
                  onClick={() => setShowGuide(true)}
                  title="Open a brief guide to the app sections"
                  size="sm"
                >
                  Quick Guide
                </Button>
              </div>
            </div>
            
          </header>

          {/* Main content */}
          <div className={`mx-auto px-4 py-6 ${location.pathname.startsWith('/assets') ? 'max-w-[1600px]' : 'max-w-7xl'}`}>
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>

      <QuickGuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
};

export default DashboardLayout;
