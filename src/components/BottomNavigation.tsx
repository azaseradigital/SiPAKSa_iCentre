import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, PlusCircle, QrCode, Users, User } from 'lucide-react';
import { cn } from '@/lib/utils';

const BottomNavigation: React.FC = () => {
  const location = useLocation();

  const navItems = [
    { path: '/home', icon: Home, label: 'Beranda' },
    { path: '/pelanggaran', icon: PlusCircle, label: 'Pelanggaran' },
    { path: '/absen', icon: QrCode, label: 'Presensi' },
    { path: '/students', icon: Users, label: 'Santri' },
    { path: '/profile', icon: User, label: 'Profil' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t shadow-lg z-50 md:hidden">
      <div className="flex justify-around h-16 items-center">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center text-xs font-medium transition-colors px-3 py-2 rounded-lg",
                isActive
                  ? "bg-islamic-accent-light text-islamic-text-primary"
                  : "text-islamic-text-primary hover:bg-islamic-bg-light"
              )}
            >
              <Icon className={cn("h-5 w-5 mb-1", isActive ? "text-islamic-text-primary" : "text-islamic-text-primary")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavigation;