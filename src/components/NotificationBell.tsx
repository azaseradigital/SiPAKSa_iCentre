import React from 'react';
import { Bell, CheckCircle, Info, XCircle, TriangleAlert, MailOpen, Trash2 } from 'lucide-react'; // Import MailOpen and Trash2
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useNotifications } from '@/contexts/NotificationContext';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

interface NotificationBellProps {
  className?: string;
  iconClassName?: string;
}

const NotificationBell: React.FC<NotificationBellProps> = ({
  className,
  iconClassName = 'h-5 w-5',
}) => {
  const { notifications, unreadCount, markAsRead, loadingNotifications, markAllAsRead, clearReadNotifications } = useNotifications();

  const getIcon = (type: 'info' | 'success' | 'warning' | 'error') => {
    switch (type) {
      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'warning': return <TriangleAlert className="h-4 w-4 text-yellow-500" />;
      case 'error': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'info':
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const handleNotificationClick = (notificationId: string, link?: string) => {
    markAsRead(notificationId);
    if (link) {
      // Navigasi akan ditangani oleh Link komponen
    }
  };

  const hasReadNotifications = notifications.some(n => n.read);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={`relative ${className ?? ''}`}>
          <Bell className={iconClassName} />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-xs"
            >
              {unreadCount}
            </Badge>
          )}
          <span className="sr-only">Notifikasi</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          Notifikasi
          {unreadCount > 0 && (
            <Badge variant="secondary">{unreadCount} Belum Dibaca</Badge>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <ScrollArea className="h-64">
          {loadingNotifications ? (
            <div className="p-2 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-2">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length > 0 ? (
            notifications.map((notification) => (
              <DropdownMenuItem 
                key={notification.id} 
                className={`flex items-start gap-2 py-2 ${!notification.read ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''}`}
                onSelect={() => handleNotificationClick(notification.id, notification.link)}
                asChild={!!notification.link} // Render as Link if link exists
              >
                {notification.link ? (
                  <Link to={notification.link} className="flex items-start gap-2 w-full">
                    {getIcon(notification.type)}
                    <div className="flex-1">
                      <p className={`text-sm ${!notification.read ? 'font-medium' : 'text-muted-foreground'}`}>{notification.message}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.timestamp), { addSuffix: true, locale: id })}
                      </p>
                    </div>
                  </Link>
                ) : (
                  <>
                    {getIcon(notification.type)}
                    <div className="flex-1">
                      <p className={`text-sm ${!notification.read ? 'font-medium' : 'text-muted-foreground'}`}>{notification.message}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.timestamp), { addSuffix: true, locale: id })}
                      </p>
                    </div>
                  </>
                )}
              </DropdownMenuItem>
            ))
          ) : (
            <p className="text-center text-muted-foreground py-4 text-sm">Tidak ada notifikasi.</p>
          )}
        </ScrollArea>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          onClick={markAllAsRead} 
          disabled={unreadCount === 0}
          className="flex items-center"
        >
          <MailOpen className="mr-2 h-4 w-4" /> Tandai Semua Dibaca
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={clearReadNotifications} 
          disabled={!hasReadNotifications}
          className="flex items-center text-red-600 focus:text-red-600"
        >
          <Trash2 className="mr-2 h-4 w-4" /> Hapus Notifikasi Terbaca
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NotificationBell;